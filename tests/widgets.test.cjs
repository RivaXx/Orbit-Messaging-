// Static launcher contract. Device placement, touch dispatch and rendering still need a launcher.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const main = path.join(__dirname, '../apk/android/app/src/main');
const read = file => fs.readFileSync(path.join(main, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const files = dir => fs.readdirSync(path.join(main, dir));
const attr = (xml, name) => xml.match(new RegExp('android:' + name + '\\s*=\\s*["\']([^"\']+)'))?.[1];
const receivers = [...read('AndroidManifest.xml').matchAll(/<receiver\b([^>]*?)(?:\/>|>([\s\S]*?)<\/receiver>)/g)]
    .filter(([, , content]) => content?.includes('android.appwidget.provider'))
    .map(([, tag, content]) => ({
        name: attr(tag, 'name')?.split('.').pop(),
        label: attr(tag, 'label'),
        content,
        xml: attr(content.match(/<meta-data\b[^>]*android\.appwidget\.provider[^>]*>/)?.[0] || '', 'resource')
    }));
const kotlin = 'kotlin/com/orbit/messenger/';
const source = files(kotlin).filter(f => /Widget.*\.kt$/.test(f)).map(f => read(kotlin + f)).join('\n');

function resource(ref, types) {
    const [, type, name] = /^@(\w+)\/(\w+)$/.exec(ref) || [];
    assert.ok(types.includes(type), 'Expected ' + types.join('/') + ' resource, got ' + ref);
    const file = files('res/' + type).find(f => f.split('.')[0] === name);
    assert.ok(file, 'Missing ' + ref);
    return file.endsWith('.xml') ? read('res/' + type + '/' + file) : '';
}

test('launcher discovers distinct widget options with real receiver implementations', () => {
    assert.ok(receivers.length >= 10, 'Expected at least ten widget options');
    for (const key of ['name','label']) {
        const values = receivers.map(w => w[key]);
        assert.ok(values.every(Boolean), 'Each provider needs a ' + key);
        assert.equal(new Set(values).size, values.length, 'Duplicate provider ' + key);
    }
    for (const w of receivers) {
        assert.match(w.content, /android\.appwidget\.action\.APPWIDGET_UPDATE/);
        assert.match(source, new RegExp('\\bclass\\s+' + w.name + '\\b'));
    }
});

test('widget definitions have usable dimensions, a preview and RemoteViews-compatible initial content', () => {
    const allowed = new Set(('FrameLayout LinearLayout RelativeLayout GridLayout AnalogClock TextClock Chronometer ' +
        'TextView ImageView ImageButton Button ProgressBar ListView GridView StackView ViewFlipper AdapterViewFlipper ' +
        'ViewStub include').split(' '));
    for (const w of receivers) {
        const spec = resource(w.xml, ['xml']);
        assert.match(spec, /<appwidget-provider\b/);
        for (const key of ['minWidth', 'minHeight']) {
            assert.match(attr(spec, key) || '', /^(?:[1-9]\d*(?:\.\d+)?dp|@dimen\/\w+)$/, w.name + ' ' + key);
        }
        const period = Number(attr(spec, 'updatePeriodMillis') || 0);
        assert.ok(period === 0 || period >= 1800000, w.name + ' update period below 30 minutes');
        const preview = attr(spec, 'previewImage') || attr(spec, 'previewLayout');
        resource(preview, ['drawable','layout','mipmap']);
        const layout = resource(attr(spec, 'initialLayout'), ['layout']);
        for (const [, tag] of layout.matchAll(/<([\w.]+)\b/g)) {
            assert.ok(allowed.has(tag.replace(/^android\.widget\./, '')), w.name + ' unsupported widget view ' + tag);
        }
        assert.doesNotMatch(layout, /android:onClick\s*=/, 'Use PendingIntent for launcher clicks');
    }
});

test('widget code updates RemoteViews and attaches explicit tap handlers', () => {
    assert.match(source, /\bAppWidgetProvider\b/);
    assert.match(source, /\bRemoteViews\s*\(/);
    assert.match(source, /\.updateAppWidget\s*\(/);
    assert.match(source, /\.setOnClickPendingIntent\s*\(/);
    assert.match(source, /\bFLAG_IMMUTABLE\b/);
});

test('widgets have a day/night rendering path', () => {
    const layouts = receivers.map(w => resource(attr(resource(w.xml, ['xml']), 'initialLayout'), ['layout'])).join('\n');
    const variants = files('res').filter(dir => /^(values|drawable|layout)-night/.test(dir))
        .flatMap(dir => files('res/' + dir).filter(f => f.endsWith('.xml')).map(f => f + '\n' + read('res/' + dir + '/' + f)));
    const night = variants.join('\n');
    const colors = [...night.matchAll(/<color\s+name="(\w+)"/g)].map(m => m[1]);
    const themed = colors.some(name => (layouts + source).includes('color/' + name) || source.includes('color.' + name));
    assert.ok(themed || /widget/i.test(night) || /UI_MODE_NIGHT|isNightModeActive|setColorStateList/.test(source),
        'No night resources or runtime theme switch for widgets');
});
test('panel drawables never collide with glyphs, and all widget sources exist',()=>{
    const shapes=new Set(),symbols=new Set();
    for(const w of receivers){
        const layout=resource(attr(resource(w.xml,['xml']),'initialLayout'),['layout']);
        for(const [,name] of layout.matchAll(/android:background="(@drawable\/\w+)"/g)){
            shapes.add(name);
            assert.match(resource(name,['drawable']),/<shape /,name);
        }
        for(const [,name] of layout.matchAll(/android:src="(@drawable\/\w+)"/g)){
            symbols.add(name);
            assert.match(resource(name,['drawable']),/<vector /,name);
        }
    }
    assert.ok(symbols.size>35);
    for(const name of symbols)assert.ok(!shapes.has(name),name);
});
test('torch panel is internal, selects rear flash, checks hardware levels and has an on/off fallback',()=>{
    const file=read(kotlin+'OrbitTorchActivity.kt');
    assert.match(read('AndroidManifest.xml'),/OrbitTorchActivity"[^>]*taskAffinity="com.orbit.messenger.torch"[^>]*launchMode="singleTask"/);
    assert.match(read(kotlin+'OrbitWidgets.kt'),/if\(type=="Torch"\)i.addFlags\(Intent.FLAG_ACTIVITY_NEW_TASK/);
    assert.ok(file.includes('levels?.drag(it.move(') && file.includes('cancel.action=MotionEvent.ACTION_CANCEL'));
    assert.ok(file.includes('rail.valueAt(') && file.includes('screenDialog?.dismiss()'));
    assert.match(file,/Build.VERSION.SDK_INT>=35\)CameraDimmer.find/);
    assert.match(file,/setPositiveButton\("Use camera"\).*startDimmer/);
    const camera=read(kotlin+'CameraDimmer.kt');
    for(const check of ['FLASH_TORCH_STRENGTH_MAX_LEVEL','FLASH_STRENGTH_LEVEL','FLASH_MODE_TORCH','camera?.close()', 'reader?.close()']) assert.ok(camera.includes(check));
    assert.match(read('AndroidManifest.xml'),/OrbitTorchActivity" android:exported="false"/);
    for(const check of ['LENS_FACING_BACK','FLASH_INFO_STRENGTH_MAXIMUM_LEVEL','Build.VERSION.SDK_INT>=33','turnOnTorchWithStrengthLevel','setTorchMode','unregisterTorchCallback','coerceIn(0,maxLevel)'])assert.ok(file.includes(check),check);
});
test('flashlight support stays reachable with multiple levels and tests both endpoints directly',()=>{
    const file=read(kotlin+'OrbitTorchActivity.kt');
    assert.ok(file.includes('alternative.visibility=if(cameraMode)View.GONE else View.VISIBLE'));
    assert.ok(!file.includes('alternative.visibility=if(maxLevel==1)'));
    const dialog=file.slice(file.indexOf('alternative.setOnClickListener'),file.indexOf('val prefs='));
    for(const check of ['if(maxLevel>1&&Build.VERSION.SDK_INT>=33)', 'test(1)', 'test(maxLevel)', 'turnOnTorchWithStrengthLevel(id,n)', 'getTorchStrengthLevel(id)', 'ticket==revision']) assert.ok(dialog.includes(check),check);
});
