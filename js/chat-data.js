// Chat archives and OS share reception. Nothing restores deleted server history.
(()=>{
 'use strict';
 let active=null,archive=null,urls=[],busy=false,shareOpened=false,selectionEpoch=0;
 let androidShareRequested=false,androidShareChecking=false,androidSharePresented=null;
 const account=()=>typeof currentUser!=='undefined'?currentUser?.id:null;
 const check=id=>{if(account()!==id)throw Error('The signed-in account changed. Please start again.');};
 const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
 const button=(label,fn)=>{const node=el('button',label);node.type='button';node.onclick=fn;return node;};
 function close(){selectionEpoch++;active?.remove();active=null;archive=null;shareOpened=false;urls.forEach(URL.revokeObjectURL);urls=[];if(androidShareRequested)queueMicrotask(drainAndroidShare);}
 function panel(title){
  if(busy)return null;close();
  const overlay=el('div',undefined,'orbit-data-overlay'),dialog=el('section',undefined,'orbit-data-dialog');
  overlay.append(dialog);dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title);
  const head=el('header');head.append(el('h2',title),button('Close',close));dialog.append(head);
  document.body.append(overlay);active=overlay;dialog.tabIndex=-1;dialog.focus();return dialog;
 }
 const status=(box,text)=>{box.textContent=text;};
 function targets(){
  const rows=new Map();
  let recent=[];try{recent=JSON.parse(localStorage.getItem(`orbit_recent_chats_v27_${account()}`)||'[]');}catch(_){}
  const rank=new Map(recent.map((item,index)=>[item.roomId,index]));
  const add=(key,row)=>{
   const old=rows.get(key), score=rank.get(row.id)??Infinity;
   if(!old||Number(old.id.startsWith('dm_'))>Number(row.id.startsWith('dm_'))||
       old.id.startsWith('dm_')===row.id.startsWith('dm_')&&score<old.rank)rows.set(key,{...row,rank:Math.min(old?.rank??Infinity,score)});
   else old.rank=Math.min(score,old.rank);
  };
  if(typeof allRoomsMap!=='undefined')allRoomsMap.forEach(room=>{
   if(!room?.participants?.includes(account()))return;
   const peer=room.is_direct?room.participants.find(id=>id!==account()):null;
   const user=typeof globalUsersMap!=='undefined'?globalUsersMap.get(peer):null;
   add(peer?`peer:${peer}`:`room:${room.id}`,{id:room.id,title:user?.display_name||room.name||room.title||'Conversation',peer,subtitle:peer?user?.username:'Group chat'});
  });
  if(typeof myFriendsSet!=='undefined'&&typeof globalUsersMap!=='undefined')myFriendsSet.forEach(id=>{
   const user=globalUsersMap.get(id);if(!user||rows.has(`peer:${id}`))return;
   add(`peer:${id}`,{id:'dm_'+id,title:user.display_name||'Contact',peer:id,subtitle:user.username});
  });
  if(account())add('self',{id:'self_'+account(),title:'Note to Self',subtitle:'Private chat',isSelf:true});
  return [...rows.values()].sort((a,b)=>(a.rank-b.rank)||a.title.localeCompare(b.title));
 }
 function saveBlob(blob,name){
  const url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download=name.replace(/[\\/:*?"<>|]/g,'_');document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 function attachments(row){return (row.attachments||[]).map(a=>{if(typeof a==='string'){try{return JSON.parse(a);}catch{return {url:a};}}return a;}).filter(a=>a&&typeof a==='object');}
 async function mediaBlob(a,row,client){
  if(a.encrypted){const r=await client.storage.from(a.storage_bucket).download(a.storage_path);if(r.error)throw r.error;return window.OrbitCrypto.decryptAttachment(r.data,a,row.sender_id);}
  const url=await resolveMediaUrlForAccess(a.url||a.storage_path);
  if(!url||!/^https:\/\//.test(url))throw Error('An attachment is unavailable. Retry or export without media.');
  const response=await fetch(url,{signal:AbortSignal.timeout(45000),credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('An attachment could not be downloaded. Retry or export without media.');
  return response.blob();
 }
 async function* records(owner,scope,withMedia,progress,core){
  const client=await ensureSupabase(),snapshot=new Date().toISOString();check(owner);
  yield {kind:'manifest',created_at:snapshot,scope:scope||'all',media:withMedia,rooms:targets().map(({id,title})=>({id,title}))};
  let cursor=null,count=0,bytes=0;
  while(true){
   check(owner);if(!progress.isConnected)throw Error('Backup cancelled.');let q=client.from('messages').select('*').lt('created_at',snapshot).order('created_at').order('id').limit(100);
   if(scope)q=q.eq('room',scope);
   if(cursor)q=q.or('created_at.gt.'+cursor.created_at+',and(created_at.eq.'+cursor.created_at+',id.gt.'+cursor.id+')');
   const answer=await q;if(answer.error)throw answer.error;check(owner);
   const rows=answer.data||[];if(!rows.length)break;
   for(const row of rows){
    cursor={created_at:row.created_at,id:row.id};if(typeof orbitIsMessageHidden==='function'&&orbitIsMessageHidden(row.id))continue;
    if(row._e2ee_locked&&!row.deleted_at&&!row.is_deleted)throw Error('Unlock Chat security, then retry the backup. Unverified messages cannot be exported.');
    if(++count>10000)throw Error('Select one chat for backups larger than 10,000 messages.');
    const expired=row.type==='location'&&Date.parse(row.location_expires_at||row.expires_at)<=Date.now();
    const saved={id:row.id,room:row.room,sender_id:row.sender_id,username:row.username||'Orbit user',created_at:row.created_at,type:row.type,text:expired?'Location expired':String(row.text||''),deleted:!!(row.deleted_at||row.is_deleted),attachments:[]};
    if(row.reply_to&&!saved.deleted){let reply=row.reply_to;try{if(typeof reply==='string')reply=JSON.parse(reply);}catch{reply=null;}if(reply)saved.quote={username:reply.username||'Orbit user',text:reply.type==='location'||/geo:|Location \(GPS\)/i.test(reply.text||'')?'Location shared':String(reply.text||'').slice(0,10000)};}
    if(saved.deleted)saved.text='This message was deleted';
    for(const [index,a]of attachments(row).entries()){
     // View-once and expired coordinates are deliberately not retained in archives.
     if(a.view_once||row.type==='view_once'||expired||saved.deleted)continue;
     const fileId=row.id+':'+index,meta={id:fileId,name:String(a.name||'Attachment').slice(0,250),type:a.type||row.type,mime:a.mime||'',included:false};
     if(a.poll||a.contact)meta.detail=a.poll||a.contact;
     if(withMedia&&(a.url||a.storage_path)&&['image','video','file','document','xlsx','audio','voice'].includes(a.type||row.type)){
      progress.textContent='Backing up message '+count+' · downloading '+meta.name;
      let blob=await mediaBlob(a,row,client);check(owner);
      bytes+=blob.size;if(blob.size>49*1024*1024||bytes>110*1024*1024)throw Error('Media exceeds this archive’s limit. Select one chat or export without media.');
      meta.included=true;meta.mime=blob.type||meta.mime;meta.size=blob.size;
      yield {kind:'file',...meta};
      for(let offset=0;offset<blob.size;offset+=core.CHUNK_SIZE){check(owner);yield {kind:'chunk',id:fileId,offset,data:core.backupBase64(new Uint8Array(await blob.slice(offset,offset+core.CHUNK_SIZE).arrayBuffer()))};}
      blob=null;
     }
     saved.attachments.push(meta);
    }
    yield {kind:'message',message:saved};progress.textContent='Encrypting '+count+' messages…';
   }
   if(rows.length<100)break;
  }
  yield {kind:'summary',messages:count,media_bytes:bytes};
 }
 async function openBackup(){
  const owner=account();if(!owner){showToast('Sign in before backing up chats.','info');return;}
  const box=panel('Chat backup & restore');if(!box)return;
  box.append(el('p','Save a private, encrypted copy of chats you can access. Keep its passphrase: Orbit cannot reset it. Restore opens an archive on this device and never republishes messages.'));
  const scope=el('select');scope.setAttribute('aria-label','Backup conversation');scope.append(new Option('All my chats',''));targets().forEach(t=>scope.append(new Option(t.title,t.id)));box.append(scope);
  const media=el('input');media.type='checkbox';media.checked=true;const mediaLabel=el('label','Include photos, videos and files ');mediaLabel.prepend(media);box.append(mediaLabel);
  const pass=el('input');pass.type='password';pass.autocomplete='new-password';pass.placeholder='Separate backup passphrase (20+ characters)';pass.setAttribute('aria-label','Backup passphrase');pass.maxLength=256;box.append(pass);
  const repeat=el('input');repeat.type='password';repeat.autocomplete='new-password';repeat.placeholder='Repeat passphrase for a new backup';repeat.setAttribute('aria-label','Repeat backup passphrase');box.append(repeat);
  const note=el('p','Up to 10,000 messages and 110 MB of media per archive. For larger histories, export individual chats. View-once media and expired locations are excluded.','orbit-data-muted');box.append(note);
  const progress=el('p','', 'orbit-data-status');progress.setAttribute('role','status');box.append(progress);
  const exportBtn=button('Create encrypted backup',async()=>{
   if(busy)return;let password=pass.value;
   if(password!==repeat.value){status(progress,'The passphrases do not match.');return;}
   busy=true;exportBtn.disabled=restoreBtn.disabled=true;
   try{check(owner);const core=await import('./chat-backup-core.mjs');status(progress,'Preparing encrypted archive…');const stream=records(owner,scope.value,media.checked,progress,core);
    const blob=await core.createBackup(stream,password,owner);check(owner);if(!box.isConnected)throw Error('Backup cancelled.');saveBlob(blob,'Orbit-'+new Date().toISOString().slice(0,10)+'.orbitbackup');status(progress,'Backup created. Keep the downloaded file and passphrase somewhere safe.');
   }catch(e){status(progress,e.message);}finally{password='';pass.value=repeat.value='';busy=false;exportBtn.disabled=restoreBtn.disabled=false;}
  });
  const input=el('input');input.type='file';input.accept='.orbitbackup,application/vnd.orbit.backup';input.hidden=true;
  const restoreBtn=button('Open a backup',()=>input.click());
  input.onchange=async()=>{
   const file=input.files?.[0];if(!file||busy)return;busy=true;exportBtn.disabled=restoreBtn.disabled=true;let password=pass.value;
   try{
    check(owner);const core=await import('./chat-backup-core.mjs'),messages=[],files=new Map();let manifest=null,summary=null,lastFile=null;
    await core.readBackup(file,password,owner,record=>{
     check(owner);if(!box.isConnected)throw Error('Restore cancelled.');
     if(record.kind==='manifest'){if(manifest||messages.length||files.size)throw Error('Invalid archive manifest');manifest=record;return;}
     if(!manifest)throw Error('Missing archive manifest');
     if(record.kind==='file'){if(files.has(record.id)||record.size>49*1024*1024)throw Error('Invalid archived file');lastFile={...record,parts:[],received:0};files.set(record.id,lastFile);}
     else if(record.kind==='chunk'){const f=files.get(record.id);if(!f||f!==lastFile||record.offset!==f.received)throw Error('Incomplete archived file');const bytes=core.backupBytes(record.data);f.received+=bytes.length;if(f.received>f.size)throw Error('Invalid file size');f.parts.push(bytes);}
     else if(record.kind==='message'){if(messages.length>=10000||!record.message||typeof record.message.text!=='string')throw Error('Invalid archived message');messages.push(record.message);}
     else if(record.kind==='summary'){if(summary)throw Error('Duplicate archive summary');summary=record;}
     else throw Error('Unknown archive record');
    },n=>status(progress,'Verifying archive record '+n+'…'));
    check(owner);if(!manifest||!summary||summary.messages!==messages.length)throw Error('Incomplete archive summary');
    for(const f of files.values())if(f.received!==f.size)throw Error('An archived attachment is incomplete');
    archive={owner,messages,files,manifest};busy=false;renderArchive(box);
   }catch(e){status(progress,e.message);}finally{password='';pass.value=repeat.value='';input.value='';busy=false;exportBtn.disabled=restoreBtn.disabled=false;}
  };
  box.append(exportBtn,restoreBtn,input);
 }
 function renderArchive(box){
  const data=archive;if(!data||data.owner!==account())return close();
  while(box.children.length>1)box.lastChild.remove();
  box.append(el('p','Restored locally · '+data.messages.length+' message'+(data.messages.length===1?'':'s')+'. No messages or files were uploaded.'));
  const search=el('input');search.type='search';search.placeholder='Search restored messages';search.setAttribute('aria-label','Search restored messages');
  const scope=el('select');scope.setAttribute('aria-label','Restored conversation');scope.append(new Option('All restored chats',''));
  const roomIds=[...new Set(data.messages.map(m=>m.room))];roomIds.forEach(id=>scope.append(new Option(data.manifest.rooms?.find(r=>r.id===id)?.title||id,id)));box.append(scope,search);
  const list=el('div',undefined,'orbit-archive-list'),paging=el('div'),previous=button('Previous',()=>{page--;render();}),next=button('Next',()=>{page++;render();}),count=el('span');paging.append(previous,count,next);box.append(list,paging);let page=0;
  function render(){
   check(data.owner);list.replaceChildren();urls.forEach(URL.revokeObjectURL);urls=[];
   const rows=data.messages.filter(m=>(!scope.value||m.room===scope.value)&&(!search.value||(m.text+' '+m.username).toLowerCase().includes(search.value.toLowerCase())));
   page=Math.min(page,Math.max(0,Math.ceil(rows.length/50)-1));
   for(const m of rows.slice(page*50,page*50+50)){
    const card=el('article',undefined,'orbit-archive-message');card.append(el('small',String(m.username)+' · '+new Date(m.created_at).toLocaleString()));if(m.quote)card.append(el('blockquote',String(m.quote.username)+': '+String(m.quote.text)));card.append(el('p',m.text));
    for(const a of m.attachments||[]){
     if(a.detail){card.append(el('p',JSON.stringify(a.detail)));continue;}const f=data.files.get(a.id);if(!f){card.append(el('small',a.name+' · media not included'));continue;}
     const safeMime=/^(image\/(png|jpe?g|webp|gif|avif)|video\/(mp4|webm)|audio\/[a-z0-9.+-]+)$/i.test(f.mime||'')?f.mime:'application/octet-stream';
     const blob=new Blob(f.parts,{type:safeMime}),url=URL.createObjectURL(blob);urls.push(url);
     if(safeMime.startsWith('image/')){const img=el('img');img.src=url;img.alt=f.name;img.loading='lazy';card.append(img);}
     const link=el('a','Download '+f.name);link.href=url;link.download=String(f.name).replace(/[\\/:*?"<>|]/g,'_');card.append(link);
    }
    list.append(card);
   }
   previous.disabled=page===0;next.disabled=(page+1)*50>=rows.length;count.textContent=' '+(rows.length?page*50+1:0)+'–'+Math.min((page+1)*50,rows.length)+' of '+rows.length+' ';
  }
  search.oninput=scope.onchange=()=>{page=0;render();};render();
 }
 function clearShareUrl(){const url=new URL(location.href);url.searchParams.delete('orbitShare');history.replaceState({},'',url.pathname+url.search+url.hash);}
 async function composeShare(payload,id,owner,discard=null){
   check(owner);
   const box=panel('Send photos and files');if(!box){shareOpened=false;return;}
   box.classList.add('orbit-share-sheet');active.classList.add('orbit-share-overlay');
   const epoch=selectionEpoch,checkSelection=()=>{check(owner);if(epoch!==selectionEpoch)throw Error('This selection was closed. Choose the files again.');};
   const count=payload.files.length;
   box.append(el('p',count?`${count} ${count===1?'attachment':'attachments'} · Choose a chat to review`:'Choose a chat for the shared text.','orbit-share-summary'));
   const text=[payload.title,payload.text,payload.url].filter(Boolean).join('\n').slice(0,20000);if(text)box.append(el('p',text.slice(0,300),'orbit-data-muted'));
   const search=el('input');search.type='search';search.placeholder='Search chats';search.setAttribute('aria-label','Find a recipient');box.append(search);
   const list=el('div',undefined,'orbit-share-targets');box.append(list);
   const progress=el('p','','orbit-share-progress');progress.setAttribute('role','status');box.append(progress);
   const select=async target=>{
    if(busy)return;busy=true;
    try{
     checkSelection();
     if(document.getElementById('modal-media-preview')?.classList.contains('active'))throw Error('Finish or cancel the current attachment preview first.');
     progress.textContent=`Opening ${target.title}…`;
     const navigate=async()=>{
      check(owner);
      let room=target.id;
      if(target.peer&&room.startsWith('dm_'))room=await resolveCanonicalRoomId(target.peer,target.title);
      check(owner);
      if(!room)throw Error('Could not open that conversation. Check your connection and retry.');
      await openChatRoom(room,target.title,null,!!target.isSelf,target.peer,{sharedMedia:true});
      check(owner);
      const exact=currentRoom===room;
      const samePeer=target.peer&&typeof activeChatPeerId!=='undefined'&&activeChatPeerId===target.peer;
      if(!exact&&!samePeer)throw Error('The selected chat could not open. Retry or choose another recipient.');
      return currentRoom;
     };
     if(!payload.files.length){
      await navigate();checkSelection();
      const composer=document.getElementById('msg-input');
      if(composer&&text){composer.value=[composer.value,text].filter(Boolean).join('\n');composer.dispatchEvent(new Event('input',{bubbles:true}));}
     }
     if(payload.files.length){
      const files=payload.load?await payload.load(checkSelection,progress):payload.files;
      checkSelection();
      const previews=await prepareMediaPreviewItems(files.map(file=>({file,name:file.name,type:file.type.startsWith('image/')?'image':file.type.startsWith('video/')?'video':file.type.startsWith('audio/')?'audio':'file'})),undefined,{fast:true});
      try{checkSelection();}catch(e){previews.forEach(releaseMediaPreviewItem);throw e;}
      openMediaPreviewScreen(previews,{roomId:target.id,userId:owner,title:target.title,caption:text,navigate});
      if(!document.getElementById("modal-media-preview")?.classList.contains("active")) {
       previews.forEach(releaseMediaPreviewItem);
       throw Error("The attachment preview could not open. Your selection is kept. Please try again.");
      }
     }
     if(id){await OrbitShareInbox.remove(id);clearShareUrl();}
     close();
     try{await discard?.();}catch(_){showToast('Attachment is ready. Android could not clear the original selection.','info');}
    }catch(e){if(epoch===selectionEpoch){progress.textContent=e.message;showToast(e.message,'error');}}finally{busy=false;void drainAndroidShare();}
   };
   let directory=targets(),limit=36;
   const render=()=>{
    list.replaceChildren();const query=search.value.trim().toLowerCase();
    const rows=directory.filter(t=>`${t.title} ${t.subtitle||''}`.toLowerCase().includes(query));
    for(const t of rows.slice(0,limit)){
     const item=button('',()=>select(t));item.className='orbit-share-row';item.setAttribute('aria-label',t.title);
     item.append(el('span',t.title.trim().slice(0,1).toUpperCase()||'O','orbit-share-avatar'));
     const name=el('span',undefined,'orbit-share-name');name.append(el('strong',t.title));
     if(t.subtitle)name.append(el('small',t.subtitle));item.append(name,el('span','›','orbit-share-arrow'));list.append(item);
    }
    if(rows.length>limit)list.append(button('Show more chats',()=>{limit+=36;render();}));
    if(!rows.length)list.append(el('p','No matching chats.'));
   };
   search.oninput=()=>{limit=36;render();};render();
   if(typeof loadMainChats==='function')Promise.resolve(loadMainChats()).then(()=>{if(epoch===selectionEpoch){directory=targets();render();}}).catch(()=>{});
   box.append(button('Discard selection',async()=>{if(id){await OrbitShareInbox.remove(id);clearShareUrl();}await discard?.();close();}));
 }
 function receiveAndroidShare(){
  if(!window.OrbitDevice)return;
  androidShareRequested=true;
  return drainAndroidShare();
 }
 async function drainAndroidShare(){
  const owner=account();if(!androidShareRequested||androidShareChecking||!owner||busy||active||shareOpened)return;
  androidShareRequested=false;androidShareChecking=true;
  try{
   const batch=await OrbitDevice('pendingShare');check(owner);
   if(!batch||batch.id===androidSharePresented)return;
   if(busy||active||shareOpened){androidShareRequested=true;return;}
   const load=async(checkSelection,progress)=>{
    const files=new Array(batch.files.length);let complete=0;
    for(let offset=0;offset<batch.files.length;offset+=3){
     await Promise.all(batch.files.slice(offset,offset+3).map(async(item,index)=>{
      checkSelection();const url=new URL(item.path,location.origin);
      if(url.origin!==location.origin||!/^\/_orbit-native-share\/[a-z0-9-]+$/i.test(url.pathname))throw Error('Invalid Android share attachment.');
      const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('Share this file again from your Files or Gallery app.');
      files[offset+index]=new File([await response.blob()],item.name,{type:item.type});
      checkSelection();progress.textContent=`Preparing ${++complete} of ${files.length}…`;
     }));
    }
    return files;
   };
   await composeShare({files:batch.files,load},null,owner,()=>OrbitDevice('discardShare',{id:batch.id}));
   if(active){shareOpened=true;androidSharePresented=batch.id;}
  }catch(e){if(account()===owner)showToast(e.message,'error');}
  finally{androidShareChecking=false;if(androidShareRequested&&!busy&&!active&&!shareOpened&&account())queueMicrotask(drainAndroidShare);}
 }
 async function receiveShare(){
  const id=new URL(location.href).searchParams.get('orbitShare');if(!id||!account()||shareOpened||busy)return;
  const owner=account();shareOpened=true;
  try{const payload=await OrbitShareInbox.receive(id,owner);check(owner);await composeShare(payload,id,owner);shareOpened=!!active;}
  catch(e){shareOpened=false;showToast(e.message,'error');}
 }
 function canPickPhotos(){
  if(!account()){showToast('Sign in before choosing photos.','info');return;}
  if(busy){showToast('Wait for the current operation to finish.','info');return;}
  if(document.getElementById('modal-media-preview')?.classList.contains('active')){showToast('Finish or cancel the current attachment preview first.','info');return;}
  return true;
 }
 function openPhotoPicker(){
  if(!canPickPhotos())return;
  const input=document.getElementById('inp-orbit-share-photos');
  if(!input){showToast('The Gallery picker did not load. Close and reopen Orbit to finish its update.','error');return;}
  try{if(typeof input.showPicker==='function')input.showPicker();else input.click();}
  catch(e){try{input.click();}catch(_){showToast('Tap Send photos in Chats to open the native Gallery picker.','error');}}
 }
 async function photosPicked(input){
  if(!input.files?.length||busy)return;
  const owner=account(),box=panel('Reading Gallery selection');if(!box)return;
  const epoch=selectionEpoch;
  const progress=el('p','Reading selected photos…');progress.setAttribute('role','status');box.append(progress);
  busy=true;input.disabled=true;
  try{
   const files=await OrbitMediaSource.capture(input.files,(index,count)=>{progress.textContent='Reading '+index+' of '+count+'…';},()=>account()===owner&&selectionEpoch===epoch);
   check(owner);input.value='';busy=false;await composeShare({files},null,owner);
  }catch(e){if(selectionEpoch===epoch){progress.textContent=e.message;showToast(e.message,'error');}input.value='';}
  finally{busy=false;input.disabled=false;void drainAndroidShare();}
 }
 function openGalleryHelp(){
  const box=panel('Gallery sharing');if(!box)return;
  box.append(el('p','Use Chats → Send photos to pick Gallery photos, choose a chat, and review the album. This works without an Android Share menu entry.'));
  box.append(button('Choose photos now',openPhotoPicker));
  box.append(el('p','For Gallery → Share → Orbit, Chrome must register the installed app with Android. Orbit cannot add itself to that system menu from a web page. Updating the web code alone does not confirm that Android refreshed the installed share target.'));
  box.append(el('p','If Orbit is already installed through Chrome: update Chrome and Google Play services. In Chrome, open chrome://webapks, find Orbit, and use its Update control if available. Finish pending sends before closing or reinstalling Orbit.'));
  const progress=el('p','', 'orbit-data-status');box.append(progress);
  box.append(button('Check Orbit web update',async()=>{try{const registration=await navigator.serviceWorker?.getRegistration();if(!registration)throw Error('Open Orbit online in Chrome, then check again.');await registration.update();progress.textContent='Web update checked. Finish pending sends, close Orbit, then reopen it. Android share registration is updated separately by Chrome.';}catch(e){progress.textContent=e.message;}}));
 }
 window.OrbitChatData={openBackup,receiveShare,receiveAndroidShare,canPickPhotos,openPhotoPicker,photosPicked,openGalleryHelp,close};
 if(window.OrbitDevice)window.addEventListener('orbit-android-share',receiveAndroidShare);
 document.addEventListener('orbit-encryption-locked',()=>{close();shareOpened=false;});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
})();

