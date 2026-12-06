import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import webpush from 'npm:web-push@3.6.7';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const publicKey=Deno.env.get('ORBIT_VAPID_PUBLIC_KEY'),privateKey=Deno.env.get('ORBIT_VAPID_PRIVATE_KEY');
if(publicKey&&privateKey)webpush.setVapidDetails('https://orbit-messaging.vercel.app/',publicKey,privateKey);
const allowedPushHost=(host:string)=>['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com','web.push.apple.com'].includes(host)||/^[a-z0-9-]+\.(notify|notifications)\.windows\.com$/i.test(host);
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f-]{36}$/i.test(v);
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response('Method not allowed',{status:405});
 const secret=Deno.env.get('ORBIT_PUSH_WEBHOOK_SECRET');
 if(secret&&req.headers.get('x-orbit-call-action')==='decline')return orbitDeclineFromPush(req,secret);
 if(!secret||req.headers.get('x-orbit-webhook-secret')!==secret)return new Response('Unauthorized',{status:401});

 try{
  const payload=await req.json();let event:any=null,alert:any=null,recipients:string[]=[],room:string|null=null,isCall=false,avatarUser:string|null=null;
  if(uuid(payload.eventId)){
   const {data,error}=await db.rpc('orbit_claim_notification',{event_id:payload.eventId});if(error)throw error;event=data?.[0];if(!event)return Response.json({sent:0});
   if(event.kind==='call'||event.kind==='call_stop'){
    const {data:call}=await db.from('orbit_calls').select('id,room,caller_id,callee_id,caller_name,state,created_at').eq('id',event.source_id).single();
    if(!call||call.callee_id!==event.user_id)throw Error('Call unavailable');
    // Member verification is independent of the message history record.
    const {data:members}=await db.rpc('orbit_push_call_recipient',{call_key:call.id});
    if(!members?.some((r:any)=>r.user_id===call.callee_id)){await db.from('orbit_notification_outbox').update({sent_at:new Date().toISOString()}).eq('id',event.id);return Response.json({sent:0});}
    isCall=true;room=call.room;recipients=[call.callee_id];avatarUser=call.caller_id;
    const ended=call.state!=='ringing'||Date.parse(call.created_at)<Date.now()-45000;
    alert={title:call.caller_name||'Orbit call',body:ended?(call.state==='connecting'||call.state==='connected'?'Call answered':'Missed or ended voice call'):'Incoming voice call · Open Orbit to answer',isCall:true,ended,callId:call.id,roomId:call.room,timestamp:Date.parse(ended?event.version:call.created_at),tag:'orbit-call-'+call.id};
   }else if(event.kind==='note'){
    const {data:note}=await db.from('secure_notes').select('id,user_id,title,reminder_at,reminder_rule,archived,deleted_at,is_template').eq('id',event.source_id).single();
    let validOccurrence=!!note&&Date.parse(note.reminder_at)===Date.parse(event.version);
    if(note?.reminder_rule){
     const {data,error}=await db.rpc('orbit_note_due',{anchor:note.reminder_at,rule:note.reminder_rule,reference_time:event.version});
     if(error)throw error;
     validOccurrence=Date.parse(data)===Date.parse(event.version);
    }
    if(!note||note.user_id!==event.user_id||note.archived||note.deleted_at||note.is_template||!validOccurrence){
     await db.from('orbit_notification_outbox').update({sent_at:new Date().toISOString()}).eq('id',event.id);return Response.json({sent:0});
    }
    recipients=[note.user_id];alert={title:'Note reminder',body:note.title||'Your note is due',noteId:note.id,timestamp:Date.parse(event.version),tag:'orbit-note-'+event.id};
   }else if(event.kind==='activity'){
    const {data:item,error}=await db.from('orbit_activity').select('id,user_id,actor_id,kind,body,created_at,read_at,target').eq('id',event.source_id).single();
    if(error)throw error;
    const {data:actor}=item?.actor_id?await db.from('user_presence').select('display_name').eq('user_id',item.actor_id).maybeSingle():{data:null};
    if(!item||item.user_id!==event.user_id||item.read_at||(item.kind==='friend_request'&&item.target?.resolved)){await db.from('orbit_notification_outbox').update({sent_at:new Date().toISOString()}).eq('id',event.id);return Response.json({sent:0});}
    if(item.actor_id){const {data:blocked,error}=await db.rpc('orbit_pair_blocked',{a:item.actor_id,b:item.user_id});if(error)throw error;if(blocked){await db.from('orbit_notification_outbox').update({sent_at:new Date().toISOString()}).eq('id',event.id);return Response.json({sent:0});}}
    recipients=[item.user_id];alert={title:actor?.display_name||'Orbit activity',body:item.body,activity:true,timestamp:Date.parse(item.created_at),tag:'orbit-activity-'+item.id};
   }else if(event.kind==='message'){
    const messageKey=String(event.source_id).split(':')[0];
    const {data:message,error}=await db.from('messages').select('id,room,sender_id,username,type,created_at,deleted_at,notification_previews').eq('id',messageKey).single();
    if(error)throw error;
    const {data:members,error:membershipError}=await db.rpc('orbit_push_message_recipients',{message_id:messageKey});if(membershipError)throw membershipError;
    if(!message||message.deleted_at||message.type==='call'||!members?.some((r:any)=>r.user_id===event.user_id)){
     await db.from('orbit_notification_outbox').update({sent_at:new Date().toISOString()}).eq('id',event.id);return Response.json({sent:0});
    }
    room=message.room;recipients=[event.user_id];avatarUser=message.sender_id;alert={title:message.username||'New message',body:'You have a new message.',roomId:room,msgId:message.id,timestamp:Date.parse(message.created_at),tag:'orbit-message-'+message.id,devicePreviews:message.notification_previews};
   }else return new Response('Invalid event',{status:400});
  }else{
   if(payload.type!=='INSERT'||payload.table!=='messages'||payload.schema!=='public'||!uuid(payload.record?.id))return new Response('Invalid event',{status:400});
   const {data:message,error}=await db.from('messages').select('id,room,sender_id,username,type,created_at,notification_previews').eq('id',payload.record.id).single();if(error||!message)return new Response('Message unavailable',{status:404});
   // Calls use the dedicated outbox, never a generic message chime at hangup.
   if(message.type==='call')return Response.json({sent:0});
   const {data,error:recipError}=await db.rpc('orbit_push_message_recipients',{message_id:message.id});if(recipError)throw recipError;recipients=(data||[]).map((r:any)=>r.user_id);room=message.room;
   avatarUser=message.sender_id;alert={title:message.username||'New message',body:'You have a new message.',roomId:room,msgId:message.id,timestamp:Date.parse(message.created_at),tag:'orbit-message-'+message.id,devicePreviews:message.notification_previews};
  }
  if(!recipients.length)return Response.json({sent:0});
  const avatar=avatarUser&&!alert.ended?orbitPushAvatar(avatarUser):Promise.resolve('');
  const {data:devices,error}=await db.from('orbit_push_subscriptions').select('*').in('user_id',recipients);if(error)throw error;
  const completed=event?await db.from('orbit_notification_deliveries').select('endpoint').eq('event_id',event.id):{data:[]};
  if(completed.error)throw completed.error;
  const delivered=new Set((completed.data||[]).map((row:any)=>row.endpoint));
  const {data:androidDevices,error:androidError}=await db.from('orbit_android_push_devices').select('*').in('user_id',recipients);
  if(androidError)throw androidError;
  let sent=0,failed=0;
  const browserDelivery=Promise.all((devices||[]).map(async device=>{
   if(delivered.has(device.endpoint))return;
   if(!publicKey||!privateKey){failed++;return;}
   if(room&&(device.muted_rooms||[]).includes(room))return;
   let url;try{url=new URL(device.endpoint);}catch{return;}
   if(device.subscription?.endpoint!==device.endpoint)return;
   if(url.protocol!=='https:'||url.username||url.password||url.port||!allowedPushHost(url.hostname))return;
   const {devicePreviews,...browserAlert}=alert;
   const body=JSON.stringify({...browserAlert,title:device.previews?alert.title:'Orbit Messenger',body:device.previews?alert.body:alert.noteId?'Your note reminder is due':alert.activity?'New Orbit activity':isCall?alert.body:'You have a new message.'});
   for(let attempt=0;attempt<2;attempt++){
    try{await webpush.sendNotification(device.subscription,body,{TTL:isCall&&!alert.ended?Math.max(1,Math.floor((alert.timestamp+45000-Date.now())/1000)):isCall?3600:86400,urgency:'high',topic:isCall?alert.callId.replaceAll('-',''):undefined,timeout:6500});if(event){const saved=await db.from('orbit_notification_deliveries').upsert({event_id:event.id,endpoint:device.endpoint},{onConflict:'event_id,endpoint'});if(saved.error)throw saved.error;}sent++;return;}
    catch(error){if(error.statusCode===404||error.statusCode===410){await db.from('orbit_push_subscriptions').delete().eq('endpoint',device.endpoint);return;}if(attempt===0&&(!error.statusCode||error.statusCode===429||error.statusCode>=500)){await new Promise(resolve=>setTimeout(resolve,400));continue;}failed++;console.warn('Push delivery failed:',error.statusCode||'network');return;}
   }
  }));
  await Promise.all((androidDevices||[]).map(async(device:any)=>{
   // Android already has reboot-safe local note alarms; avoid a second reminder.
   if(alert.noteId)return;
   const endpoint='android:'+device.installation_id+':'+device.binding;
   if(delivered.has(endpoint)||room&&(device.muted_rooms||[]).includes(room))return;
   if(!uuid(device.installation_id)||!uuid(device.binding)||!recipients.includes(device.user_id)||
      !device.token||Date.parse(device.updated_at)<Date.now()-45*86400000)return;
   try{
    const result=await orbitSendAndroidPush(device,alert,event?.expires_at,avatar);
    if(result==='obsolete')return;
    if(result==='unregistered'){
     const removed=await db.from('orbit_android_push_devices').delete().eq('installation_id',device.installation_id).eq('binding',device.binding).eq('token',device.token);
     if(removed.error)throw removed.error;return;
    }
    if(event){const saved=await db.from('orbit_notification_deliveries').upsert({event_id:event.id,endpoint},{onConflict:'event_id,endpoint'});if(saved.error)throw saved.error;}
    sent++;
   }catch(_){failed++;console.warn('Android push delivery queued for retry');}
  }));
  await browserDelivery;
  if(event&&!failed)await db.from('orbit_notification_outbox').update({sent_at:new Date().toISOString()}).eq('id',event.id);
  return Response.json({sent,failed});
 }catch(_){return new Response('Delivery failed',{status:500});}
});

