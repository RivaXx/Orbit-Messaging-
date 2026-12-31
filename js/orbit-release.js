(() => {
 let busy=false,lastCheck=0,release=null;
 const downloads='https://github.com/RivaXx/Orbit-Messaging-/releases';
 function panel(){
  let dialog=document.getElementById('orbit-update-dialog');if(dialog)return dialog;
  dialog=document.createElement('dialog');dialog.id='orbit-update-dialog';dialog.className='orbit-update-dialog';dialog.setAttribute('aria-labelledby','orbit-update-title');
  dialog.innerHTML='<header><span class="release-icon">↥</span><button type="button" aria-label="Close update">×</button></header><small>APP UPDATE</small><h2 id="orbit-update-title">Orbit updates</h2><p role="status" aria-live="polite"></p><ul></ul><div class="release-actions"><button type="button" data-install>Check again</button><a target="_blank" rel="noopener noreferrer">Release downloads ↗</a></div>';
  dialog.querySelector('header button').onclick=()=>dialog.close();dialog.querySelector('a').href=downloads;
  dialog.querySelector('[data-install]').onclick=()=>release?install(dialog):check(true);
  document.body.append(dialog);return dialog;
 }
 async function install(dialog){
  if(busy||!release)return;busy=true;const button=dialog.querySelector('[data-install]');button.disabled=true;
  try{await OrbitDevice('downloadUpdate',release);dialog.close();}catch(error){dialog.querySelector('[role=status]').textContent=error.message||'The download could not start. Try again.';}finally{busy=false;button.disabled=false;}
 }
 async function fetchRelease(){
  if(window.OrbitDevice){try{return await OrbitDevice('checkUpdate');}catch(error){if(!/Unknown|Unsupported|not supported|not implemented/i.test(error.message))throw error;}}
  for(const url of ['https://orbit-messaging.vercel.app/orbit-update.json','https://raw.githubusercontent.com/RivaXx/Orbit-Messaging-/main/orbit-update.json']){
   try{const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(response.ok)return await response.json();}catch(_){}
  }
  throw Error('Update services did not respond. Try Wi-Fi or mobile data, or use Release downloads below.');
 }
 async function check(manual=true){
  if(!window.OrbitDevice||busy)return;
  if(!manual&&Date.now()-lastCheck<6*60*60*1000)return;
  busy=true;lastCheck=Date.now();release=null;const dialog=manual?panel():null;
  if(dialog){dialog.querySelector('[role=status]').textContent='Checking for updates…';dialog.querySelector('[data-install]').disabled=true;if(!dialog.open)dialog.showModal();}
  try{
   const pending = await OrbitDevice('pendingUpdate').catch(() => null);
   if (pending?.versionCode) {
    const view = dialog || panel();
    if (!view.open) view.showModal();
    view.querySelector('h2').textContent = 'Orbit ' + pending.versionName + ' is ready';
    view.querySelector('[role=status]').textContent = 'Downloaded and saved on this phone. Install when you’re ready.';
    view.querySelector('ul').replaceChildren();
    view.querySelector('[data-install]').textContent = 'Install saved update';
    release = pending;
    return;
   }
   const [data,installed]=await Promise.all([fetchRelease(),OrbitDevice('versionCode')]);
   if(!Number.isInteger(data.versionCode)||!/^\d+\.\d+\.\d+$/.test(data.versionName)||!/^[a-f\d]{64}$/i.test(data.sha256||'')||data.downloadUrl!==downloads+'/download/v'+data.versionName+'/Orbit-Messenger-v'+data.versionName+'.apk')throw Error('The release information could not be verified.');
   const newer=data.versionCode>installed;if(!manual&&!newer)return;
   const view=dialog||panel();if(!view.open)view.showModal();
   view.querySelector('h2').textContent=newer?'Orbit '+data.versionName+' is ready':'You’re up to date';
   const size = bytes => Number.isSafeInteger(bytes) && bytes > 0 ? ' · ' + (bytes / 1e6).toFixed(2) + ' MB' : '';
   const patch = data.delta?.baseCode === installed && size(data.delta.bytes);
   view.querySelector('[role=status]').textContent = (newer && patch ? 'OTA patch' + patch + ' / fallback ' : '') + 'Full APK' + size(data.bytes);
   const list=view.querySelector('ul');list.replaceChildren();if(newer)for(const text of (data.changes||[]).slice(0,8)){const li=document.createElement('li');li.textContent=String(text);list.append(li);}
   release=newer?data:null;view.querySelector('[data-install]').textContent=newer?'Download update':'Check again';
  }catch(error){if(dialog){dialog.querySelector('[role=status]').textContent=/signal|abort|timeout/i.test(error.message)?'The update connection timed out. Try another connection or use Release downloads.':error.message;dialog.querySelector('[data-install]').textContent='Try again';}}
  finally{busy=false;if(dialog)dialog.querySelector('[data-install]').disabled=false;const view=document.getElementById('orbit-update-dialog');if(view)view.querySelector('[data-install]').disabled=false;}
 }
 window.OrbitRelease={check};
 // Android schedules checks even when the WebView is closed. Open the review
 // dialog only for a deliberate notification tap or manual check.
 async function review(){
  if(!window.OrbitDevice)return;
  try{if(await OrbitDevice('takeUpdateReview')===true)await check(true);}
  catch{ /* Older Android builds have their own update checks. */ }
 }
 window.addEventListener('orbit-review-update',review);
 window.addEventListener('orbit-android-resume',review);
 document.addEventListener('DOMContentLoaded',review);
})();
