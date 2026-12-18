const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict'),tap=s=>p.locator(s).first().click();
const snap=async n=>{await p.waitForTimeout(350);await p.screenshot({path:process.env.TEMP+'/art280-'+n+'.png'})};
await tap('.pref-group summary');await snap('themes');
assert.equal(await p.locator('#wp-celestial,#wp-botanical').count(),0);
for(const key of ['seigaiha','arcade','halo','silk','prism','doodle']){
 await tap('#wp-'+key);
 await p.evaluate(async key=>{let i=new Image();i.src='assets/wallpapers/'+key+'.svg';await i.decode()},key);
 if(key==='doodle')await snap('doodle');
 await tap('.wallpaper-editor-actions button:last-child');
 assert.ok(await p.evaluate(key=>getComputedStyle(document.getElementById('screen-chat')).backgroundImage.includes(key+'.svg'),key));
}
await p.evaluate(()=>{closeSettingsModal();switchTab('clock');openAddAlarmModal()});
await p.fill('#alarm-label-inp','Morning walk');
const caption='Meet Sam by the pier at 7:15. Bring a jacket and a water bottle.';
await p.fill('#alarm-caption',caption);
await tap('[data-days="12345"]');
await tap('#alarm-scenes input[value=tide]');
await p.locator('.alarm-scroll').evaluate(el=>el.scrollTop=185);
await snap('edit');
await tap('#modal-add-alarm footer button:last-child');
await p.evaluate(()=>openAddAlarmModal(userAlarms.find(a=>a.label==='Morning walk').id));
assert.equal(await p.inputValue('#alarm-caption'),caption);
assert.equal(await p.locator('#alarm-scenes input:checked').inputValue(),'tide');
assert.equal(await p.locator('[data-orbit-alarm-day]:checked').count(),5);
await tap('#modal-add-alarm footer button:last-child');
await p.evaluate(()=>{orbitClockNotify=()=>{};orbitSoundAlarm=()=>{};orbitRingAlarm(userAlarms.find(a=>a.label==='Morning walk'))});
await snap('tide');
assert.equal(await p.locator('.ring-caption').textContent(),caption);
await tap('[data-snooze]');
assert.ok(await p.evaluate(()=>userAlarms.some(a=>a.snoozeAt&&a.scene==='tide'&&a.caption)));
for(const scene of ['dawn','nova']){
 await p.evaluate(scene=>orbitRingAlarm({id:'1',label:'Take a break',caption:'Breathe in. Stretch. Look outside.',scene}),scene);
 await snap(scene);await tap('[data-stop]');
}
await p.setViewportSize({width:320,height:548});
await p.evaluate(()=>orbitRingAlarm({id:'2',label:'Legacy',caption:'<img>'.repeat(48)}));
assert.equal(await p.locator('.ring-caption img').count(),0);
assert.equal(await p.locator('#orbit-ringing-alarm').getAttribute('data-scene'),'dawn');
await snap('small');await tap('[data-stop]');
for(const [key,next] of [['celestial','lunar'],['botanical','grove'],['doodle','doodle']]){
 await p.evaluate(key=>{
   localStorage.setItem('orbit_chat_wallpaper',key);
   localStorage.setItem('orbit_wallpaper_zoom','236px 405px');
 },key);
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(key=>getComputedStyle(document.getElementById('screen-chat')).backgroundImage.includes(key+'.svg'),next);
 assert.equal(await p.evaluate(()=>localStorage.orbit_chat_wallpaper),next);
 assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--chat-wallpaper-size').trim()),'256px 256px');
}
await p.evaluate(()=>localStorage.setItem('orbit_custom_wallpaper','assets/brand/orbit.png'));
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>getComputedStyle(document.getElementById('screen-chat')).backgroundImage.includes('assets/brand/orbit.png'));
console.log('PASS wallpapers, repeat, scenes, caption, snooze and long text');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
