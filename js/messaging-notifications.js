// Browser push enrollment and notification visibility.
let orbitPushStatus = '';
let orbitStorageWarningAt=0;
window.addEventListener('orbit-storage-full',()=>{
    if(Date.now()-orbitStorageWarningAt<10000)return;orbitStorageWarningAt=Date.now();
    if(typeof showToast==='function')showToast('Browser storage is full. Orbit couldn’t save this change on this device.','error');
});
async function orbitAcknowledgeDelivery(messages){
    const owner=currentUser?.id;
    const ids=messages.filter(m=>m.id&&m.sender_id!==owner&&!m.broadcast_pending&&!(m.delivered_to||[]).includes(owner)).map(m=>m.id).slice(0,100);
    if(!owner||!ids.length||!navigator.onLine)return;
    try{const client=await ensureSupabase();if(currentUser?.id!==owner)return;await orbitAwaitPushQuery(client.rpc('orbit_mark_messages_delivered',{message_keys:ids}));}catch(_){}
}
let orbitReceiptSyncBusy=false,orbitLastDeliverySweep=0;
async function orbitRefreshReceipts(){
    if(orbitReceiptSyncBusy||document.hidden||!navigator.onLine||!currentUser?.id)return;
    const owner=currentUser.id,room=currentRoom;orbitReceiptSyncBusy=true;
    try{
        const client=await ensureSupabase();
        if(Date.now()-orbitLastDeliverySweep>60000){
            const incoming=await orbitAwaitPushQuery(client.from('messages').select('id,sender_id,delivered_to').neq('sender_id',owner).order('created_at',{ascending:false}).limit(100));
            if(currentUser?.id!==owner)return;
            if(!incoming.error){orbitLastDeliverySweep=Date.now();await orbitAcknowledgeDelivery(incoming.data||[]);}
        }
        if(room&&isOrbitChatVisible(room)){
            const aliases=resolveRoomAliases(room,activeChatPeerId);
            const result=await orbitAwaitPushQuery(client.from('messages').select('id,room,sender_id,read_by,delivered_to').in('room',aliases).eq('sender_id',owner).order('created_at',{ascending:false}).limit(100));
            if(currentUser?.id!==owner||currentRoom!==room||result.error)return;
            for(const receipt of result.data||[]){const old=(messageCache.get(room)||[]).find(m=>m.id===receipt.id);if(old)handleRealtimeUpdate({new:{...old,...receipt}},room,aliases);}
            markRoomAsRead(room);
        }
    }catch(_){}finally{orbitReceiptSyncBusy=false;}
}
setInterval(orbitRefreshReceipts,10000);
window.addEventListener('online',orbitRefreshReceipts);
window.addEventListener('focus',orbitRefreshReceipts);
let orbitPushConnectPromise=null,orbitPushConnectOwner=null,orbitPushEpoch=0;
let orbitAndroidPushRetry=0,orbitAndroidPushFailures=0;
function isOrbitChatVisible(roomId) {
    if (!currentUser || !currentRoom || document.hidden || window.OrbitAndroidBackground || !document.hasFocus() ||
        !document.getElementById('screen-chat')?.classList.contains('active')) return false;
    return resolveRoomAliases(currentRoom, activeChatPeerId).includes(roomId);
}
async function orbitAwaitPushQuery(query){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{return await (typeof query.abortSignal==='function'?query.abortSignal(controller.signal):query);}
    finally{clearTimeout(timer);}
}
async function orbitPushApi(path, body, method = 'POST') {
    const client = await ensureSupabase();
    if (!currentUser?.id) throw new Error('Sign in before enabling notifications.');
    let result;
    if (method === 'DELETE') result = await orbitAwaitPushQuery(client.from('orbit_push_subscriptions').delete().eq('user_id',currentUser.id).eq('endpoint',body.endpoint));
    else result = await orbitAwaitPushQuery(client.from('orbit_push_subscriptions').upsert({user_id:currentUser.id,endpoint:body.subscription.endpoint,subscription:body.subscription,previews:body.previews,muted_rooms:body.mutedRooms,updated_at:new Date().toISOString()}, {onConflict:'endpoint'}));
    if (result.error) {
        console.warn('[Orbit] Push subscription save failed:',result.error.code || 'network',result.error.message);
        throw new Error(`Background notifications could not connect (${result.error.code || 'network'}). Please try again.`);
    }
    return result;
}
function enableOrbitBackgroundPush(prompt=false){
    const owner=currentUser?.id;
    if(orbitPushConnectPromise&&orbitPushConnectOwner===owner)return orbitPushConnectPromise;
    orbitPushConnectOwner=owner;
    const pending=orbitConnectBackgroundPush(prompt).finally(()=>{if(orbitPushConnectPromise===pending){orbitPushConnectPromise=null;orbitPushConnectOwner=null;}});
    orbitPushConnectPromise=pending;return pending;
}
async function orbitConnectBackgroundPush(prompt = false) {
    if(window.OrbitDevice)return orbitConnectAndroidPush();
    if (!currentUser || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return false;
    const owner = currentUser.id,epoch=orbitPushEpoch;
    try {
        const client = await ensureSupabase();
        const {data:config, error} = await orbitAwaitPushQuery(client.rpc('orbit_push_public_config'));
        if (error || !config?.publicKey) throw new Error('Background notifications are awaiting server setup.');
        const registration = await Promise.race([navigator.serviceWorker.ready,new Promise(resolve=>setTimeout(()=>resolve(null),6000))]);
        if(registration)syncOrbitAlertPreferences(registration);
        if (!registration) throw new Error('Reload Orbit and try enabling background notifications again.');
        let subscription = await registration.pushManager.getSubscription();
        if (currentUser?.id !== owner||epoch!==orbitPushEpoch) return false;
        // Permission is already granted: repair a missing subscription on login too.
        if (!subscription) {
            const raw = atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/'));
            subscription = await registration.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:Uint8Array.from(raw, c => c.charCodeAt(0))});
        }
        if (currentUser?.id !== owner) return false;
        const mutedRooms = [...new Set((window.OrbitChatSelect?.getMutedRooms() || []).flatMap(room => [room,...resolveRoomAliases(room)]))];
        await orbitPushApi('subscription', {subscription:subscription.toJSON(), previews:notificationPreference('orbit_notification_previews',true), mutedRooms});
        orbitPushStatus = 'Background notifications connected on this device. Calls and reminders can alert while Orbit is closed; delivery depends on connectivity and device notification settings.';
        return true;
    } catch (error) { orbitPushStatus = error.message; return false; }
    finally { updateNotificationSettingsUI(); }
}
async function disableOrbitBackgroundPush() {
    orbitPushEpoch++;clearTimeout(orbitAndroidPushRetry);orbitAndroidPushFailures=0;
    if(window.OrbitDevice){
        // Disable locally first: old-account pushes are rejected even offline.
        let previous;try{previous=await OrbitDevice('pushDisable');}catch(error){
            if(!/Unknown|Unsupported|not supported|not implemented/i.test(error.message))return false;
            await OrbitDevice('clearNotifications').catch(()=>{});return true;
        }
        if(previous?.installation&&previous.account===currentUser?.id&&navigator.onLine){
            try{const client=await ensureSupabase();await orbitAwaitPushQuery(client.rpc('orbit_unregister_android_push',{p_installation:previous.installation,p_proof:previous.proof,p_revision:previous.revision}));}catch(_){}
        }
        orbitPushStatus='';return true;
    }
    try {
        if(orbitPushConnectPromise)await orbitPushConnectPromise;
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager?.getSubscription();
        if (subscription) {
            if (!await subscription.unsubscribe()) throw new Error('Could not disconnect this device.');
            try { await orbitPushApi('subscription', {endpoint:subscription.endpoint}, 'DELETE'); } catch (_) { /* Expired endpoints are pruned by the push sender. */ }
        }
        orbitPushStatus = '';
    } catch (_) { orbitPushStatus = 'Could not disconnect background alerts. Reconnect and try again.'; return false; }
    return true;
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isOrbitChatVisible(currentRoom)) markRoomAsRead(currentRoom);
    else if (document.hidden && typeof stopTypingBroadcast === 'function') stopTypingBroadcast();
});
window.addEventListener('focus', () => { if (isOrbitChatVisible(currentRoom)) markRoomAsRead(currentRoom); });

