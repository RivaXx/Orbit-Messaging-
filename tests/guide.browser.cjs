const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.route('https://orbit-messaging.vercel.app/orbit-update.json',r=>r.fulfill({json:{bytes:83125811,versionName:'1.24.11'},headers:{'access-control-allow-origin':'*'}}));await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict'),tap=selector=>p.locator(selector).first().click();
await p.waitForFunction(()=>document.querySelector('[data-apk-size]').textContent.includes('83.13 MB'));
await p.setViewportSize({width:340,height:700});
await tap('.og-links button');
const first=()=>p.locator('.og-rows details').first().getAttribute('data-feature');
const count=await p.locator('.og-rows details').count();
assert.equal(count,94);
for(const [id,n] of [['messages',2],['calls',5]]){
  await tap('[data-feature='+id+'] summary');
  await tap('[data-feature='+id+'] [data-n="'+n+'"]');
}
const sort=p.locator('.og select').last();
await sort.selectOption('high');assert.equal(await first(),'calls');
await sort.selectOption('low');assert.equal(await first(),'messages');
await p.locator('.og input').fill('alarm');assert.ok(await p.locator('[data-feature=alarm]').count());
await tap('.og-dialog header button');
for(const i of [2,3]){
  await tap('.og-links button:nth-child('+i+')');
  assert.ok(await p.locator('.og h3').count()>=8);
  await tap('.og-dialog header button');
}
await p.evaluate(()=>{window.ensureSupabase=async()=>({rpc:async(name,args)=>{window.captured={name,args};return {error:null}}})});
await tap('.og-links button:nth-child(4)');
await p.fill('.og textarea','Test only');
await tap('.og form button');
assert.equal(await p.evaluate(()=>window.captured.name),'orbit_send_alert');
await tap('.og-dialog header button');
await p.evaluate(()=>{closeSettingsModal();openShareAppModal()});
await tap('.og-share');await sort.selectOption('high');assert.equal(await first(),'calls');
await p.goto(new URL('/download.html',p.url()).href);
await p.waitForFunction(()=>document.querySelector('#download').textContent.includes(' MB'));
assert.equal(await p.locator('.og-rows details').count(),count);
assert.equal(await p.locator('.og [aria-pressed=true]').count(),0);
for(const name of ['privacy','terms']){
  await p.goto(new URL('/'+name+'.html',p.url()).href);
  assert.ok(await p.locator('.og h3').count()>=8);
}
console.log('PASS 94 features, rating order, search, persistence, invite, size, admin mock and policies');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
