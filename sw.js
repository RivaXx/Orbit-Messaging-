// Orbit Messenger — messaging delivery and storage policy repair
importScripts('./js/share-inbox.js?v=chat-265');
const CACHE_NAME = 'orbit-runtime-285';
const PRECACHE_URLS = [
    "./assets/wallpapers/doodle.svg",
    "./assets/wallpapers/seigaiha.svg",
    "./assets/wallpapers/arcade.svg",
    "./assets/wallpapers/halo.svg",
    "./assets/wallpapers/silk.svg",
    "./assets/wallpapers/prism.svg",
    "./assets/wallpapers/aurora-motion.svg",
    "./assets/wallpapers/aurora.svg",
    "./assets/wallpapers/dawn-motion.svg",
    "./assets/wallpapers/dawn.svg",
    "./assets/wallpapers/dunes-motion.svg",
    "./assets/wallpapers/dunes.svg",
    "./assets/wallpapers/nova-motion.svg",
    "./assets/wallpapers/nova.svg",
    "./assets/wallpapers/tide-motion.svg",
    "./assets/wallpapers/tide.svg",
    "./assets/wallpapers/voyage-motion.svg",
    "./assets/wallpapers/voyage.svg",
    "./planner.css?v=285", "./js/orbit-planner.js?v=285", "./js/orbit-voice.js?v=285", "./studio.css?v=284", "./js/orbit-studio.js?v=285",
    "./assets/clock/aurora.png", "./assets/clock/aurora-motion.png",
    "./assets/clock/dunes.png", "./assets/clock/dunes-motion.png",
    "./assets/clock/voyage.png", "./assets/clock/voyage-motion.png",
    "./assets/clock/dawn.png",
    "./assets/clock/dawn-motion.png",
    "./assets/clock/tide.png",
    "./assets/clock/tide-motion.png",
    "./assets/clock/nova.png",
    "./assets/clock/nova-motion.png",
    "./assets/clock/orbital-sun.png", "./assets/clock/aurora.wav", "./assets/clock/marimba.wav", "./assets/clock/pulse.wav", "./assets/clock/bells.wav", "./assets/clock/sunrise.wav", "./assets/clock/lighthouse.wav",
    "./assets/fonts/Inter.ttf", "./assets/fonts/JetBrainsMono.ttf", "./countdowns.css?v=268", "./preferences.css?v=277", "./assets/wallpapers/lunar.svg", "./assets/wallpapers/grove.svg", "./assets/wallpapers/sorbet.svg", "./js/orbit-countdowns.js?v=268", "./js/countdown-core.mjs?v=267",
    "./chat-refinement.css?v=chat-265", "./js/chat-refinement.js?v=chat-265",
    "./assets/vendor/cropper.min.js", "./assets/vendor/cropper.min.css",
    "./admin-storage.css?v=cleanup-262",
    "./js/admin-storage.js?v=countdown-266",
    "./finance-update.css?v=notes-categories-264",
    "./js/finance-ui.js?v=notes-finance-263",
    "./js/finance-python.js?v=finance-261",
    "./js/finance-export.mjs?v=finance-261",
    "./js/orbit-expenses.js?v=notes-finance-263",
    "./js/expenses-core.mjs?v=finance-261",
    "./js/debts-core.mjs?v=finance-261",
    "./assets/finance/expenses.py?v=finance-261",
    "./js/notification-preview.mjs?v=previews-257",
    "./js/orbit-code-runner.js?v=finance-261",
    "./assets/vendor/htmlhint.min.js",
    "./assets/vendor/highlight.min.js",
    "./assets/vendor/highlight-vbscript.min.js",
    "./js/orbit-note-code.js?v=273",
    "./activity.css?v=activity-230",
    "./js/orbit-activity.js?v=firebase-240",
    "./js/orbit-note-sharing.js?v=notes-fullscreen-220",
    "./smooth-ui.css?v=orbit-1.11.0",
    "./weather-companion.css?v=orbit-1.11.0",
    "./js/render-policy.js?v=orbit-1.11.0",
    "./js/notification-content.js?v=orbit-1.11.0",
    "./js/weather-companion.js?v=orbit-1.11.0",
    "./assets/brand/orbit.png",
    "./assets/brand/badge.png",
    "./experience.css?v=experience-190",
    "./js/orbit-release.js?v=278",
    "./js/emoji-art.js?v=experience-190",
    "./js/emoji-runtime.js?v=282",
    "./assets/emoji/1f600.png",
    "./assets/emoji/1f605.png",
    "./assets/emoji/1f603.png",
    "./assets/emoji/1f604.png",
    "./assets/emoji/1f606.png",
    "./assets/emoji/1f601.png",
    "./assets/emoji/1f602.png",
    "./assets/emoji/1f642.png",
    "./assets/emoji/1f923.png",
    "./assets/emoji/1f643.png",
    "./assets/emoji/1f609.png",
    "./assets/emoji/1fae0.png",
    "./assets/emoji/1f607.png",
    "./assets/emoji/1f60a.png",
    "./assets/emoji/1f970.png",
    "./assets/emoji/1f60d.png",
    "./assets/emoji/1f929.png",
    "./assets/emoji/1f618.png",
    "./assets/emoji/1f617.png",
    "./assets/emoji/263a-fe0f.png",
    "./assets/emoji/1f61a.png",
    "./assets/emoji/1f619.png",
    "./assets/emoji/1f972.png",
    "./assets/emoji/1f60b.png",
    "./assets/emoji/1f61b.png",
    "./assets/emoji/1f61c.png",
    "./assets/emoji/1f92a.png",
    "./assets/emoji/1f61d.png",
    "./assets/emoji/1f911.png",
    "./assets/emoji/1f92d.png",
    "./assets/emoji/1fae2.png",
    "./assets/emoji/1fae3.png",
    "./assets/emoji/1f92b.png",
    "./assets/emoji/1f914.png",
    "./assets/emoji/1fae1.png",
    "./assets/emoji/1f910.png",
    "./assets/emoji/1f928.png",
    "./assets/emoji/1f611.png",
    "./assets/emoji/1f610-fe0f.png",
    "./assets/emoji/1f636.png",
    "./assets/emoji/1fae5.png",
    "./assets/emoji/1f60f.png",
    "./assets/emoji/1f636-200d-1f32b-fe0f.png",
    "./assets/emoji/1f612.png",
    "./assets/emoji/1f644.png",
    "./assets/emoji/1f62c.png",
    "./assets/emoji/1f62e-200d-1f4a8.png",
    "./assets/emoji/1f925.png",
    "./assets/emoji/1fae8.png",
    "./assets/emoji/1f642-200d-2195-fe0f.png",
    "./assets/emoji/1f60c.png",
    "./assets/emoji/1f642-200d-2194-fe0f.png",
    "./assets/emoji/1f614.png",
    "./assets/emoji/1f62a.png",
    "./assets/emoji/1f924.png",
    "./assets/emoji/1f634.png",
    "./assets/emoji/1f912.png",
    "./assets/emoji/1f637.png",
    "./assets/emoji/1f915.png",
    "./assets/emoji/1f922.png",
    "./assets/emoji/1f92e.png",
    "./assets/emoji/1f927.png",
    "./assets/emoji/1f975.png",
    "./assets/emoji/1f976.png",
    "./assets/emoji/1f974.png",
    "./assets/emoji/1f92f.png",
    "./assets/emoji/1f635-200d-1f4ab.png",
    "./assets/emoji/1f920.png",
    "./assets/emoji/1f973.png",
    "./assets/emoji/1f60e.png",
    "./assets/emoji/1f913.png",
    "./assets/emoji/1f978.png",
    "./assets/emoji/1f9d0.png",
    "./assets/emoji/1f615.png",
    "./assets/emoji/1fae4.png",
    "./assets/emoji/1f61f.png",
    "./assets/emoji/1f62e.png",
    "./assets/emoji/1f641.png",
    "./assets/emoji/2639-fe0f.png",
    "./assets/emoji/1f632.png",
    "./assets/emoji/1f62f.png",
    "./assets/emoji/1f633.png",
    "./assets/emoji/1f480.png",
    "./assets/emoji/1f4a9.png",
    "./assets/emoji/2764-fe0f.png",
    "./assets/emoji/1f496.png",
    "./assets/emoji/1f48b.png",
    "./assets/emoji/1f4af.png",
    "./assets/emoji/1f91d.png",
    "./assets/emoji/1f339.png",
    "./assets/emoji/1f525.png",
    "./assets/emoji/1f382.png",
    "./assets/emoji/1f680.png",
    "./assets/emoji/1f389.png",
    "./stocks.css?v=stocks-180",
    "./js/orbit-stocks.js?v=stocks-180",
    "./js/stocks-core.mjs",
    "./js/chat-animations.mjs?v=orbit-1.6.0",
    "./js/chat-animation-cache.mjs",
    "./js/sticker-packs.mjs",
    "./assets/picker/celebrate.webp",
    "./assets/picker/heart.webp",
    "./assets/picker/wave.webp",
    "./assets/picker/rocket.webp",
    "./assets/picker/laugh.webp",
    "./assets/picker/sparkle.webp",
    "./js/rich-composer.mjs?v=orbit-1.6.0",
    "./js/rich-image.mjs",
    "./js/chat-viewport.js?v=orbit-1.6.0",
    "./orbit-picker.css?v=orbit-1.6.0",
    "./js/orbit-picker.js?v=282",
    "./js/sticker-editor.mjs?v=orbit-1.6.0",
    "./js/sticker-webp.mjs",
    "./assets/picker/emoji.json",
    "./assets/picker/loops.json",
    "./assets/picker/celebrate.gif",
    "./assets/picker/heart.gif",
    "./assets/picker/laugh.gif",
    "./assets/picker/rocket.gif",
    "./assets/picker/sparkle.gif",
    "./assets/picker/wave.gif",
    "./orbit-mobile.css?v=orbit-1.6.0",
    "./js/orbit-device.js?v=284",
    "./js/orbit-stickers.js?v=orbit-1.6.0",
    "./assets/orbit-invite-qr.png?v=278",
    "./assets/weather/orbit-valley.webp",
    "./js/share-inbox.js?v=chat-265",
    "./js/media-source.js?v=chat-265",
    "./js/chat-data.js?v=270",
    "./js/chat-backup-core.mjs",
    "./chat-data.css?v=orbit-1.6.0",
    "./js/orbit-encryption.js?v=countdown-266",
    "./encryption.css?v=orbit-1.6.0",
    "./js/e2ee-core.mjs",
    "./js/e2ee-core.mjs?v=previews-257",
    "./js/e2ee-worker.mjs",
    "./js/e2ee-worker.mjs?v=previews-257",
    "./assets/vendor/openpgp.min.mjs",
    "./js/storage-recovery.js?v=orbit-1.6.0",
    "./notes.css?v=workspace-274",
    "./js/orbit-note-store.js?v=notes-171",
    "./js/orbit-note-lock.js?v=notes-171",
    "./js/orbit-note-media.js?v=notes-171",
    "./js/orbit-note-portability.js?v=notes-171",
    "./assets/vendor/notes-fflate.js",
    "./assets/vendor/notes-jspdf.js",
    "./js/orbit-note-media-ui.js?v=notes-studio-272",
    "./assets/notes-ocr/tesseract.min.js",
    "./assets/notes-ocr/worker.min.js",
    "./assets/notes-ocr/tesseract-core-lstm.wasm.js",
    "./assets/notes-ocr/eng.traineddata.gz",
    "./js/orbit-note-map.js?v=272", "./js/orbit-notes.js?v=275",
    "./",
    "./index.html",
    "./sleep-guide.css?v=283", "./js/sleep-guide.js?v=279", "./guide.css?v=278", "./js/orbit-guide.js?v=285", "./download.html", "./terms.html", "./privacy.html", "./js/orbit-download.js?v=278",
    "./power-update.css?v=debt-260",
    "./js/orbit-profile.js?v=power-259",
    "./js/orbit-debts.js?v=notes-finance-263",
    "./js/debts-core.mjs?v=debt-260",
    "./intro.css?v=orbit-1.6.0",
    "./js/orbit-introduction.js?v=orbit-1.6.0",
    "./js/orbit-intro-scene.js?v=orbit-1.6.0",
    "./manifest.json",
    "./orbit-icon-192.png",
    "./orbit-icon-512.png",
    "./orbit-icon.svg",
    "./orbit-icon.svg?v=brand-20261015",
    "./assets/vendor/tus.min.js",
    "./js/logger.js?v=orbit-1.6.0",
    "./assets/vendor/supabase.min.js?v=orbit-1.6.0",
    "./style.css?v=orbit-1.6.0",
    "./tools.css?v=276",
    "./chat-upgrades.css?v=orbit-1.6.0",
    "./photo-weather.css?v=orbit-1.7.2",
    "./messaging-experience.css?v=previews-257",
    "./clock-reliable.css?v=280",
    "./app-polish.css?v=orbit-1.6.0",
    "./js/config.js?v=chat-273",
    "./js/rooms.js?v=285",
    "./js/chat-actions.js?v=orbit-1.6.0",
    "./js/actions/media-lightbox.js?v=273",
    "./js/actions/media-preview.js?v=countdown-266",
    "./js/actions/file-viewer.js?v=chat-265",
    "./js/actions/voice-recorder.js?v=285",
    "./js/actions/chat-extras.js?v=firebase-240",
    "./js/messaging-notifications.js?v=previews-257",
    "./js/chat-gestures.js?v=orbit-1.6.0",
    "./js/chat-select.js?v=orbit-1.6.0",
    "./js/chat-share.js?v=orbit-1.6.0",
    "./js/chat/message-controls.js?v=orbit-1.6.0",
    "./js/chat/chat-history.js?v=275",
    "./js/chat/chat-feed.js?v=275",
    "./js/chat/chat-dispatcher.js?v=chat-265",
    "./js/chat/chat-realtime.js?v=workspace-258",
    "./js/chat.js?v=orbit-1.6.0",
    "./js/calculator.js?v=276",
    "./js/tools.js?v=285",
    "./js/celestial.js?v=orbit-1.6.0",
    "./js/ui/ui-auth.js?v=275",
    "./js/orbit-resume.js?v=275", "./js/ui/ui-navigation.js?v=284",
    "./js/ui/ui-modals.js?v=283",
    "./js/ui/ui-notifications.js?v=power-259",
    "./js/ui.js?v=orbit-1.6.0",
    "./js/orbit-chat-services.js?v=282",
    "./js/orbit-media-editor.js?v=chat-265",
    "./js/orbit-private-photos.js?v=chat-265",
    "./js/orbit-banner-weather.js?v=orbit-1.6.0",
    "./js/liquid-glass.js?v=orbit-1.11.0",
    "./js/messaging-experience.js?v=284",
    "./js/clock-reliable.js?v=284",
    "./js/notification-actions.js?v=activity-230",
    "./js/call-experience.js?v=workspace-258",
    "./js/orbit-interface.js?v=orbit-1.11.0"
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS.map(url=>new Request(url,{cache:'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        Promise.all([
            self.clients.claim(),
            caches.keys().then(keys => {
                return Promise.all(
                    keys.filter(k => k.startsWith('orbit-') && k !== CACHE_NAME).map(k => caches.delete(k))
                );
            })
        ])
    );
});

