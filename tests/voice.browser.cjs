const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict');
await p.evaluate(()=>{
 closeSettingsModal();
 window.calls=[];
 window.OrbitDevice=async(method,args)=>{
  if(method==='voiceListen'){calls.push(args);window.ticket=args.session;return true}
  return true;
 };
 OrbitVoice.onOpen(currentUser.id);
 window.say=value=>OrbitVoice.receive({session:ticket,kind:'speech',value});
});
await p.click('#orbit-voice');
assert.equal(await p.locator('#voice-options[open]').count(),0);
await p.evaluate(()=>say('Orbit open calculator'));
await p.waitForSelector('#tab-calculator:not(.hide)',{state:'attached',timeout:3000});
await p.evaluate(()=>say('Orbit open notes'));
await p.waitForSelector('#tab-notes:not(.hide)',{state:'attached',timeout:5000});
await p.evaluate(()=>say('Orbit open expense app'));
await p.waitForSelector('.finance-screen',{timeout:8000});
await p.evaluate(()=>{
 OrbitExpenses.close();switchTab('main-chats');
 window.sent=[];
 ensureSupabase=async()=>({from:table=>({select:()=>({or:()=>({eq:async()=>({data:['1','2'].map(friend_id=>({user_id:currentUser.id,friend_id}))})}),in:async()=>({data:[{user_id:'1',first_name:'Alex',last_name:'Cole'},{user_id:'2',first_name:'Alex',last_name:'Smith'}]})})})});
 openDirectChat=async id=>{activeChatPeerId=id;currentRoom='example';document.getElementById('screen-chat').classList.add('active')};
 sendMessage=async()=>sent.push([activeChatPeerId,document.getElementById('msg-input').value]);
 say('orbit message alex saying hello there');
});
await p.waitForSelector('#voice-friends button');
assert.equal(await p.locator('#voice-friends button').count(),2);
await p.locator('#voice-friends button').last().click();
await p.evaluate(()=>say('orbit append tomorrow'));
assert.deepEqual(await p.evaluate(()=>sent),[]);
await p.evaluate(()=>say('orbit send message'));
await p.waitForFunction(()=>sent.length===1,null,{timeout:3500});
assert.deepEqual(await p.evaluate(()=>sent),[['2','hello there tomorrow']]);
await p.evaluate(()=>{document.getElementById('voice-persistent').click();say('orbit open notes')});
assert.equal(await p.evaluate(()=>localStorage.getItem('orbit.handsFree.v1.'+currentUser.id)),'no');
console.log('Voice session, calculator, notes, expenses, friend disambiguation, review and send passed');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
