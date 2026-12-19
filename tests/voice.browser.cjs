const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict');
await p.evaluate(()=>{
 closeSettingsModal();
 window.calls=[];
 window.phrase='Orbit open calculator';
 window.OrbitDevice=async(method,args)=>{
  if(method==='voiceListen'){calls.push(args.prompt);return phrase}
  return true;
 };
});
await p.waitForTimeout(400);
await p.screenshot({path:process.env.TEMP+'/voice284-home.png'});
await p.click('#orbit-voice');
await p.check('#voice-auto');
await p.screenshot({path:process.env.TEMP+'/voice284-options.png'});
await p.click('#voice-start');
await p.waitForSelector('#tab-calculator:not(.hide)',{state:'attached',timeout:3000});
await p.evaluate(()=>{window.phrase='Orbit open notes';OrbitVoice.onOpen(currentUser.id)});
await p.waitForSelector('#tab-notes:not(.hide)',{state:'attached',timeout:5000});
assert.deepEqual(await p.evaluate(()=>window.calls),[true,false]);
await p.evaluate(()=>{switchTab('main-chats');window.phrase='Orbit open expense app';OrbitVoice.onOpen(currentUser.id)});
await p.waitForSelector('.finance-screen',{timeout:8000});
console.log('Voice mic, calculator, auto-listen, Notes and expenses passed');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