// Cache only application code, styles and library assets. Authenticated API
// requests and private chat media always go directly to the network.
self.addEventListener('fetch', event => {
    const request = event.request;
    const shareUrl=new URL(request.url);
    if(request.method==='POST'&&shareUrl.origin===self.location.origin&&shareUrl.pathname===new URL('_orbit-share',self.registration.scope).pathname){
        event.respondWith((async()=>{
            try{
                if(Number(request.headers.get('content-length'))>110*1024*1024)throw Error('Shared files are too large. Open Orbit and attach smaller batches.');
                const id=await OrbitShareInbox.save(await request.formData());
                const target=new URL('index.html',self.registration.scope);target.searchParams.set('orbitShare',id);
                return Response.redirect(target.href,303);
            }catch(error){
                const message=String(error.message||'Could not receive this share.').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
                return new Response('<!doctype html><html><meta name="viewport" content="width=device-width"><title>Orbit share</title><body><h1>Could not receive shared items</h1><p>'+message+'</p><a href="./index.html">Open Orbit</a></body></html>',{status:400,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
            }
        })());return;
    }
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    const local = url.origin === self.location.origin;
    const navigation = local && (request.mode === 'navigate' || url.pathname.endsWith('.html'));
    const entryPath=new URL('./',self.registration?.scope||self.location.origin+'/').pathname;
    const appEntry=navigation&&(url.pathname===entryPath||url.pathname===entryPath+'index.html');
    const staticArt = local && /^assets\/(brand|emoji|picker|weather)\/[^/]+\.(png|webp|gif|svg)$/i.test(url.pathname.slice(entryPath.length));
    const shellAsset = local && (/\.(m?js|css|json|svg|ttf|woff2?)$/i.test(url.pathname) || staticArt || url.pathname === entryPath + 'assets/finance/expenses.py');
    const library = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname);
    if (!navigation && !shellAsset && !library) return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request) || (staticArt ? await cache.match(url.pathname) : null) || (appEntry ? await cache.match('./index.html') : null);
        // Release-tagged assets are immutable until the next worker version.
        if(cached && shellAsset && (url.searchParams.has("v") || staticArt))return cached;
        const network = fetch(request).then(response => {
            if (response.ok || response.type === 'opaque') {
                event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
            }
            return response;
        });
        event.waitUntil(network.catch(() => {}));
        // The saved app shell is immediately usable; update it in the background.
        if (cached) return cached;
        return network.catch(() => new Response('Offline. Open Orbit once while connected to save this app on your device.', { status: 503 }));
    })());
});