function orbitAlertPreferences(){return {previews:notificationPreference('orbit_notification_previews',true),callSilent:localStorage.getItem('orbit_call_ringtone')==='silent',messageSilent:!notificationPreference('orbit_notification_sound',true)};}
async function syncOrbitAlertPreferences(registration){
    if(window.OrbitDevice){if(currentUser&&notificationPreference('orbit_device_notifications',true))void enableOrbitBackgroundPush();return;}
    try{registration=registration||await navigator.serviceWorker?.getRegistration();registration?.active?.postMessage({type:'ORBIT_ALERT_PREFERENCES',preferences:orbitAlertPreferences()});}catch(_){}
}
window.addEventListener('online',()=>{if(currentUser&&notificationPreference('orbit_device_notifications',true))enableOrbitBackgroundPush();});
let orbitAndroidPreviewOwner=null;
document.addEventListener('orbit-encryption-unlocked',()=>{
    const owner=currentUser?.id;
    if(window.OrbitDevice&&owner&&notificationPreference('orbit_device_notifications',true))void Promise.resolve(orbitPushConnectPromise).then(()=>{
        if(currentUser?.id===owner&&orbitAndroidPreviewOwner!==owner)return enableOrbitBackgroundPush();
    });
});

async function orbitConnectAndroidPush(){
    if(!currentUser?.id||!notificationPreference('orbit_device_notifications',true))return false;
    const owner=currentUser.id,epoch=orbitPushEpoch;let allowed=false;
    try{
        if(!await OrbitDevice('notificationStatus'))throw Error('Allow Android notifications to connect background alerts.');
        allowed=true;
        const registration=await OrbitDevice('pushRegistration',{account:owner});
        if(currentUser?.id!==owner||epoch!==orbitPushEpoch)return false;
        const muted=[...new Set((window.OrbitChatSelect?.getMutedRooms()||[]).flatMap(room=>[room,...resolveRoomAliases(room)]))];
        const silent=!notificationPreference('orbit_notification_sound',true);
        const client=await ensureSupabase();
        if(currentUser?.id!==owner||epoch!==orbitPushEpoch)return false;
        const result=await orbitAwaitPushQuery(client.rpc('orbit_register_android_push',{
            p_installation:registration.installation,p_proof:registration.proof,p_binding:registration.binding,
            p_token:registration.token,p_revision:registration.revision,p_silent:silent,p_muted:muted
        }));
        if(result.error||result.data!==true)throw Error('Background notifications could not register. Check your connection and retry.');
        if(currentUser?.id!==owner||epoch!==orbitPushEpoch)return false;
        const wanted=notificationPreference('orbit_notification_previews',true);
        const signature=wanted?(window.OrbitCrypto?.isUnlocked()?await OrbitCrypto.certifyNotificationKey({user_id:owner,installation_id:registration.installation,binding:registration.binding,public_key:registration.previewPublicKey}):registration.previewSignature||null):null;
        const previews=wanted&&!!signature;
        const configured=await orbitAwaitPushQuery(client.rpc('orbit_configure_android_preview',{
            p_installation:registration.installation,p_proof:registration.proof,p_binding:registration.binding,p_revision:registration.revision,
            p_public_key:registration.previewPublicKey,p_previews:previews,p_signature:signature
        }));
        if(configured.error||configured.data!==true)throw Error('Notification previews could not register. Retry connecting notifications.');
        if(currentUser?.id!==owner||epoch!==orbitPushEpoch)return false;
        await OrbitDevice('pushActivate',{...registration,silent,muted,previews,signature,callSilent:localStorage.getItem('orbit_call_ringtone')==='silent'});
        orbitAndroidPreviewOwner=previews?owner:null;
        clearTimeout(orbitAndroidPushRetry);orbitAndroidPushFailures=0;
        orbitPushStatus='Background notifications connected with Firebase. '+(previews?'Device-encrypted message previews enabled.':'Private message previews hidden.')+' Delivery depends on your connection and Android settings.';
        return true;
    }catch(error){
        if(allowed&&currentUser?.id===owner&&epoch===orbitPushEpoch&&navigator.onLine&&orbitAndroidPushFailures<4){clearTimeout(orbitAndroidPushRetry);const delay=[5000,15000,45000,120000][orbitAndroidPushFailures++];orbitAndroidPushRetry=setTimeout(()=>{if(currentUser?.id===owner&&epoch===orbitPushEpoch&&!document.hidden&&notificationPreference('orbit_device_notifications',true))void enableOrbitBackgroundPush();},delay);}
        if(currentUser?.id===owner&&epoch===orbitPushEpoch)orbitPushStatus=/Unknown|Unsupported|not supported|not implemented/i.test(error.message)?'Install the latest APK to enable Firebase background notifications.':error.message;
        return false;
    }finally{updateNotificationSettingsUI();}
}
if(window.OrbitDevice){
    const heartbeat=()=>{if(currentUser?.id&&!document.hidden&&!window.OrbitAndroidBackground)void OrbitDevice('pushHeartbeat').catch(()=>{});};
    setInterval(heartbeat,10000);
    setInterval(()=>{if(currentUser?.id&&!document.hidden&&notificationPreference('orbit_device_notifications',true))void enableOrbitBackgroundPush();},300000);
    window.addEventListener('orbit-android-resume',()=>{heartbeat();if(currentUser?.id&&notificationPreference('orbit_device_notifications',true))void enableOrbitBackgroundPush();});
    window.addEventListener('online',heartbeat);
}

