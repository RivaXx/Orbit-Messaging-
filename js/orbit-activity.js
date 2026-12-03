/* Durable, account-scoped activity; native closed-app push still requires a transport. */
window.OrbitActivity = (() => {
 let session,dialog,filter='all',person=null,rows=[],busy=false,searchEpoch=0;
 const esc=value=>escapeHtml(String(value??''));
 const valid=s=>session===s&&currentUser?.id===s?.owner;
 async function rpc(name,args={}){
  const s=session,client=await ensureSupabase();if(!valid(s))throw Error('Account changed.');
  const result=await client.rpc(name,args);if(!valid(s))throw Error('Account changed.');if(result.error)throw result.error;return result.data;
 }
 function errorText(error){return ['PGRST202','42883','42P01'].includes(error.code)?'The activity server is being updated. Please retry shortly.':error.message||'Could not connect. Please retry.';}
 function stop(){const old=session;session=null;clearTimeout(old?.timer);if(old?.channel)void old.client.removeChannel(old.channel);dialog?.close();dialog=null;document.querySelectorAll('.orbit-alert-compose').forEach(d=>d.close());rows=[];busy=false;searchEpoch++;document.querySelectorAll('[data-activity-badge]').forEach(b=>b.hidden=true);}
 function start(owner){
  if(session?.owner===owner)return;stop();if(!owner)return;
  const s=session={owner,timer:null,channel:null,client:null,latest:'0',seen:new Set(),syncing:null};
  void connect(s);if(new URL(location.href).searchParams.has('activity')){const url=new URL(location.href);url.searchParams.delete('activity');history.replaceState(null,'',url);void open();}
 }
 async function connect(s){
  try{const client=s.client=await ensureSupabase();if(!valid(s))return;
   if(client.channel)s.channel=client.channel('orbit-activity-'+s.owner).on('postgres_changes',{event:'INSERT',schema:'public',table:'orbit_activity',filter:'user_id=eq.'+s.owner},()=>void refresh(true)).subscribe(status=>{if(status==='SUBSCRIBED')void refresh(false);});
   await refresh(false);
  }catch(error){if(valid(s)){if(dialog?.open)status(errorText(error));clearTimeout(s.timer);s.timer=setTimeout(()=>void connect(s),15000);}}
 }
 function status(text){const root=dialog?.querySelector('[data-activity-status]');if(root)root.textContent=text;}
 function badges(count){document.querySelectorAll('[data-activity-badge]').forEach(b=>{b.hidden=!count;b.textContent=count>99?'99+':String(count);});}
 async function refresh(alerting=false){
  const s=session;if(!valid(s))return;if(s.syncing)return s.syncing;
  s.syncing=(async()=>{try{
   const result=await rpc('orbit_activity_feed');if(!valid(s))return;badges(result.unread||0);
   const recent=result.events||[];
   const fresh=recent.filter(row=>!s.seen.has(row.id)&&BigInt(row.id)>BigInt(s.latest));
   recent.forEach(row=>s.seen.add(row.id));while(s.seen.size>500)s.seen.delete(s.seen.values().next().value);
   if(recent.length)s.latest=recent[0].id;
   if(alerting){for(const row of fresh.slice(0,3).reverse())if(!['message','friend_sent','alert_sent'].includes(row.kind))void systemAlert(row);}
   if(dialog?.open)await load(false);
   if(fresh.some(row=>row.kind.startsWith('friend')||row.kind==='unfriend')){void loadFriendRequestsCount();if(!document.getElementById('tab-friends')?.classList.contains('hide'))void loadFriends();}
  }catch(error){if(valid(s)&&dialog?.open)status(errorText(error));}
  finally{if(valid(s)){s.syncing=null;clearTimeout(s.timer);s.timer=setTimeout(()=>{if(!document.hidden||window.OrbitAndroidBackground)void refresh(true);else{s.timer=setTimeout(()=>void refresh(true),30000);}},30000);}}})();return s.syncing;
 }
 async function systemAlert(row){
  const s=session;if(!valid(s)||!notificationPreference('orbit_device_notifications',true))return;
  const foreground=!document.hidden&&!window.OrbitAndroidBackground&&document.hasFocus();
  if(dialog?.open&&foreground)return;
  const preview=notificationPreference('orbit_notification_previews',true);
  const title=preview?row.actor_name:'Orbit';const body=preview?row.body:'New Orbit activity';
  if(foreground){showToast(row.actor_name+' · '+row.body,'info');playNotificationChime();return;}
  try{
   if(window.OrbitDevice)await OrbitDevice('showNotification',{kind:'activity',tag:'orbit-activity-'+row.id,account:s.owner,title,body,preview,avatar:row.dp_url?formatMediaUrl(row.dp_url):'',silent:!notificationPreference('orbit_notification_sound',true)});
   else if(typeof Notification!=='undefined'&&Notification.permission==='granted'){
    const registration=await navigator.serviceWorker.ready;if(!valid(s))return;
    await registration.showNotification(title,{body,icon:new URL('./assets/brand/orbit.png',location.href).href,badge:new URL('./assets/brand/badge.png',location.href).href,tag:'orbit-activity-'+row.id,data:{activity:true,url:location.origin+'/?activity=1'},silent:!notificationPreference('orbit_notification_sound',true)});
   }
  }catch(_){} // The durable row remains available even if system permission is denied.
 }
 function makeDialog(title,content,classes=''){
  const root=document.createElement('dialog');root.className='orbit-activity-dialog '+classes;
  root.innerHTML='<header><button type="button" data-close aria-label="Back"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button><div><small>ORBIT</small><h2>'+title+'</h2></div></header>'+content;
  root.querySelector('[data-close]').onclick=()=>root.close();root.addEventListener('close',()=>root.remove());document.body.append(root);root.showModal();return root;
 }
 async function open(){
  if(!currentUser?.id){showToast('Sign in to see your activity.','info');return;}
  start(currentUser.id);if(dialog?.open){dialog.focus();return;}
  filter='all';person=null;rows=[];
  dialog=makeDialog('Notifications','<div class="activity-tools"><button type="button" data-compose><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Send alert</button><button type="button" data-read>Mark all read</button></div><div class="activity-filters" role="group" aria-label="Activity filters">'+Object.entries({all:'All',unread:'Unread',messages:'Messages',reactions:'Reactions',friends:'Friends',alerts:'Alerts'}).map(([id,label])=>'<button type="button" data-filter="'+id+'" aria-pressed="'+(id==='all')+'">'+label+'</button>').join('')+'</div><label class="activity-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" data-search placeholder="Filter by a person" aria-label="Filter activity by a person"></label><div data-people></div><div data-person></div><p data-activity-status role="status"></p><main data-events></main><button type="button" data-more hidden>Load earlier activity</button><footer class="activity-delivery-status">'+(window.OrbitDevice?'Background alerts use Firebase in the latest APK. Allow notifications and connect them in Settings. Locked alerts hide private text.':'System alerts follow this device’s notification permissions and background connection.')+'</footer>');
  const root=dialog, openedSession=session; let seenThrough=null;
  root._recordSeen=items=>{if(filter==='all'&&!person&&items.length)seenThrough=items[0].id;};
  root.querySelector('[data-compose]').onclick=compose;
  root.querySelector('[data-read]').onclick=async()=>{try{const data=await rpc('orbit_activity_feed');const top=data.events?.[0]?.id;if(top)await rpc('orbit_activity_read',{through_id:top});await refresh(false);await load(false);}catch(error){status(errorText(error));}};
  root.querySelector('[data-search]').oninput=event=>searchPeople(root,event.target.value,user=>{person=user;root.querySelector('[data-search]').value='';root.querySelector('[data-people]').replaceChildren();root.querySelector('[data-person]').innerHTML='<button type="button" data-clear-person>'+esc(user.display_name)+' ×</button>';void load(false);});
  root.querySelector('[data-more]').onclick=()=>void load(true);
  root.onclick=event=>{
   const category=event.target.closest('[data-filter]')?.dataset.filter;
   if(category){filter=category;root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));void load(false);}
   if(event.target.closest('[data-clear-person]')){person=null;root.querySelector('[data-person]').replaceChildren();void load(false);}
   const action=event.target.closest('[data-event-action]');if(action)void activate(action.dataset.eventId,action.dataset.eventAction);
  };
  root.addEventListener('close',()=>{if(dialog===root)dialog=null;if(seenThrough&&valid(openedSession))void rpc('orbit_activity_read',{through_id:seenThrough}).then(()=>{if(valid(openedSession))void refresh(false);}).catch(()=>{});});await load(false);
 }
 async function load(append){
  const root=dialog,s=session;if(!root?.open||!valid(s))return;
  const category=filter,actor=person?.user_id||null;
  status('Loading activity…');
  try{
   const result=await rpc('orbit_activity_feed',{before_id:append?rows.at(-1)?.id||null:null,category,person:actor});
   if(!valid(s)||dialog!==root||category!==filter||actor!==(person?.user_id||null))return;
   const items=result.events||[];if(!append)root._recordSeen?.(items);rows=append?[...rows,...items.filter(item=>!rows.some(old=>old.id===item.id))]:items;
   badges(result.unread||0);render();root.querySelector('[data-more]').hidden=items.length<50;status(rows.length?'':'You’re all caught up. New activity will appear here.');
  }catch(error){if(valid(s)&&dialog===root)status(errorText(error));}
 }
 function render(){
  if(!dialog)return;
  dialog.querySelector('[data-events]').innerHTML=rows.map(row=>{
   const incoming=row.kind==='friend_request'&&!row.target.resolved;
   const photo=row.dp_url?formatMediaUrl(row.dp_url):'';
   const name=row.kind==='friend_sent'||row.kind==='alert_sent'?('To '+(row.person_name||'Orbit user')):row.actor_name;
   return '<article class="activity-event '+(!row.read_at?'is-unread':'')+'"><div class="activity-avatar">'+(photo?'<img loading="lazy" decoding="async" src="'+esc(photo)+'" alt="">':esc((name||'O').slice(0,1)))+'</div><div class="activity-event-copy"><button type="button" class="activity-open" data-event-action="open" data-event-id="'+esc(row.id)+'"><strong>'+esc(name)+'</strong><span>'+esc(row.body)+'</span><time datetime="'+esc(row.created_at)+'">'+esc(new Date(row.created_at).toLocaleString())+'</time></button>'+(incoming?'<div class="activity-request-actions"><button type="button" data-event-action="accept" data-event-id="'+esc(row.id)+'">Accept</button><button type="button" data-event-action="decline" data-event-id="'+esc(row.id)+'">Decline</button></div>':'')+'</div><button type="button" class="activity-read-dot" data-event-action="read" data-event-id="'+esc(row.id)+'" aria-label="Mark activity as read"'+(row.read_at?' hidden':'')+'></button></article>';
  }).join('');
 }
 async function activate(id,action){
  if(busy)return;const row=rows.find(event=>event.id===id),s=session;if(!row||!valid(s))return;busy=true;
  try{
   if(action==='accept'||action==='decline'){
    await rpc('orbit_friend_action',{action,request_id:row.target.request});await rpc('orbit_activity_read_one',{event_id:id});
    if(valid(s)){void loadFriends();void loadFriendRequestsCount();await load(false);}return;
   }
   await rpc('orbit_activity_read_one',{event_id:id});if(!valid(s))return;
   if(action==='read'){await load(false);return;}
   if(row.target.room){
    const result=await rpc('orbit_encryption_members',{chat_room:row.target.room});if(!result?.includes(s.owner))throw Error('This conversation is no longer available.');
    if(!valid(s))return;dialog?.close();await openChatRoom(row.target.room,row.actor_name,row.dp_url||null,false);
    if(valid(s)&&row.target.message)scrollToMessage(row.target.message);
   }else if(row.kind==='friend_request'&&!row.target.resolved){status('Use Accept or Decline on this request.');}
   else await load(false);
  }catch(error){if(valid(s))status(errorText(error));}finally{busy=false;}
 }
 function searchPeople(root,query,selected){
  const epoch=++searchEpoch,s=session;clearTimeout(root._searchTimer);const list=root.querySelector('[data-people]');list.replaceChildren();
  query=query.trim().replace(/^@/,'');if(query.length<2)return;
  root._searchTimer=setTimeout(async()=>{try{
   const people=await rpc('orbit_activity_people',{query});if(!valid(s)||!root.open||epoch!==searchEpoch)return;
   list.innerHTML=people.length?'':'<p>No matching people.</p>';
   for(const user of people){const button=document.createElement('button');button.type='button';button.className='activity-person';button.textContent=user.display_name+(user.username?' · @'+user.username:'');button.onclick=()=>selected(user);list.append(button);}
  }catch(error){if(valid(s)&&root.open&&epoch===searchEpoch)list.textContent=errorText(error);}},220);
 }
 function compose(){
  const s=session;if(!valid(s))return;
  const root=makeDialog('Send a personal alert','<form><label>Search username<input type="search" data-search required placeholder="Name or @username" autocomplete="off"></label><div data-people></div><p data-recipient></p><label>Your alert<textarea maxlength="240" required rows="4" placeholder="Write a short alert…"></textarea></label><p class="activity-help">Personal alerts appear in the recipient’s notification inbox. They are separate from encrypted chat messages. You can send up to 10 per hour.</p><button type="submit" disabled>Send alert</button><p role="status" data-status></p></form>','orbit-alert-compose');
  let recipient=null,mutation=crypto.randomUUID();
  root.querySelector('[data-search]').oninput=event=>{recipient=null;root.querySelector('button[type=submit]').disabled=true;searchPeople(root,event.target.value,user=>{recipient=user;root.querySelector('[data-recipient]').textContent='To '+user.display_name;root.querySelector('[data-people]').replaceChildren();root.querySelector('button[type=submit]').disabled=false;root.querySelector('[data-search]').removeAttribute('required');});};
  root.querySelector('textarea').oninput=()=>{mutation=crypto.randomUUID();};
  root.querySelector('form').onsubmit=async event=>{
   event.preventDefault();if(!recipient||!valid(s))return;const button=root.querySelector('button[type=submit]');button.disabled=true;
   root.querySelectorAll('input,textarea').forEach(input=>input.disabled=true);
   try{await rpc('orbit_send_alert',{person:recipient.user_id,content:root.querySelector('textarea').value,mutation});if(valid(s)&&root.open){root.close();showToast('Alert sent.','success');await refresh(false);}}
   catch(error){if(valid(s)&&root.open)root.querySelector('[data-status]').textContent=errorText(error);}
   finally{if(root.open){button.disabled=false;root.querySelectorAll('input,textarea').forEach(input=>input.disabled=false);}}
  };
 }
 async function unfriend(id,name){
  if(!currentUser?.id||!confirm('Remove '+name+' from your friends? Both of you will receive an activity notification.'))return;
  start(currentUser.id);const s=session;
  try{await rpc('orbit_friend_action',{action:'unfriend',person:id});if(!valid(s))return;
   myFriendsSet.delete(id);myOutgoingRequestsSet.delete(id);localStorage.removeItem('orbit_friends_cache_'+s.owner);await loadFriends();void refresh(false);showToast('Friend removed.','success');
  }catch(error){if(valid(s))showToast(errorText(error),'error');}
 }
 window.addEventListener('online',()=>{if(session&&!session.channel)void connect(session);else void refresh(false);});window.addEventListener('focus',()=>void refresh(false));
 window.addEventListener('orbit-android-resume',()=>void refresh(false));
 document.addEventListener('DOMContentLoaded',()=>{if(currentUser?.id)start(currentUser.id);});
 return {start,stop,open,refresh,unfriend,isOpen:()=>!!dialog?.open};
})();