// FCM HTTP v1 data messages let the native receiver enforce account binding,
// mute/permission state and the PIN gate even when no WebView process exists.
let orbitFcmAccess:{token:string,expires:number}|null=null;
let orbitFcmAuthPromise:Promise<string>|null=null;
function orbitFcmConfig(){
 const encoded=Deno.env.get('ORBIT_FCM_SERVICE_ACCOUNT_BASE64');
 if(!encoded)throw Error('Android push credentials unavailable');
 const config=JSON.parse(atob(encoded)),project=Deno.env.get('ORBIT_FCM_PROJECT_ID');
 if(config.project_id!==project||!/^[-a-z0-9]+$/.test(project||''))throw Error('Android push project mismatch');
 return {...config,project};
}
function orbitBase64Url(bytes:Uint8Array){let raw='';for(const b of bytes)raw+=String.fromCharCode(b);return btoa(raw).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');}
async function orbitFcmAccessToken(config:any):Promise<string>{
 if(orbitFcmAccess&&orbitFcmAccess.expires>Date.now()+60000)return orbitFcmAccess.token;
 if(orbitFcmAuthPromise)return orbitFcmAuthPromise;
 orbitFcmAuthPromise=(async()=>{
  const encode=(v:any)=>orbitBase64Url(new TextEncoder().encode(JSON.stringify(v))),now=Math.floor(Date.now()/1000);
  const unsigned=encode({alg:'RS256',typ:'JWT',kid:config.private_key_id})+'.'+encode({iss:config.client_email,scope:'https://www.googleapis.com/auth/firebase.messaging',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
  const pem=config.private_key.replace(/-----[^-]+-----/g,'').replace(/\s/g,'');
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(unsigned));
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+orbitBase64Url(new Uint8Array(signature))}),signal:AbortSignal.timeout(6000)});
  const body=await response.json();if(!response.ok||typeof body.access_token!=='string')throw Error('Android push authentication unavailable');
  orbitFcmAccess={token:body.access_token,expires:Date.now()+Math.min(Number(body.expires_in)||3600,3600)*1000};return body.access_token;
 })();
 try{return await orbitFcmAuthPromise;}finally{orbitFcmAuthPromise=null;}
}
async function orbitSendAndroidPush(device:any,alert:any,eventExpiry?:string,avatar?:Promise<string>):Promise<'sent'|'unregistered'|'obsolete'>{
 const config=orbitFcmConfig();
 const kind=alert.activity?'activity':alert.isCall?(alert.ended?'call_stop':'call'):alert.noteId?'reminder':'message';
 const expires=Math.min(Date.now()+86400000,alert.isCall&&!alert.ended?alert.timestamp+45000:eventExpiry?Date.parse(eventExpiry):Date.now()+86400000);
 if(!Number.isFinite(expires)||expires<=Date.now())return 'obsolete';
 const [photo,firstAccess]=await Promise.all([device.previews&&avatar?avatar:Promise.resolve(''),orbitFcmAccessToken(config)]);
 const message:any={token:device.token,data:{account:device.user_id,binding:device.binding,kind,room:alert.roomId||'',tag:alert.tag,expires:String(Math.floor(expires))},android:{priority:'high',ttl:Math.max(1,Math.floor((expires-Date.now())/1000))+'s'}};
 if(device.previews&&kind==='message'&&Array.isArray(alert.devicePreviews)){
  const box=alert.devicePreviews.find((b:any)=>b?.u===device.user_id&&b?.i===device.installation_id&&b?.b===device.binding);
  const encoded=box?JSON.stringify(box):'';
  if(encoded&&new TextEncoder().encode(encoded).length<3000)message.data.preview=encoded;
 }
 if(alert.isCall)message.data.caller=device.previews?String(alert.title||'Orbit caller').slice(0,80):'Orbit caller';
 if(kind==='call'){
  message.data.declineExpires=String(expires);
  message.data.declineToken=await orbitCallProof(alert.callId,device.user_id,expires);
 }
 if(alert.isCall)message.android.collapse_key=alert.callId;
 if(photo)message.data.avatar=photo;
 if(new TextEncoder().encode(JSON.stringify(message)).length>3900)delete message.data.avatar;
 for(let attempt=0;attempt<2;attempt++){
  const access=attempt===0?firstAccess:await orbitFcmAccessToken(config);
  const response=await fetch('https://fcm.googleapis.com/v1/projects/'+config.project+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({message}),signal:AbortSignal.timeout(6500)});
  if(response.ok)return 'sent';
  const body=await response.json().catch(()=>({}));
  if(body.error?.details?.some((d:any)=>d['@type']==='type.googleapis.com/google.firebase.fcm.v1.FcmError'&&d.errorCode==='UNREGISTERED'))return 'unregistered';
  if(response.status===401){orbitFcmAccess=null;if(attempt===0)continue;}
  if(attempt===0&&(response.status===429||response.status>=500)){await new Promise(resolve=>setTimeout(resolve,400));continue;}
  throw Error('Android push temporarily unavailable');
 }
 throw Error('Android push delivery incomplete');
}