async function orbitShowNotificationDiagnostics(){
    if(!window.OrbitDevice)return;
    try{
        const status=await OrbitDevice('notificationDiagnostics');
        const dialog=document.createElement('dialog');dialog.className='orbit-notification-health';
        const title=document.createElement('h2');title.textContent='Notification delivery';dialog.append(title);
        const previewState=window.OrbitCrypto?.notificationPreviewStatus?.();
        const rows=[['Message permission',status.notifications?'Allowed':'Blocked'],['Message channel',status.messageChannel?'Allowed':'Blocked'],['Firebase registration',status.registered?'Connected':'Reconnect needed'],['Device preview key',status.previewReady?'Registered':'Open/unlock Chat security, then reconnect notifications'],['Last message preview',status.lastPreviewResult||'Install the latest APK for preview diagnostics'],['Last sent preview',previewState?.state==='ready'?'Encrypted for '+previewState.devices+' device(s)':previewState?.state||'No message sent yet'],['Background restriction',status.backgroundRestricted?'Restricted by Android':'Not restricted'],['Battery optimization',status.batteryUnrestricted?'Unrestricted':'Optimized — your phone may delay background delivery'],['Last call screen',status.lastCallLaunch||'No result'],['Last alarm screen',status.lastAlarmLaunch||'No result'],['Full-screen calls and alarms',status.fullScreenCalls?'Allowed':'Not allowed'],['Exact alarms',status.exactAlarms===false?'Permission needed':status.exactAlarms?'Allowed':'Check Clock'],['Call alerts',status.callSilent?'Silent calls enabled':status.callPriority===false?'Set Incoming calls to High':'High or default'],['Alarm alerts',status.alarmPriority===false?'Set Alarms and timers to High':'High or default'],['Last device push',status.lastReceivedAt?new Date(status.lastReceivedAt).toLocaleString():'None received yet'],['Receiver result',status.lastResult]];
        if(status.lockTest){
            if(status.permissionChange)rows.unshift(['Full-screen access history',status.permissionChange]);
            rows.unshift(['Lock screen backup',status.backupEnabled?(status.backupAllowed?'Ready':'Permission needed'):'Off'],
                ['Message alerts',status.messageSilent?'Silent in Orbit':status.messageHigh===false?'Check channel priority':status.messageSound?'Sound enabled':'Channel muted']);
        }
        const list=document.createElement('dl');for(const [label,value]of rows){const term=document.createElement('dt'),detail=document.createElement('dd');term.textContent=label;detail.textContent=value;list.append(term,detail);}dialog.append(list);
        const help=document.createElement('p');help.textContent='Swiping Orbit away should retain Firebase registration. On Xiaomi / MIUI / HyperOS, check Orbit’s Lock screen notifications, Show on Lock screen and background pop-up permissions if present. Allow Background autostart and choose No restrictions in battery settings. Full-screen access is for calls and alarms only. Android Force stop blocks delivery until you open Orbit again.';dialog.append(help);
        function button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await action();}catch(e){showToast(e.message,'error');}finally{b.disabled=false;}};dialog.append(b);}
        if(status.lockTest){
            const panel=document.createElement('section');
            const heading=document.createElement('h3');heading.textContent='Test while locked';
            const instructions=document.createElement('p');
            instructions.textContent='Start the test, then lock your phone. In 15 seconds the alarm screen should light up. It stops after 20 seconds. Your saved alarms stay unchanged.';
            panel.append(heading,instructions);dialog.insertBefore(panel,list);
            if(status.permissionChange){
                const report=document.createElement('p');
                report.textContent=status.permissionChange+' · Last alarm: '+(status.lastAlarmLaunch||'No test yet');
                panel.prepend(report);
            }
            const add=(name,action)=>{button(name,action);panel.append(dialog.lastElementChild);};
            if(!status.notifications)add('Allow notifications',()=>OrbitDevice('notificationAppSettings'));
            else if(!status.fullScreenCalls)add('Allow full-screen alerts',()=>OrbitDevice('fullScreenCallSettings'));
            else if(!status.exactAlarms)add('Allow exact alarms',()=>OrbitDevice('clockSettings'));
            else add('Test alarm in 15 seconds',async()=>{
                const ok=await OrbitDevice('testLockScreen');
                instructions.textContent=ok?'Lock your screen now. The test will ring in 15 seconds.':'Check notifications and exact alarm access, then retry.';
                instructions.setAttribute('role','status');
            });
            if(status.xiaomi){
                const hint=document.createElement('p');
                hint.textContent='HyperOS · In Other permissions, allow Show on Lock screen and Open new windows while running in the background. Also allow lock screen notifications for Orbit.';
                panel.append(hint);add('Orbit permissions on Xiaomi',()=>OrbitDevice('xiaomiPermissions'));
            }
            if(status.fullScreenCalls && status.notifications){
                add(status.backupEnabled&&status.backupAllowed?'Turn off lock screen backup':status.backupEnabled?'Finish backup permission':'Ringing without a screen? Set up backup',async()=>{
                    await OrbitDevice('lockScreenBackup',{enabled:!(status.backupAllowed&&status.backupEnabled)});dialog.close();
                });
            }
            button('Message alert settings',()=>OrbitDevice('alertChannelSettings',{kind:'message'}));
        }
        button('Reconnect Firebase',async()=>{const connected=await enableOrbitBackgroundPush(true);showToast(connected?'Firebase registration refreshed':orbitPushStatus,connected?'success':'error');dialog.close();});
        button('Test a device alert',async()=>{const posted=await OrbitDevice('showNotification',{kind:'test',tag:'orbit-test-'+Date.now(),title:'Orbit notification test',body:'Device notification alerts are working.',silent:false});showToast(posted?'Test alert sent to Android':'Android blocked this alert',posted?'success':'error');});
        if(status.fullScreenCalls===false)button('Allow full-screen calls and alarms',()=>OrbitDevice('fullScreenCallSettings'));
        if(status.exactAlarms===false)button('Allow exact alarms',()=>OrbitDevice('clockSettings'));
        if(status.lastAlarmLaunch){
            button('Alarm lock screen settings',()=>OrbitDevice('alertChannelSettings',{kind:'alarm'}));
            button('Incoming call settings',()=>OrbitDevice('alertChannelSettings',{kind:'call'}));
        }
        button('Notification channels',()=>OrbitDevice('notificationAppSettings'));
        button('App battery / autostart settings',()=>OrbitDevice('backgroundAppSettings'));
        button('Close',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
    }catch(error){showToast(error.message,'error');}
}
