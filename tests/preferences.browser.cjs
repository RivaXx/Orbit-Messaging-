const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict');
const tap=s=>p.locator(s).first().click();
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.evaluate(()=>document.documentElement.classList.add('orbit-android'));
await p.setViewportSize({width:340,height:690});
await tap('.pref-group summary');
for(const key of ['lunar','grove','sorbet']){
  await tap('[data-preset="'+key+'"]');
  await p.evaluate(async key=>{
    const image=new Image();
    image.src='assets/wallpapers/'+key+'.svg';
    await image.decode();
    document.getElementById('wallpaper-zoom').value=125;
    updateWallpaperPreview();
  },key);
  await tap('.wallpaper-editor-actions button:last-child');
  assert.deepEqual(await p.evaluate(()=>[localStorage.orbit_chat_wallpaper,localStorage.orbit_wallpaper_zoom]),[key,'320px 320px']);
}
await tap('[data-preset="lunar"]');
await tap('.wallpaper-editor-cancel');
assert.equal(await p.evaluate(()=>localStorage.orbit_chat_wallpaper),'sorbet');
await p.evaluate(()=>{closeSettingsModal();openChatWallpaperSettings()});
await p.locator('details[open] #wallpaper-grid').waitFor();
await p.evaluate(()=>toggleTheme());
for(const title of ['Appearance','Notifications','Privacy & data','Media quality','Navigation']){
  await p.locator('.pref-group summary').filter({hasText:title}).first().click();
  await p.waitForTimeout(180);
  assert.equal(await p.locator('.pref-group[open]').count(),1);
  assert.ok(await p.locator('.settings-modal-box').evaluate(t=>t.scrollWidth<=t.clientWidth+1));
  if(title==='Appearance'){
    await tap('.surface-options button');
    assert.equal(await p.evaluate(()=>localStorage.orbit_pref_glass_preset),'perf');
    await tap('.surface-options button:last-child');
    assert.equal(await p.evaluate(()=>localStorage.orbit_pref_glass_preset),'balanced');
  }
}
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>getComputedStyle(document.getElementById('screen-chat')).backgroundImage.includes('sorbet.svg'));
assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--chat-wallpaper-size').trim()),'320px 320px');
assert.deepEqual(errors,[]);
console.log('PASS settings navigation, surface controls, wallpaper zoom, cancel, apply and restore');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
