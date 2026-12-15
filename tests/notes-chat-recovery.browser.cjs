const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');switchTab('notes')});await p.evaluate(async()=>{
 ensureSupabase=async()=>({rpc:async()=>({error:{code:'offline',message:'Offline fixture'}})});
 await OrbitNoteStore.saveMany(currentUser.id,[
 {id:'11111111-1111-4111-8111-111111111111',patch:{title:'Travel plan',content:'- [ ] Tickets',color:'blue',tags:['Travel']}},
 {id:'22222222-2222-4222-8222-222222222222',patch:{title:'Design ideas',content:'Sketch new layouts',color:'amber',tags:['Work']}},
 {id:'33333333-3333-4333-8333-333333333333',patch:{title:'Daily template',content:'- [ ] Task',color:'green',is_template:true}}]);
 OrbitNotes.stop();switchTab('notes');
});await p.waitForFunction(()=>OrbitNotes.state.rows.length===3);const cards=p.locator('.orbit-note-card');if(await cards.count()!==2)throw Error('Personal collection incorrect');

p.on('pageerror',e=>console.error(e.message));

await p.evaluate(()=>OrbitNotes.open(null,{title:'Priorities',content:'- [x] Finished\n- [ ] Alpha\n- [ ] Beta'}));
const order=async expected=>{
 const actual=await p.locator('#note-preview [data-task-text]').evaluateAll(nodes=>nodes.map(n=>n.value).join('|'));
 if(actual!==expected)throw Error('Unexpected order '+actual);
};
const action=async(index,selector)=>{
 await p.locator('[data-task-options="'+index+'"]').click();
 await p.locator('.task-options '+selector).click();
};
await order('Alpha|Beta|Finished');
await action(2,'[data-level=High]');
await p.locator('[data-task-text="2"]').fill('Beta edited');
await action(2,'[data-step="-1"]');
await order('Beta edited|Alpha|Finished');
await action(1,'[data-step="1"]');
await p.locator('[data-preview-task="1"]').click();
await order('Beta edited|Finished|Alpha');
await action(0,'[data-remove-task]');
await order('Beta edited|Alpha');
await p.locator('#note-close').click();
await p.waitForFunction(()=>OrbitNotes.state.rows.some(r=>r.title==='Priorities'));
await p.evaluate(()=>OrbitNotes.open(OrbitNotes.state.rows.find(r=>r.title==='Priorities').id));
await order('Beta edited|Alpha');
await p.waitForSelector('.task-flag.task-High');
await p.locator('#note-close').click();
console.log('PASS task priority, text editing, movement, delete, completion and reopen');
await p.evaluate(()=>OrbitNotes.open(null,{title:'Tasks',content:'- [x] First\n- [x] > 5. LPA TO UPDATE\n- [ ] Test <div>'}));
await p.waitForSelector('#note-preview [data-preview-task]');
if(await p.locator('#note-preview [data-preview-task]').count()!==3)throw Error('Missing checkboxes');
await p.locator('[data-preview-task="2"]').click();
if(!await p.locator('[data-preview-task="2"]').isChecked())throw Error('Check failed');
await p.locator('#note-close').click();
await p.evaluate(async()=>{
 const canvas=document.createElement('canvas');canvas.width=87;canvas.height=64;
 const blob=await new Promise(resolve=>canvas.toBlob(resolve));
 const url=URL.createObjectURL(blob),tile=document.createElement('div'),img=new Image();
 img.alt='Photo';tile.append(img);document.body.append(tile);img.src=url;await img.decode();
 URL.revokeObjectURL(url);
 openBatchLightbox(['blob:outdated'],0,tile);
});
await p.waitForFunction(()=>document.querySelector('#lightbox-img').naturalWidth===87);
await p.evaluate(()=>closeMediaLightbox());
await p.evaluate(async()=>{
 let count=0;
 const path=SB_URL+'/storage/v1/object/public/chat-assets/test.jpg';
 ensureSupabase=async()=>({storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:path.replace('/public/','/sign/')+'?token='+ ++count}})})}});
 const cached=await getSignedOrbitMediaUrl(path);
 const img=new Image();img.src=cached;
 await retryMediaPreview(img);
 if(count!==2||!img.src.endsWith('token=2'))throw Error('Failed signed link reused');
});
console.log('PASS interactive checklist and full-screen photo after URL revocation');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
