// Resolve peers by account ID, never by display name (names are not unique).
(()=>{
 let epoch=0;
 const modal=()=>document.getElementById('modal-user-inspector');
 const nameOf=u=>u.display_name||[u.first_name,u.last_name].filter(Boolean).join(' ')||'Orbit user';
 function paint(u,state){
  inspectedTargetUser=u;const name=nameOf(u),id=u.user_id||u.id;
  document.getElementById('inspector-name').textContent=name;
  document.getElementById('inspector-username').textContent=u.username?'@'+String(u.username).replace(/^@/,''):'Username unavailable';
  document.getElementById('inspector-about').textContent=u.about||'No bio shared yet.';
  document.getElementById('inspector-status-badge').textContent=typeof formatSmartActivity==='function'?formatSmartActivity(u.last_seen,u.is_online):'Orbit member';
  const av=document.getElementById('inspector-av');av.replaceChildren();av.onclick=null;
  if(typeof orbitPaintAvatar==='function'){orbitPaintAvatar(av,name,[u.dp_url]);if(u.dp_url)av.onclick=()=>previewUserDp(av.querySelector('img')?.src||u.dp_url,name)}
  else if(u.dp_url){const img=document.createElement('img');img.alt=name+' profile photo';img.decoding='async';img.src=formatMediaUrl(u.dp_url);img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:inherit';av.append(img);av.onclick=()=>previewUserDp(u.dp_url,name)}else av.textContent=[...name][0]||'O';
  let extra=document.getElementById('inspector-profile-extra');if(!extra){extra=document.createElement('div');extra.id='inspector-profile-extra';document.getElementById('inspector-status-badge').after(extra)}extra.replaceChildren();
  for(const [label,value] of [['Name',name],['Username',u.username?'@'+u.username:'Not shared'],['Connection',id===currentUser?.id?'Your profile':myFriendsSet.has(id)?'Friends':myOutgoingRequestsSet.has(id)?'Request pending':'Orbit member']]){const box=document.createElement('div'),small=document.createElement('small'),text=document.createElement('span');small.textContent=label;text.textContent=value;box.append(small,text);extra.append(box)}
  let status=document.getElementById('inspector-profile-state');if(!status){status=document.createElement('p');status.id='inspector-profile-state';extra.after(status)}status.textContent=state;
  const friend=document.getElementById('btn-inspector-friend');friend.hidden=id===currentUser?.id;friend.setAttribute('aria-label',myFriendsSet.has(id)?'Already friends':'Send friend request');friend.onclick=e=>handleGlobalFriendBtnClick(id,friend,e);
 }
 window.openUserProfileInspector=async id=>{
  if(!id||!currentUser?.id)return;const owner=currentUser.id,token=++epoch;
  const user=id===owner?{...userProfile,user_id:id}:globalUsersMap.get(id)||{user_id:id,display_name:id===activeChatPeerId?document.getElementById('chat-target-name').textContent:'Orbit user'};
  paint(user,navigator.onLine?'Refreshing profile…':'Saved profile · offline');modal().classList.add('active');
  if(!navigator.onLine)return;
  try{const {data,error}=await (await ensureSupabase()).from('user_profiles').select('user_id,first_name,last_name,username,about,dp_url').eq('user_id',id).maybeSingle();
   if(token!==epoch||currentUser?.id!==owner||!modal().classList.contains('active'))return;if(error)throw error;
   if(data){const merged={...user,...data,display_name:[data.first_name,data.last_name].filter(Boolean).join(' ')||nameOf(user)};globalUsersMap.set(id,merged);paint(merged,'Public profile · up to date')}else paint(user,'This profile is no longer available.');
  }catch(_){if(token===epoch&&currentUser?.id===owner&&modal().classList.contains('active'))paint(user,'Could not refresh · showing saved profile');}
 };
 window.closeUserProfileInspector=()=>{epoch++;modal()?.classList.remove('active');inspectedTargetUser=null};
 window.handleHeaderAvatarClick=()=>{
  if(isSelfChat){openProfileScreen();return;}
  const peer=activeChatPeerId||(typeof orbitDirectPeer==='function'?orbitDirectPeer(currentRoom):null)||resolveDirectPeerId(currentRoom);
  if(peer)openUserProfileInspector(peer);else showToast('Open a member’s profile from the group members list.','info');
 };
 const header=document.querySelector('.chat-target-info');if(header){header.setAttribute('role','button');header.tabIndex=0;header.setAttribute('aria-label','View chat profile');header.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();handleHeaderAvatarClick()}})}
 document.addEventListener('orbit-encryption-locked',()=>window.closeUserProfileInspector());
})();