const orbitPushAvatars=new Map<string,{until:number,url:string}>();
async function orbitPushAvatar(user:string):Promise<string>{
 let timer:number|undefined;
 try{return await Promise.race([orbitFetchPushAvatar(user),new Promise<string>(resolve=>{timer=setTimeout(()=>resolve(''),350);})]);}
 finally{clearTimeout(timer);}
}
async function orbitFetchPushAvatar(user:string):Promise<string>{
 try{
  const saved=orbitPushAvatars.get(user);if(saved&&saved.until>Date.now())return saved.url;
  const {data}=await db.from('user_profiles').select('dp_url').eq('user_id',user).maybeSingle();
  const raw=data?.dp_url;if(typeof raw!=='string'||raw.length>4096)return '';
  const url=new URL(raw);if(url.protocol!=='https:')return '';
  let photo='';
  if(url.hostname==='dhtbiggamuwoqurguhib.supabase.co'){
   const match=url.pathname.match(/^\/storage\/v1\/object\/(?:public|sign|authenticated)\/(chat-assets|avatars)\/(.+)$/);
   if(!match||match[1]==='chat-assets'&&!match[2].startsWith('avatars/'))return '';
   const path=decodeURIComponent(match[2]);if(path.split('/').some(p=>p==='..'||p==='.'))return '';
   const signed=await db.storage.from(match[1]).createSignedUrl(path,300);photo=signed.data?.signedUrl||'';
  }else if(/^lh[3-6]\.googleusercontent\.com$/.test(url.hostname)&&url.pathname.startsWith('/a'))photo=raw;
  if(photo.length>1800)return '';
  orbitPushAvatars.set(user,{until:Date.now()+120000,url:photo});while(orbitPushAvatars.size>200)orbitPushAvatars.delete(orbitPushAvatars.keys().next().value!);
  return photo;
 }catch(_){return '';}
}

