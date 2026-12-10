package com.orbit.smoke;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.Context;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;

/** Runs against an emulator with the release APK installed. Never uploads a message. */
public class OrbitGalleryTest extends Instrumentation {
    @Override public void onCreate(Bundle data) { super.onCreate(data); start(); }

    @Override public void onStart() {
        Bundle output = new Bundle();
        Uri photo = null;
        try {
            ClassLoader loader = getTargetContext().getClassLoader();
            Class<?> type = loader.loadClass("com.orbit.messenger.OrbitFileSelection");
            Object parser = type.getField("INSTANCE").get(null);
            Method read = type.getMethod("read", int.class, Intent.class, String.class);
            Uri a = Uri.parse("content://com.android.providers.media.documents/document/image:1");
            Uri b = Uri.parse("content://com.google.android.apps.photos.content/item/2");
            ClipData clip = ClipData.newRawUri("photo", a);
            clip.addItem(new ClipData.Item(b));
            Intent result = new Intent().addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            result.setClipData(clip);
            require(WebChromeClient.FileChooserParams.parseResult(Activity.RESULT_OK, result) == null,
                "Default parser behavior changed; review the original regression");
            Uri[] selected = (Uri[]) read.invoke(parser, Activity.RESULT_OK, result, "com.orbit.messenger");
            require(selected.length == 2 && selected[0].equals(a) && selected[1].equals(b), "ClipData selection lost");
            require(read.invoke(parser, Activity.RESULT_CANCELED, result, "com.orbit.messenger") == null, "Cancel returned files");
            selected = (Uri[]) read.invoke(parser, Activity.RESULT_OK, new Intent().setData(a), "com.orbit.messenger");
            require(selected.length == 1 && selected[0].equals(a), "Single photo lost");
            result.setData(a);
            require(((Uri[]) read.invoke(parser, Activity.RESULT_OK, result, "com.orbit.messenger")).length == 2,
                "Duplicate photo added");
            result.setData(b);
            selected=(Uri[]) read.invoke(parser,Activity.RESULT_OK,result,"com.orbit.messenger");
            require(selected[0].equals(a)&&selected[1].equals(b),"Focused item reordered the selected album");
            ClipData many=ClipData.newRawUri("ordered album",a);
            for(int i=1;i<120;i++)many.addItem(new ClipData.Item(Uri.parse("content://com.android.providers.media.documents/document/image:"+(i+1))));
            Intent manyResult=new Intent();manyResult.setClipData(many);
            selected=(Uri[]) read.invoke(parser,Activity.RESULT_OK,manyResult,"com.orbit.messenger");
            require(selected.length==120,"Large Gallery selection was truncated");
            for(int i=0;i<120;i++)require(selected[i].equals(many.getItemAt(i).getUri()),"Album selection order changed");

            ContentValues metadata = new ContentValues();
            metadata.put(MediaStore.Images.Media.DISPLAY_NAME, "orbit-gallery-regression.png");
            metadata.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
            photo = getTargetContext().getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, metadata);
            require(photo != null, "Could not create photo fixture");
            try (var stream = getTargetContext().getContentResolver().openOutputStream(photo)) {
                Bitmap bitmap = Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888);
                bitmap.eraseColor(0xffeebb22);
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream);
                bitmap.recycle();
            }
            Class<?> vaultType = loader.loadClass("com.orbit.messenger.DeviceVault");
            Object vault = vaultType.getConstructor(Context.class).newInstance(getTargetContext());
            vaultType.getMethod("setPin", String.class).invoke(vault, "4836");
            UiAutomation ui = getUiAutomation();
            Activity activity = startActivitySync(getTargetContext().getPackageManager().getLaunchIntentForPackage("com.orbit.messenger"));
            Rect bounds = new Rect();
            waitForNode(ui, "android.widget.EditText", null).getBoundsInScreen(bounds);
            tap(bounds.centerX(), bounds.centerY());
            SystemClock.sleep(400);
            sendStringSync("4836");
            waitForNode(ui, null, "Unlock").getBoundsInScreen(bounds);
            tap(bounds.centerX(), bounds.centerY());
            Field page = activity.getClass().getDeclaredField("page");
            page.setAccessible(true);
            for (int i = 0; i < 80 && page.get(activity) == null; i++) SystemClock.sleep(200);
            WebView view = (WebView) page.get(activity);
            require(view != null, "Orbit did not create a WebView");
            SystemClock.sleep(3000); // Evaluations during initial navigation can be discarded by WebView.
            waitFor(view, "typeof handleMediaSelection === 'function' && typeof prepareMediaPreviewItems === 'function'", "Chat scripts not ready");
            js(view, "window.OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};currentRoom='self_'+currentUser.id;true");

            // Return real readable bytes through the actual registered Android file chooser callback.
            Intent chosen = new Intent().addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            chosen.setClipData(ClipData.newRawUri("photo", photo));
            IntentFilter chooser = new IntentFilter(Intent.ACTION_GET_CONTENT);
            chooser.addCategory(Intent.CATEGORY_OPENABLE);
            chooser.addDataType("*/*");
            ActivityMonitor monitor = addMonitor(chooser, new ActivityResult(Activity.RESULT_OK, chosen), true);
            clickGallery(view, "inp-gallery");
            waitFor(view, "document.getElementById('modal-media-preview').classList.contains('active') && mediaPreviewList.length===1", "Gallery did not reach preview");
            require(monitor.getHits() == 1, "Test did not exercise the native Gallery chooser");
            removeMonitor(monitor);
            waitFor(view, "Array.from(document.querySelectorAll('#media-preview-main-item img')).some(x=>x.naturalWidth===16)", "Preview did not decode the selected photo");
            require("true".equals(js(view, "mediaPreviewList[0].file.size>0 && mediaPreviewList[0].file.type==='image/png'")), "Photo bytes did not reach preview");
            js(view, "closeMediaPreviewScreen();true");

            monitor = addMonitor(chooser, new ActivityResult(Activity.RESULT_CANCELED, null), true);
            clickGallery(view, "inp-gallery");
            SystemClock.sleep(500);
            require(monitor.getHits() == 1, "Cancellation did not pass through Gallery chooser");
            removeMonitor(monitor);
            require("false".equals(js(view, "document.getElementById('modal-media-preview').classList.contains('active')")), "Cancel reopened preview");

            monitor = addMonitor(chooser, new ActivityResult(Activity.RESULT_OK, chosen), true);
            clickGallery(view, "inp-orbit-share-photos");
            chooseSelf(view);
            require(monitor.getHits() == 1, "Recipient flow did not use the native Gallery chooser");
            removeMonitor(monitor);
            js(view, "closeMediaPreviewScreen();true");

            Intent share = getTargetContext().getPackageManager().getLaunchIntentForPackage("com.orbit.messenger");
            share.setAction(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, photo);
            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            runOnMainSync(() -> activity.startActivity(share));
            chooseSelf(view);
            js(view, "closeMediaPreviewScreen();true");
            output.putString("stream", "PASS Gallery ClipData and data URI parsing, deduplication, cancellation, in-chat chooser, recipient chooser and Android Share to readable image preview.\n");
            finish(Activity.RESULT_OK, output);
        } catch (Throwable error) {
            output.putString("stream", android.util.Log.getStackTraceString(error));
            finish(Activity.RESULT_CANCELED, output);
        } finally {
            if (photo != null) getTargetContext().getContentResolver().delete(photo, null, null);
        }
    }

    private void waitFor(WebView view, String expression, String error) throws Exception {
        for (int i = 0; i < 100; i++) {
            if ("true".equals(js(view, expression))) return;
            SystemClock.sleep(150);
        }
        throw new AssertionError(error);
    }

    private void chooseSelf(WebView view) throws Exception {
        waitFor(view, "!!document.querySelector('.orbit-share-sheet [aria-label=\"Note to Self\"]')", "Recipient picker did not appear");
        js(view, "document.querySelector('.orbit-share-sheet [aria-label=\"Note to Self\"]').click();true");
        waitFor(view, "document.getElementById('modal-media-preview').classList.contains('active') && mediaPreviewList.length===1 && mediaPreviewDestination.roomId==='self_'+currentUser.id", "Selecting Note to Self did not open preview");
        waitFor(view, "Array.from(document.querySelectorAll('#media-preview-main-item img')).some(x=>x.naturalWidth===16)", "Recipient preview did not decode photo bytes");
    }

    private void clickGallery(WebView view, String input) throws Exception {
        JSONArray point = new JSONArray(js(view,
            "(()=>{let b=document.getElementById('gallery-test-button');if(!b){b=document.createElement('button');b.id='gallery-test-button';b.textContent='Test Gallery';b.style.cssText='position:fixed;left:20px;top:20px;width:160px;height:50px;z-index:2147483647';document.body.append(b);}b.onclick=()=>document.getElementById('" + input + "').click();const r=b.getBoundingClientRect();return [(r.left+r.width/2)*devicePixelRatio,(r.top+r.height/2)*devicePixelRatio]})()"));
        int[] location = new int[2];
        runOnMainSync(() -> view.getLocationOnScreen(location));
        SystemClock.sleep(200);
        tap((float) point.getDouble(0) + location[0], (float) point.getDouble(1) + location[1]);
    }

    private AccessibilityNodeInfo waitForNode(UiAutomation ui, String kind, String name) throws Exception {
        for (int i = 0; i < 60; i++) {
            AccessibilityNodeInfo node = findNode(ui.getRootInActiveWindow(), kind, name);
            if (node != null) return node;
            SystemClock.sleep(200);
        }
        throw new AssertionError("Missing control " + kind + " " + name);
    }

    private AccessibilityNodeInfo findNode(AccessibilityNodeInfo node, String kind, String name) {
        if (node == null) return null;
        if ((kind == null || kind.contentEquals(node.getClassName())) &&
            (name == null || name.equals(String.valueOf(node.getText())) || name.equals(String.valueOf(node.getContentDescription())))) return node;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo match = findNode(node.getChild(i), kind, name);
            if (match != null) return match;
        }
        return null;
    }

    private void tap(float x, float y) {
        long now = SystemClock.uptimeMillis();
        sendPointerSync(MotionEvent.obtain(now, now, MotionEvent.ACTION_DOWN, x, y, 0));
        sendPointerSync(MotionEvent.obtain(now, now + 30, MotionEvent.ACTION_UP, x, y, 0));
    }

    private String js(WebView view, String expression) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        String[] result = new String[1];
        runOnMainSync(() -> view.evaluateJavascript(expression, value -> { result[0] = value; done.countDown(); }));
        require(done.await(10, TimeUnit.SECONDS), "WebView evaluation timed out");
        return result[0];
    }

    private void require(boolean value, String message) { if (!value) throw new AssertionError(message); }
}
