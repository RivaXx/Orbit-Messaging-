// System actions are consumed only after device unlock and authenticated membership validation.
(() => {
 let busy=false,queued=false;
 async function consume(){
  if(busy||!window.OrbitDevice||!currentUser?.id)return;
  busy=true;
  try{
   const owner=currentUser.id,action=await OrbitDevice('takeNotificationAction',{account:owner});
   if(!action||action.account!==owner||currentUser?.id!==owner)return;
   if(action.action==='activity'){await window.OrbitActivity?.open();return;}
   const client=await ensureSupabase();
   const {data,error}=await client.rpc('orbit_encryption_members',{chat_room:action.room});
   if(error||!Array.isArray(data)||!data.includes(owner)||currentUser?.id!==owner)throw Error('This conversation is unavailable for this account.');
   if(action.action==='mute'){
    const muted=window.OrbitChatSelect?.getMutedRooms()||[];
    localStorage.setItem(`orbit_muted_rooms_${owner}`,JSON.stringify([...new Set([...muted,action.room])]));
    if(typeof enableOrbitBackgroundPush==='function')void enableOrbitBackgroundPush();
    showToast('Conversation muted.','success');
   }else if(action.action==='read'){
    const result=await client.rpc('orbit_mark_room_read',{chat_room:action.room,read_before:new Date(action.at).toISOString()});
    if(result.error)throw result.error;
    if(currentUser?.id!==owner)return;
    orbitClearConversationUnread(action.room);updateTabUnreadBadges();
   }else{
    const row=allRoomsMap.get(action.room),peer=row?.is_direct?row.participants?.find(id=>id!==owner):typeof resolveDirectPeerId==='function'?resolveDirectPeerId(action.room,owner):null;
    await openChatRoom(action.room,row?.name||'Conversation',row?.avatar_url||null,action.room===`self_${owner}`,peer);
    if(action.action==='reply'&&currentUser?.id===owner&&currentRoom===action.room)document.getElementById('msg-input')?.focus();
   }
   if(currentUser?.id===owner)await OrbitDevice('clearNotification',{tag:`orbit-room-${action.room}`});
  }catch(error){showToast(error.message||'Could not complete the notification action. Open the conversation to try again.','error');}
  finally{busy=false;}
 }
 function schedule(){if(queued)return;queued=true;let attempts=0;const retry=()=>{if(currentUser?.id){queued=false;void consume();}else if(++attempts<60)setTimeout(retry,1000);else queued=false;};setTimeout(retry,250);}
 window.addEventListener('orbit-android-resume',schedule);window.addEventListener('orbit-notification-action',schedule);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule);else schedule();
})();
