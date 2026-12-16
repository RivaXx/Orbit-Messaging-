const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');switchTab('notes')});await p.evaluate(async()=>{
 ensureSupabase=async()=>({rpc:async()=>({error:{code:'offline',message:'Offline fixture'}})});
 await OrbitNoteStore.saveMany(currentUser.id,[
 {id:'11111111-1111-4111-8111-111111111111',patch:{title:'Travel plan',content:'- [ ] Tickets',color:'blue',tags:['Travel']}},
 {id:'22222222-2222-4222-8222-222222222222',patch:{title:'Design ideas',content:'Sketch new layouts',color:'amber',tags:['Work']}},
 {id:'33333333-3333-4333-8333-333333333333',patch:{title:'Daily template',content:'- [ ] Task',color:'green',is_template:true}}]);
 OrbitNotes.stop();switchTab('notes');
});await p.waitForFunction(()=>OrbitNotes.state.rows.length===3);const cards=p.locator('.orbit-note-card');if(await cards.count()!==2)throw Error('Personal collection incorrect');

p.on('pageerror',e=>console.error(e.message));


await p.evaluate(async()=>{
 OrbitResume.start(currentUser.id,false);
 await OrbitNotes.open(null,{title:'Resume test',content:'private note contents'});
 document.getElementById('note-body-inp').dispatchEvent(new Event('input'));await OrbitNotes.save();OrbitResume.pause();
 const snapshot=sessionStorage.getItem('orbit-position-v1:'+currentUser.id);
 if(!JSON.parse(snapshot).note||snapshot.includes('private note'))throw Error('Invalid checkpoint '+snapshot+' '+OrbitNotes.resumeId()+' '+document.querySelector('.liquid-tab-btn.active')?.dataset.tab);
});
await p.reload({waitUntil:'domcontentloaded'});
await p.evaluate(()=>{
 OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
 ensureSupabase=async()=>({rpc:async()=>({error:{code:'offline'}})});
 document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));
 document.getElementById('screen-dash').classList.add('active');
 OrbitResume.start(currentUser.id,false);
});
await p.waitForFunction(()=>document.getElementById('modal-note').classList.contains('active')&&document.getElementById('note-title-inp').value==='Resume test');
await p.evaluate(async()=>{
 await OrbitNotes.close();
 switchTab('main-chats');
 const id=currentUser.id,room='self_'+id;
 window.OrbitCrypto={isUnlocked:()=>true,readDraft:async()=> 'draft text',saveDraft:async()=>{}};
 currentRoom=room;
 document.getElementById('screen-chat').classList.add('active');
 OrbitResume.pause();
 const saved=sessionStorage.getItem('orbit-position-v1:'+id);
 if(JSON.parse(saved).room!==room)throw Error('Missing room');
 window.orbitResumeCachedFeed=()=>window.restoredFeed=true;
 document.dispatchEvent(new Event('orbit-encryption-unlocked'));
});
await p.waitForFunction(()=>window.restoredFeed&&document.getElementById('msg-input').value==='draft text');
await p.evaluate(()=>{
 currentRoom=null;
 window.openChatRoom=(id)=>window.resumed=id;
 OrbitResume.start('different-user',false);
 if(window.resumed)throw Error('Wrong account');
 OrbitResume.start(currentUser.id,false);
 if(window.resumed!=='self_'+currentUser.id)throw Error('Cold chat resume failed');
 OrbitResume.reset();
 if(sessionStorage.getItem('orbit-position-v1:'+currentUser.id))throw Error('Signout did not clear checkpoint');
});
console.log('PASS saved note after reload, warm draft, cold chat, account isolation and signout');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
