// Run separately with Playwright available in NODE_PATH. All accounts/data are synthetic.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),assert=require('node:assert/strict');
const server=http.createServer((req,res)=>{
 res.setHeader('Content-Type','text/html');res.end('<!doctype html><input id="notes-search"><div id="notes-list"></div>');
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.addScriptTag({content:fs.readFileSync('js/orbit-note-sharing.js','utf8')});
  await page.addStyleTag({content:fs.readFileSync('notes.css','utf8')});
  await page.evaluate(()=>{
   window.escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
   window.showToast=()=>{};window.orbitUpdateNotesViewport=()=>{};
   window.testRow={note:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',user_id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'Trip plan',content:'Tickets',revision:'1',attachments:[],updated_at:new Date().toISOString()},role:'viewer',owner_name:'Test friend'};
   window.calls=[];window.copies=[];window.mode='ok';
   window.ensureSupabase=async()=>({rpc:async(name,args)=>{
    window.calls.push({name,args});
    if(name==='orbit_shared_notes')return {data:[structuredClone(window.testRow)]};
    if(name==='orbit_edit_shared_note'){
     if(window.mode==='offline')throw Error('Offline');
     if(window.mode==='conflict')return {data:{applied:false,note:{...window.testRow.note,revision:'99'}}};
     if(window.mode==='revoked')return {error:{code:'42501'}};
     window.testRow.note={...window.testRow.note,...args.patch,revision:String(Number(window.testRow.note.revision)+1)};
     return {data:{applied:true,note:structuredClone(window.testRow.note),receipt_revision:window.testRow.note.revision}};
    }
    return {data:[]};
   }});
   window.startSharing=()=>OrbitNoteSharing.start({owner:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',account:()=>true,
    sync:async()=>{},copy:async note=>window.copies.push(note),dialog:(title,html)=>{
     const d=document.createElement('dialog');d.className='notes-sheet';d.innerHTML='<div class="notes-sheet-heading"><h2>'+title+'</h2><form method="dialog"><button>Close</button></form></div>'+html;
     document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();return d;
    }});
   window.startSharing();OrbitNoteSharing.show(true);
  });
  await page.getByRole('button',{name:/Can view/}).click();
  assert.equal(await page.locator('[data-content]').evaluate(el=>el.readOnly),true);
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.evaluate(()=>{window.testRow.role='editor';OrbitNoteSharing.show(true);});
  await page.getByRole('button',{name:/Can edit/}).click();
  await page.locator('[data-content]').fill('Book train');
  await page.getByText('All changes saved',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.testRow.note.content),'Book train');
  await page.evaluate(()=>window.mode='offline');
  await page.locator('[data-content]').fill('Offline change');
  await page.getByText(/Offline.*draft is kept/).waitFor();
  assert.match(await page.evaluate(()=>localStorage.getItem('orbit-shared-draft-cccccccc-cccc-4ccc-8ccc-cccccccccccc-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')),/Offline change/);
  const failedMutation=await page.evaluate(()=>window.calls.filter(c=>c.name==='orbit_edit_shared_note').at(-1).args.mutation_id);
  await page.evaluate(()=>window.mode='ok');await page.getByRole('button',{name:'Retry sync'}).click();
  await page.getByText('All changes saved',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.name==='orbit_edit_shared_note').at(-1).args.mutation_id),failedMutation);
  await page.evaluate(()=>window.mode='conflict');await page.locator('[data-content]').fill('My conflicting draft');
  await page.getByText(/Another person changed/).waitFor();
  await page.getByRole('button',{name:'Keep a personal copy'}).click();
  assert.equal(await page.evaluate(()=>window.copies.at(-1).content),'My conflicting draft');
  await page.getByRole('button',{name:'Close',exact:true}).click();
  // Simulate a revoked membership; the draft remains available from the collection.
  await page.evaluate(()=>{window.ensureSupabase=async()=>({rpc:async()=>({data:[]})});OrbitNoteSharing.show(true);});
  await page.getByRole('button',{name:/Recover unsent draft/}).click();
  assert.equal(await page.evaluate(()=>window.copies.length),2);
  await page.evaluate(()=>OrbitNoteSharing.stop());
  assert.equal(await page.locator('#notes-shared').count(),0);
  assert.equal(await page.locator('dialog[open]').count(),0);
  console.log('PASS shared Notes viewer/editor, autosave, offline retry identity, conflict recovery, revocation draft and account cleanup');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
