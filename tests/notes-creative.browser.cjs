const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');switchTab('notes')});await p.evaluate(async()=>{
 ensureSupabase=async()=>({rpc:async()=>({error:{code:'offline',message:'Offline fixture'}})});
 await OrbitNoteStore.saveMany(currentUser.id,[
 {id:'11111111-1111-4111-8111-111111111111',patch:{title:'Travel plan',content:'- [ ] Tickets',color:'blue',tags:['Travel']}},
 {id:'22222222-2222-4222-8222-222222222222',patch:{title:'Design ideas',content:'Sketch new layouts',color:'amber',tags:['Work']}},
 {id:'33333333-3333-4333-8333-333333333333',patch:{title:'Daily template',content:'- [ ] Task',color:'green',is_template:true}}]);
 OrbitNotes.stop();switchTab('notes');
});await p.waitForFunction(()=>OrbitNotes.state.rows.length===3);const cards=p.locator('.orbit-note-card');if(await cards.count()!==2)throw Error('Personal collection incorrect');

p.on('pageerror',e=>console.error(e.message));
const tap=sel=>p.locator(sel).first().click();
await tap('.notes-create');await tap('[data-start=map]');
await p.locator('.orbit-map-root').fill('Workshop');
await tap('.orbit-note-map>button');await p.locator('[data-map-index="0"]').fill('Project');
await tap('[aria-label="Add child branch"]');await p.locator('[data-map-index="1"]').fill('Test');
await tap('.map-actions button:nth-child(4)');await tap('[aria-label="Arrange branch"]');
await p.getByText('Add above',{exact:false}).last().click();
await p.locator('[data-map-index="0"]').fill('Earlier');
await tap('[aria-label="Arrange branch"]');await p.locator('.map-delete button').nth(3).click();
const labels=await p.locator('[data-map-index]').evaluateAll(items=>items.map(i=>i.value));
if(labels.join('|')!=='Project|Test|Earlier')throw Error('Ordering failed '+labels);
await tap('.map-actions button:last-child');await tap('.map-actions button:last-child');await tap('.map-actions button:last-child');
const pane=await p.locator('.orbit-map-canvas').last().boundingBox();
const before=await p.locator('.map-stage').boundingBox();
await p.mouse.move(pane.x+18,pane.y+25);await p.mouse.down();await p.mouse.move(pane.x+38,pane.y+95);await p.mouse.up();
const after=await p.locator('.map-stage').boundingBox();
if(Math.abs(after.y-before.y-70)>1)throw Error('Pan failed');
await tap('.map-actions button:nth-child(4)');
await tap('[aria-label="Collapse branch"]');
if(await p.locator('[data-map-index="1"]').isVisible())throw Error('Collapse failed');
await tap('[aria-label="Expand branch"]');
await tap('.map-actions button:nth-child(2)');await tap('[aria-label="Zoom out"]');
if(await p.locator('.map-actions button').nth(1).textContent()!=='83%')throw Error('Zoom out failed');
await tap('[aria-label="Zoom in"]');
const touch=await p.context().newCDPSession(p);
for(const [type,dx] of [['touchStart',30],['touchMove',60],['touchMove',90],['touchEnd',0]]){
    await touch.send('Input.dispatchTouchEvent',{type,touchPoints:dx?[{x:180-dx,y:420,id:1},{x:180+dx,y:420,id:2}]:[]});
}
if(parseInt(await p.locator('.map-actions button').nth(1).textContent())<=100)throw Error('Pinch failed');
await p.locator('.map-actions button').nth(1).click();
await tap('.map-actions button:nth-child(4)');await tap('[aria-label="Delete branch"]');await tap('.map-delete button:nth-of-type(2)');
if(await p.locator('[data-map-index]').count())throw Error('Subtree removal failed');
await tap('.map-actions button:last-child');
await tap('[aria-label="Delete branch"]');await tap('.map-delete button');
if(await p.locator('[data-map-index="0"]').inputValue()!=='Test')throw Error('Promotion failed');
await p.getByRole('button',{name:'Undo',exact:true}).last().click();
await tap('.orbit-note-map header button');await p.waitForSelector('#note-preview .orbit-map-node');
await tap('#note-close');await p.waitForFunction(()=>OrbitNotes.state.rows.some(r=>r.title==='Workshop'));
await p.locator('.note-open').filter({hasText:'Workshop'}).first().click();
await p.waitForSelector('#note-preview .orbit-map-node');await tap('#note-close');
await tap('.notes-create');await tap('[data-start=drawing]');await tap('[data-ink=Pen]');
const rect=await p.locator('.notes-drawing').boundingBox();
await p.mouse.move(rect.x+22,rect.y+22);await p.mouse.down();await p.mouse.move(rect.x+120,rect.y+130,{steps:32});await p.mouse.up();
if(!await p.locator('.notes-drawing').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===0&&v<200)))throw Error('No ink');
await tap('[data-undo]');await tap('[data-redo]');await tap('[data-add-drawing]');
await p.waitForSelector('.ink-studio',{state:'detached'});console.log('PASS map edit, promotion, undo, visual reopen, drawing export');}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