// Device preferences survive closed tabs and shell-cache upgrades.
const ALERT_PREF_CACHE='notification-preferences';
const alertPreferenceKey=()=>new URL('_orbit_alert_preferences',self.registration.scope).href;
self.addEventListener('message',event=>{
 if(event.data?.type!=='ORBIT_ALERT_PREFERENCES')return;
 const prefs=event.data.preferences||{};
 event.waitUntil((async()=>{const cache=await caches.open(ALERT_PREF_CACHE);await cache.put(alertPreferenceKey(),new Response(JSON.stringify({previews:prefs.previews!==false,callSilent:prefs.callSilent===true,messageSilent:prefs.messageSilent===true}),{headers:{'Content-Type':'application/json'}}));})());
});
async function orbitWorkerAlertPreferences(){try{const cache=await caches.open(ALERT_PREF_CACHE),response=await cache.match(alertPreferenceKey());return response?await response.json():{};}catch(_){return {};}}

// Call alerts expire quickly; message and call tags are shared with foreground alerts.
self.addEventListener('push', event => {
 let data={};try{data=event.data?event.data.json():{};}catch(_){data={body:'New Orbit notification'};}
 const isCall=data.isCall===true,callId=isCall?(data.callId||data.msgId):null;
 if(isCall&&(!callId||!Number.isFinite(Number(data.timestamp))||(!data.ended&&Date.now()-Number(data.timestamp)>45000)))return;
 const tag=isCall?'orbit-call-'+callId:(data.tag||'orbit-message-'+(data.msgId||Date.now()));
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  if(isCall)for(const client of windows)client.postMessage({type:'ORBIT_CALL_PUSH',callId,ended:!!data.ended});
  const states=await Promise.all(windows.map(client=>new Promise(resolve=>{
   const channel=new MessageChannel();const timer=setTimeout(()=>{channel.port1.close();resolve({});},500);
   channel.port1.onmessage=reply=>{clearTimeout(timer);channel.port1.close();resolve(reply.data||{});};
   client.postMessage({type:'ORBIT_PUSH_VISIBLE_QUERY',roomId:data.roomId,isCall,callId,activity:!!data.activity},[channel.port2]);
  })));
  if(!data.ended&&states.some(state=>state.active===true))return;
  const existing=await self.registration.getNotifications({tag});
  if(!data.ended&&existing.length)return;
  const preferences=await orbitWorkerAlertPreferences();
  const previews=preferences.previews!==false&&!states.some(state=>state.previews===false),silent=!!data.ended||(isCall?preferences.callSilent:preferences.messageSilent)||states.some(state=>state.silent===true);
  await self.registration.showNotification(previews?(data.title||'Orbit Messenger'):'Orbit Messenger',{
   body:isCall?(data.ended?(data.body||'Voice call ended'):'Incoming voice call · Open Orbit to answer'):previews?(data.body||'You have a new message'):'You have a new message',
   icon:'./assets/brand/orbit.png',badge:'./assets/brand/badge.png',tag,renotify:false,requireInteraction:isCall&&!data.ended,
   silent,vibrate:silent?[]:isCall?[300,150,300,150,300]:[150,80,150],timestamp:Number(data.timestamp)||Date.now(),
   data:{url:self.registration.scope,roomId:data.roomId||null,msgId:isCall?null:(data.msgId||null),callId,noteId:data.noteId||null,activity:!!data.activity,ended:!!data.ended,timestamp:data.timestamp||Date.now()},
   actions:[{action:'open',title:isCall?'View call':data.noteId?'Open note':data.activity?'View activity':'Open chat'},{action:'dismiss',title:'Dismiss alert'}]
  });
 })());
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();if(event.action==='dismiss')return;
 const data=event.notification.data||{},target=new URL(self.registration.scope);
 if(data.activity)target.searchParams.set('activity','1');
 if(data.noteId)target.searchParams.set('noteId',data.noteId);
 if(data.roomId)target.searchParams.set('openRoom',data.roomId);
 if(data.callId)target.searchParams.set('callId',data.callId);
 else if(data.msgId)target.searchParams.set('focusMsg',data.msgId);
 if(data.timestamp)target.searchParams.set('msgTime',data.timestamp);
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=windows.find(client=>new URL(client.url).origin===self.location.origin&&client.focused)||windows.find(client=>new URL(client.url).origin===self.location.origin);
  if(client){client.postMessage({type:'NOTIFICATION_NAVIGATE',roomId:data.roomId,msgId:data.msgId,callId:data.callId,noteId:data.noteId,activity:!!data.activity,timestamp:data.timestamp});return client.focus();}
  if(self.clients.openWindow)return self.clients.openWindow(target.href);
 })());
});
