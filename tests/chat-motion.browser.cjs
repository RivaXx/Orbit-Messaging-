const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict');
const scenes=['dawn','tide','nova','aurora','dunes','voyage'];
await p.evaluate(async scenes=>{
 closeSettingsModal();
 document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));
 document.documentElement.classList.add('orbit-android');
 const chat=document.getElementById('screen-chat');
 chat.classList.add('active');
 await Promise.all(scenes.flatMap(s=>['','-motion'].map(async suffix=>{
    const img=new Image();img.src='assets/wallpapers/'+s+suffix+'.svg';await img.decode();
    if(img.naturalHeight!==2160)throw Error(s);
 })));
 setChatWallpaper('nova',true);
 document.querySelector('#chat-feed').innerHTML=Array.from({length:150},()=>'<div class="orbit-emoji-only"><span class="msg-text-content">'+formatOrbitMessageText('😂 ❤️ 👋 👨‍👩‍👧‍👦 🦋')+'</span></div>').join('');
},scenes);
await p.waitForTimeout(220);
const motion=await p.evaluate(()=>[document.querySelectorAll('#chat-feed .om-play').length,document.querySelectorAll('#chat-feed .orbit-motion').length,getComputedStyle(document.querySelector('.chat-nav-bar'),'::before').maskImage,getComputedStyle(document.querySelector('.chat-input-bar'),'::before').maskImage]);
console.log(motion);
assert.equal(motion[1],750);
assert.ok(motion[0]>0&&motion[0]<=12);
assert.notEqual(motion[2],motion[3]);
console.log(await p.evaluate(()=>getComputedStyle(document.querySelector('.om-play')||document.body).animation));
await p.waitForFunction(()=>!document.querySelector('#chat-feed .om-play'),null,{timeout:6000});
assert.equal(await p.locator('#chat-feed .om-play').count(),0);
await p.locator('#chat-feed .orbit-motion').first().evaluate(n=>n.click());
assert.equal(await p.locator('#chat-feed .om-play').count(),1);
await p.emulateMedia({reducedMotion:'reduce'});
await p.evaluate(()=>{document.getElementById('chat-feed').innerHTML=formatOrbitMessageText('Hi 🧑🏾‍🚀');});
await p.waitForTimeout(120);
assert.equal(await p.locator('#chat-feed .om-play').count(),0);
await p.screenshot({path:process.env.TEMP+'/motion282.png'});
await p.evaluate(scenes=>{
 document.body.innerHTML='<div style="position:fixed;inset:0;display:grid;grid-template-columns:repeat(3,1fr)">'+scenes.map(s=>'<div style="background:url(assets/wallpapers/'+s+'-motion.svg) center/cover,url(assets/wallpapers/'+s+'.svg) center/cover"></div>').join('')+'</div>';
},scenes);
await p.setViewportSize({width:720,height:960});
await p.waitForTimeout(250);
await p.screenshot({path:process.env.TEMP+'/proof282.png'});
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
