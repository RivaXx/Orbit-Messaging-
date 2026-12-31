const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict');
p.setDefaultTimeout(5500);
await p.evaluate(()=>{
    closeSettingsModal();
    window.logVoice=[];
    window.OrbitDevice=async(method,args)=>{
        if(method==='novaSpeak')window.speechLog={method,args};
        if(method==='takeWidget'){const request=window.tile||null;window.tile=null;return request}
        if(method==='voiceListen'){
            window.bgMode=args.background;
            logVoice.push(method);
            window.ticket=args.session;
        }
        if(method==='voiceStop'||method==='openTorch')logVoice.push(method);
        return true;
    };
    OrbitVoice.onOpen(currentUser.id);
    window.say=value=>OrbitVoice.receive({session:ticket,kind:'speech',value});
});
const speak=value=>p.evaluate(value=>say(value),value);
const tap=()=>p.click('#orbit-voice');
const active=tab=>p.waitForSelector('#tab-'+tab+':not(.hide)',{state:'visible'});
await tap();
await p.waitForFunction(()=>window.ticket!=null);
await p.evaluate(()=>OrbitVoice.receive({session:ticket,kind:'ready',value:''}));
assert.equal(await p.locator('dialog[open]').count(),0,'mic toggle should not open a dialog');
await p.waitForSelector('.nova-float',{state:'visible'});
assert.equal(await p.locator('.nova-float').evaluate(x=>getComputedStyle(x).pointerEvents),'none');
await p.evaluate(()=>{
 document.getElementById('nova-talk').click();
 document.getElementById('nova-language').value='hi-IN';
 OrbitVoice.greet('Good morning!');
});
assert.equal(await p.evaluate(()=>speechLog.args.text),'सुप्रभात!');
await p.evaluate(()=>OrbitVoice.speaking(true));
assert.equal(await p.locator('.nova-float .nova-smile').evaluate(el=>getComputedStyle(el).animationName),'nova-syllables');
await p.evaluate(()=>{OrbitVoice.speaking(false);document.getElementById('nova-talk').click()});
assert.equal(await p.locator('.nova-float.talking').count(),0);
await p.locator('.nova-dismiss').tap();
assert.equal(await p.locator('.nova-float').isVisible(),false);
await p.evaluate(()=>{
 for(const [id,value] of [['nova-size',50],['nova-opacity',45]]){
 const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input'));
 }
 document.getElementById('nova-restore').click();
});
assert.equal(await p.locator('.nova-handle').evaluate(e=>getComputedStyle(e).opacity),'0.45');
assert.equal((await p.locator('.nova-handle').boundingBox()).width,50);
await p.evaluate(()=>{
 const list=document.getElementById('main-chats-list');
 for(const n of ['a','b']){
  const card=document.createElement('button');card.textContent=n;card.id='test-card-'+n;
  list.append(card);attachChatCardSelectHandler(card,n,n,false);
 }
 document.querySelector('#test-card-a').dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}));
});
await p.waitForFunction(()=>isInChatSelectionMode());
await p.evaluate(()=>{
 const card=document.querySelector('#test-card-a');
 card.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));card.click();
 document.querySelector('#test-card-b').click();
});
assert.equal(await p.locator('.selected-chat-card').count(),2);
await p.evaluate(()=>document.body.click());
assert.equal(await p.evaluate(()=>isInChatSelectionMode()),false);
assert.equal(await p.locator('.selected-chat-card').count(),0);
await p.evaluate(()=>{
 const row=document.querySelector('#test-card-a');
 showQuickReactionPicker(row,{id:'test-297',text:'Test',sender_id:'other'});
});
await p.touchscreen.tap(2,300);
assert.equal(await p.locator('.orbit-msg-overlay').count(),0);
console.log('PASS outside dismissal, multi-select, close, reset, size and opacity');
const beforeMove=await p.locator('.nova-handle').boundingBox();
await p.mouse.move(beforeMove.x+25,beforeMove.y+25);await p.mouse.down();
await p.mouse.move(80,230,{steps:5});await p.mouse.up();
assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('nova-position'))[0]<.5));
assert.equal(await p.locator('.nova-float').evaluate(x=>getComputedStyle(x).animationName),'none');
await p.evaluate(()=>{document.querySelector('#nova-roam').click();document.querySelector('#nova-talk').click()});
assert.equal(await p.locator('.nova-float').isVisible(),false);
await speak('Orbit what time is it');
await p.waitForFunction(()=>window.speechLog?.method==='novaSpeak');
await p.evaluate(()=>{document.querySelector('#nova-roam').click();document.querySelector('#nova-talk').click()});
await p.evaluate(()=>{
 const input=document.querySelector('#msg-input');
 input.value='Try https://github.com/org/project';
 input.dispatchEvent(new Event('input'));
});
assert.match(await p.locator('.orbit-url-draft').textContent(),/org \/ project/);
await p.evaluate(()=>{const input=document.querySelector('#msg-input');input.value='';input.dispatchEvent(new Event('input'))});
assert.equal(await p.locator('.orbit-url-draft a').count(),0);
const first=await p.evaluate(()=>ticket);
await p.evaluate(()=>{dispatchEvent(new Event('orbit-voice-paused'));dispatchEvent(new Event('orbit-mic-permission'));dispatchEvent(new Event('orbit-voice-resumed'))});
await p.waitForFunction(t=>ticket!==t,first);
await p.evaluate(()=>{OrbitVoice.receive({session:ticket,kind:'silent',value:''})});
assert.match(await p.locator('#voice-state').textContent(),/No sound/);
await p.evaluate(()=>OrbitVoice.receive({session:ticket,kind:'signal',value:''}));
assert.match(await p.locator('#voice-state').textContent(),/Listening/);
await speak('Orbit open torch');
assert.equal(await p.evaluate(()=>logVoice.at(-1)),'openTorch');
await speak('Orbit open notes');
await active('notes');
await speak('Orbit open calculator');
await active('calculator');
await speak('Orbit open full calendar');
await p.waitForSelector('#orbit-planner[open]');
await speak('Orbit open notes');
await active('notes');
await p.waitForSelector('#orbit-planner',{state:'hidden'});
await p.evaluate(()=>OrbitNotes.create());
await p.fill('#note-title-inp','Voice navigation test');
await speak('Orbit open calculator');
await active('calculator');
await p.waitForSelector('#modal-note.active',{state:'detached'});
await p.waitForFunction(()=>OrbitNotes.state.rows.some(row=>row.title==='Voice navigation test'));
await speak('Orbit calculate twelve times seven');
await p.waitForFunction(()=>calcCurrentVal==='84');
await speak('Orbit take a note buy coffee');
await p.waitForFunction(()=>document.getElementById('note-body-inp')?.value==='buy coffee');
await speak('Orbit search notes for coffee');
await p.waitForFunction(()=>document.getElementById('notes-search')?.value==='coffee');
await speak('Orbit set an alarm for seven thirty AM');
await p.waitForSelector('#modal-add-alarm.active');
assert.equal(await p.inputValue('#alarm-time-inp'),'07:30');
await p.evaluate(()=>closeAddAlarmModal());
await speak('Orbit open calculator');
await active('calculator');
await speak('Orbit stop listening');
await p.waitForFunction(()=>logVoice.at(-1)==='voiceStop');
const session=await p.evaluate(()=>ticket);
await speak('Orbit open notes');
await active('calculator');
await p.evaluate(()=>switchTab('main-chats'));
await tap();
await p.waitForFunction(old=>ticket!==old,session);
await tap();
await speak('Orbit open notes');
await p.waitForTimeout(3300);
assert.equal(await p.evaluate(()=>logVoice.at(-1)),'voiceStop','stale callback or automatic restart after stop');
await active('main-chats');
await p.evaluate(()=>{window.tile='orbit open notes';dispatchEvent(new Event('orbit-widget'))});
await active('notes');
await p.evaluate(()=>document.getElementById('voice-background').click());
await p.waitForFunction(()=>window.bgMode===true);
await p.evaluate(()=>{window.OrbitAndroidBackground=true;dispatchEvent(new Event('orbit-android-pause'))});
await speak('orbit open calculator');
await active('notes');
assert.equal(await p.evaluate(()=>logVoice.at(-1)),'voiceListen');
await p.evaluate(()=>{window.tile='orbit open calculator';window.OrbitAndroidBackground=false;dispatchEvent(new Event('orbit-android-resume'))});
await active('calculator');
await p.waitForFunction(()=>document.getElementById('orbit-voice').getAttribute('aria-pressed')==='true');
await p.evaluate(()=>dispatchEvent(new Event('orbit-stop-mic')));
await p.waitForFunction(()=>logVoice.at(-1)==='voiceStop');
assert.equal(await p.evaluate(()=>document.getElementById('voice-persistent').checked),false);
console.log('PASS hands-free toggle, Notes, Calendar, draft preservation and stop');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
