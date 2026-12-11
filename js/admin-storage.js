/* Cleanup manages chat content only. Never clear Notes databases or caches. */
window.OrbitAdminStorage=(()=>{
 let current=null;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const bytes=value=>{let n=Math.max(0,Number(value)||0),u=0;while(n>=1024&&u<3){n/=1024;u++}return n.toLocaleString(undefined,{maximumFractionDigits:u?2:0})+' '+['B','KB','MB','GB'][u]};
 const valid=s=>s===current&&currentUser?.id===s.owner&&isPrimaryAdmin()&&s.root.isConnected;
 function close(){if(!current)return;current.paused=true;current.root.remove();current=null;}
 function status(s,message){if(valid(s))s.root.querySelector('[data-status]').textContent=message;}
 function inventoryHTML(data){
  if(data?.notes_protected!==true||!Array.isArray(data.buckets))throw Error('This backend has not verified Notes protection. Cleanup is unavailable until its update is installed.');
  const all=data.buckets.reduce((n,b)=>n+Number(b.bytes||0),0),eligible=data.buckets.reduce((n,b)=>n+Number(b.eligible_bytes||0),0),files=data.buckets.reduce((n,b)=>n+Number(b.eligible_files||0),0);
  return '<section class="storage-overview"><small>LIVE LISTED STORAGE</small><strong>'+bytes(all)+'</strong><div><span><b>'+bytes(eligible)+'</b> eligible chat media</span><span><b>'+files.toLocaleString()+'</b> eligible files</span></div></section><p class="storage-protected">✓ All Notes, shared Notes, attachments, history, debts and expenses are protected. Accounts and profile pictures are preserved.</p><div class="storage-buckets">'+data.buckets.map(b=>'<div><span><b>'+esc(b.bucket)+'</b><small>'+Number(b.files||0).toLocaleString()+' files · '+Number(b.eligible_files||0).toLocaleString()+' eligible</small></span><strong>'+bytes(b.bytes)+'</strong></div>').join('')+'</div><p>'+Number(data.messages||0).toLocaleString()+' chat messages · '+Number(data.legacy_messages||0).toLocaleString()+' legacy messages · '+Number(data.schedules||0).toLocaleString()+' scheduled messages before this snapshot.</p><p class="storage-hint">Files created or changed after the snapshot are preserved. This shows live object metadata; Supabase’s historical quota/billing counters can update separately. Database allocation and protected Notes prevent total project usage from becoming zero.</p>';
 }
 function paintProgress(s,result){
  if(!valid(s))return;s.job=result.complete?null:result.job_id;
  const done=Number(result.files||0),total=Number(result.total_files||0);s.root.querySelector('[data-progress]').innerHTML='<progress max="'+(total||1)+'" value="'+done+'" aria-label="Verified files removed"></progress><b>'+done.toLocaleString()+' / '+total.toLocaleString()+' files verified removed · '+bytes(result.removed_bytes)+'</b><p>'+Number(result.messages||0)+' messages + '+Number(result.legacy_messages||0)+' legacy messages removed · '+Number(result.schedules||0)+' schedules removed · '+Number(result.pending||0)+' files pending · '+Number(result.protected_files||0)+' files newly protected.</p><small>Snapshot: '+esc(new Date(result.cutoff).toLocaleString())+'</small>';
  applyOrbitCleanupCutoff(result.cutoff);orbitCleanupJob=s.job;orbitCleanupProgress(result);
 }
 async function refresh(s){
  if(!valid(s)||s.busy)return;s.preview=null;status(s,'Reading live storage and Notes protections…');s.root.querySelector('[data-start]').disabled=true;
  try{const [data,settings]=await Promise.all([orbitCleanupRequest({action:'inventory'}),orbitCleanupRequest({action:'settings'})]);if(!valid(s))return;s.root.querySelector('[data-inventory]').innerHTML=inventoryHTML(data);s.job=settings.job?.complete?null:settings.job?.job_id||null;if(settings.job)paintProgress(s,settings.job);s.root.querySelector('[data-start]').textContent=s.job?'Resume verified cleanup':'Review permanent cleanup';s.root.querySelector('[data-start]').disabled=false;status(s,'No data is deleted by this storage review.');}
  catch(e){status(s,e.message||'Could not read storage. Retry after signing in.');}
 }
 async function review(s){
  if(!valid(s)||s.busy)return;if(s.job)return run(s,{action:'continue',job_id:s.job});
  s.root.querySelector('[data-start]').disabled=true;status(s,'Preparing an exact cleanup snapshot…');
  try{const data=await orbitCleanupRequest({action:'preview'});if(!valid(s))return;s.root.querySelector('[data-inventory]').innerHTML=inventoryHTML(data);s.preview=data;
   const d=document.createElement('dialog');d.className='storage-confirm';d.setAttribute('aria-label','Confirm permanent chat cleanup');d.innerHTML='<h3>Delete everyone’s chat history?</h3><p>Messages, scheduled messages and eligible chat media before '+esc(new Date(data.cutoff).toLocaleString())+' will be permanently removed for all users, including you. Download any chat backups first.</p><p class="storage-protected">Notes and all their related data remain untouched. Accounts and profile pictures remain.</p><label>Type <b>DELETE ALL CHATS</b><input data-phrase autocomplete="off" spellcheck="false" aria-label="Cleanup confirmation phrase"></label><label class="storage-check"><input type="checkbox" data-understand> I understand chat deletion cannot be undone.</label><div><button type="button" data-cancel>Cancel</button><button type="button" data-confirm disabled>Delete chat content permanently</button></div>';s.root.append(d);d.showModal();
   const ready=()=>{d.querySelector('[data-confirm]').disabled=d.querySelector('[data-phrase]').value!=='DELETE ALL CHATS'||!d.querySelector('[data-understand]').checked;};d.querySelector('input').oninput=ready;d.querySelector('[data-understand]').onchange=ready;d.querySelector('[data-cancel]').onclick=()=>d.remove();d.oncancel=e=>{e.preventDefault();d.remove()};d.querySelector('[data-confirm]').onclick=()=>{if(!valid(s)||d.querySelector('[data-confirm]').disabled)return;const preview=s.preview;d.remove();run(s,{action:'clear',confirm:'CLEAR_ALL_MESSAGES',typed_confirmation:'DELETE ALL CHATS',preview_id:preview.preview_id})};status(s,'Review expires at '+new Date(data.expires_at).toLocaleTimeString()+'. Nothing has been deleted.');
  }catch(e){status(s,e.message||'Could not prepare cleanup.');}finally{if(valid(s))s.root.querySelector('[data-start]').disabled=false;}
 }
 async function run(s,body){
  if(!valid(s)||s.busy)return;s.busy=true;s.paused=false;s.root.querySelector('[data-start]').disabled=true;s.root.querySelector('[data-refresh]').disabled=true;status(s,'Deleting chat records and verifying file deletion. Closing this screen pauses further requests after the current server batch.');
  try{let previous=-1;for(let i=0;i<20&&valid(s)&&!s.paused;i++){
    const result=await orbitCleanupRequest(body);if(!valid(s))return;paintProgress(s,result);
    if(result.complete){if(result.inventory)s.root.querySelector('[data-inventory]').innerHTML=inventoryHTML(result.inventory);status(s,'Cleanup completed and verified for its snapshot. Protected Notes and newer content remain.');break;}
    if(result.retry||Number(result.files||0)===previous){status(s,result.message||'Progress saved. Resume later; another request may still hold a short file lease.');break;}previous=Number(result.files||0);body={action:'continue',job_id:result.job_id};
    if(i===19)status(s,'Progress saved. Use Resume verified cleanup to continue the same job.');
   }
   if(valid(s)&&typeof loadMainChats==='function')loadMainChats(true);
  }catch(e){if(valid(s)){status(s,(e.message||'Cleanup paused.')+' Refresh status before resuming.');await refreshAfterError(s);}}
  finally{if(valid(s)){s.busy=false;s.root.querySelector('[data-start]').disabled=false;s.root.querySelector('[data-refresh]').disabled=false;s.root.querySelector('[data-start]').textContent=s.job?'Resume verified cleanup':'Review permanent cleanup';}}
 }
 async function refreshAfterError(s){try{const data=await orbitCleanupRequest({action:'settings'});if(valid(s)&&data.job)paintProgress(s,data.job)}catch(_){} }
 async function orphans(s){
  if(!valid(s)||s.busy)return;status(s,'Reviewing uploads older than seven days. Keeping all Notes, DPs and referenced chat files…');
  const button=s.root.querySelector('[data-orphans]');button.disabled=true;
  try{const report=await orbitCleanupRequest({action:'orphan_preview'});if(!valid(s))return;
   if(!report.notes_protected||!report.profiles_protected)throw Error('Protection verification failed.');
   const d=document.createElement('dialog');d.className='storage-confirm';d.setAttribute('aria-label','Review abandoned uploads');d.innerHTML='<h3>Reclaim abandoned uploads</h3><p>'+Number(report.files).toLocaleString()+' files · '+bytes(report.bytes)+'. Only unreferenced uploads older than seven days are eligible. Chat messages, Notes, history, shared notes, accounts and DP photos stay intact.</p><label>Type <b>DELETE ABANDONED UPLOADS</b><input data-phrase autocomplete="off" aria-label="Abandoned upload confirmation"></label><p data-orphan-status role="status">Review expires in ten minutes. No files deleted.</p><div><button type="button" data-close>Close</button><button type="button" data-confirm disabled>Delete abandoned uploads</button></div>';s.root.append(d);d.showModal();d.querySelector('[data-close]').onclick=()=>d.remove();d.oncancel=e=>{e.preventDefault();if(!s.busy)d.remove()};d.querySelector('input').oninput=e=>{d.querySelector('[data-confirm]').disabled=e.target.value!=='DELETE ABANDONED UPLOADS'||!Number(report.files)};
   d.querySelector('[data-confirm]').onclick=async()=>{if(s.busy||!valid(s))return;s.busy=true;d.querySelectorAll('button,input').forEach(b=>b.disabled=true);try{for(let i=0;i<50&&valid(s);i++){const result=await orbitCleanupRequest({action:'orphan_clear',review_id:report.review_id,confirmation:'DELETE ABANDONED UPLOADS'});if(!valid(s))return;d.querySelector('[data-orphan-status]').textContent=Number(result.deleted)+' files verified removed · '+bytes(result.removed_bytes)+' reclaimed · '+Number(result.protected_files)+' preserved after a new reference.';if(result.complete||result.retry)break;}status(s,'Abandoned-upload cleanup checked. Notes and DPs preserved. Refresh storage for live bytes; historical Supabase counters can lag.');}catch(e){d.querySelector('[data-orphan-status]').textContent=e.message;}finally{s.busy=false;if(d.isConnected)d.querySelector('[data-close]').disabled=false;}};
  }catch(e){status(s,e.message);}finally{if(valid(s))button.disabled=false;}
 }
 function open(){
  if(!isPrimaryAdmin())return showToast('Primary administrator only.','error');close();const root=document.createElement('dialog');root.className='orbit-storage-console';root.setAttribute('aria-label','Admin storage cleanup');root.innerHTML='<header><div><small>ORBIT ADMIN</small><h2>Storage cleanup</h2></div><button type="button" data-close aria-label="Close storage cleanup">×</button></header><div data-inventory></div><section data-progress class="storage-progress"></section><p data-status role="status" aria-live="polite"></p><footer><button type="button" data-refresh>Refresh storage</button><button type="button" data-orphans>Reclaim abandoned uploads</button><button type="button" data-start disabled>Review permanent cleanup</button></footer>';document.body.append(root);root.showModal();const s=current={root,owner:currentUser?.id,job:null,preview:null,busy:false,paused:false};root.querySelector('[data-close]').onclick=close;root.oncancel=e=>{e.preventDefault();close()};root.querySelector('[data-refresh]').onclick=()=>refresh(s);root.querySelector('[data-start]').onclick=()=>review(s);refresh(s);
 }
 document.addEventListener('orbit-encryption-locked',close);
 return {open,close};
})();