function orbitCallProofBytes(id:string,account:string,expires:number){return new TextEncoder().encode(JSON.stringify(['orbit-call-decline-v1',id,account,expires]));}
async function orbitCallProof(id:string,account:string,expires:number){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(Deno.env.get('ORBIT_PUSH_WEBHOOK_SECRET')!),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return orbitBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC',key,orbitCallProofBytes(id,account,expires))));
}
async function orbitDeclineFromPush(req:Request,secret:string){
 try{
  const reader=req.body?.getReader();if(!reader)return new Response('Invalid action',{status:400});
  let size=0;const chunks:Uint8Array[]=[];
  while(true){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>2048){await reader.cancel();return new Response('Invalid action',{status:400});}chunks.push(next.value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const {id,account,expires,proof}=JSON.parse(new TextDecoder().decode(bytes));
  if(!uuid(id)||!uuid(account)||!Number.isSafeInteger(expires)||expires<=Date.now()||expires>Date.now()+90000||typeof proof!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(proof))return new Response('Unauthorized',{status:401});
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const signature=Uint8Array.from(atob(proof.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0));
  if(!await crypto.subtle.verify('HMAC',key,signature,orbitCallProofBytes(id,account,expires)))return new Response('Unauthorized',{status:401});
  const {data:call,error}=await db.from('orbit_calls').select('id,callee_id,state').eq('id',id).single();
  if(error||!call||call.callee_id!==account)return new Response('Unauthorized',{status:401});
  if(call.state==='ringing'){
   const update=await db.from('orbit_calls').update({state:'declined',ended_at:new Date().toISOString()}).eq('id',id).eq('callee_id',account).eq('state','ringing');
   if(update.error)return new Response('Try again',{status:503});
  }
  return Response.json({accepted:true});
 }catch(_){return new Response('Invalid action',{status:400});}
}
