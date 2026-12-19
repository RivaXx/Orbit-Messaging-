const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');switchTab('notes')});await p.evaluate(async()=>{
 ensureSupabase=async()=>({rpc:async()=>({error:{code:'offline',message:'Offline fixture'}})});
 await OrbitNoteStore.saveMany(currentUser.id,[
 {id:'11111111-1111-4111-8111-111111111111',patch:{title:'Travel plan',content:'- [ ] Tickets',color:'blue',tags:['Travel']}},
 {id:'22222222-2222-4222-8222-222222222222',patch:{title:'Design ideas',content:'Sketch new layouts',color:'amber',tags:['Work']}},
 {id:'33333333-3333-4333-8333-333333333333',patch:{title:'Daily template',content:'- [ ] Task',color:'green',is_template:true}}]);
 OrbitNotes.stop();switchTab('notes');
});await p.waitForFunction(()=>OrbitNotes.state.rows.length===3);const cards=p.locator('.orbit-note-card');if(await cards.count()!==2)throw Error('Personal collection incorrect');
const assert=require('node:assert/strict');
const snap=async name=>{await p.waitForTimeout(450);await p.screenshot({path:process.env.TEMP+'/luminous-'+name+'.png'})};
await p.evaluate(()=>document.body.classList.add('light-mode'));
await snap('notes');
await p.locator('.note-open').filter({hasText:'Travel plan'}).first().click();
await snap('editor');
await p.evaluate(()=>{
 const modal=document.getElementById('modal-note');
 if(modal.open)modal.close();modal.classList.remove('active');
 document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));
 document.documentElement.classList.add('orbit-android');
 const chat=document.getElementById('screen-chat');
 chat.classList.add('active');
 setChatWallpaper('aurora',true);
 document.querySelector('#chat-feed').innerHTML='<div class="msg-bubble-card orbit-emoji-only"><span class="msg-text-content">'+formatOrbitMessageText('💖 💗')+'</span></div>';
});
const bounds=()=>p.evaluate(()=>{
 const c=document.getElementById('screen-chat'),style=getComputedStyle(c);
 return [style.backgroundSize,style.backgroundPosition,getComputedStyle(c,'::before').backgroundSize,c.clientWidth,c.clientHeight];
});
await p.waitForTimeout(250);
const initial=await bounds();
await p.evaluate(()=>{window.OrbitAndroidVisibleHeight=442;orbitUpdateChatViewport()});
await snap('typing');
const resized=await bounds();
console.log(initial,resized);
assert.equal(resized[0],initial[0]);assert.equal(resized[2],initial[0]);assert.equal(initial[1],resized[1]);
assert.ok(resized[4]<initial[4]);
assert.ok(parseFloat(resized[0].split(',')[1])>=resized[3]);
assert.equal(await p.locator('.orbit-emoji-only').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
await p.evaluate(()=>{
 window.OrbitAndroidVisibleHeight=0;orbitUpdateChatViewport();
 window.OrbitDevice=async(method,args)=>{if(method==='musicAlarm'){window.sent=args;return false}return true};
 openAddAlarmModal();
 document.querySelector('#alarm-time-inp').value='05:15';
 document.querySelector('[data-days="12345"]').click();
 document.querySelector('#music-clock-open').click();
});
assert.deepEqual(await p.evaluate(()=>window.sent),{hour:5,minute:15,days:[1,2,3,4,5],label:'Alarm'});
assert.equal(await p.evaluate(()=>document.querySelector('#music-clock a').hidden),false);
await p.evaluate(async()=>{
 window.OrbitDevice=async()=>true;
 await document.querySelector('#music-clock-open').onclick();
});
assert.equal(await p.locator('#modal-add-alarm.active').count(),0);
await p.evaluate(()=>{
 document.body.classList.remove('light-mode');
 window.OrbitAndroidVisibleHeight=420;orbitUpdateChatViewport();
});
await p.waitForTimeout(350);
const short=await bounds();
assert.equal(short[0],initial[0]);
assert.equal(short[2],initial[0]);
console.log('Light mode, keyboard and Google Clock handoff passed');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1})
