const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
function fixture(kind='call',options={}){
 const now=new Date().toISOString(),id='11111111-1111-4111-8111-111111111111',event={id,kind,source_id:kind==='note'?'19':id,user_id:'callee',version:now},sent=[],writes=[];let handler,attempts=0,transient=false,allow=true;
 const rows={orbit_calls:{id,room:'room',caller_id:'caller',callee_id:'callee',caller_name:'Alex',state:'ringing',created_at:now},messages:{id,room:'room',sender_id:'caller',username:'Alex',type:'text',created_at:now},orbit_notification_deliveries:[],secure_notes:{id:'19',user_id:'callee',title:'Secret note',reminder_at:now},orbit_push_subscriptions:[{endpoint:'https://fcm.googleapis.com/test',subscription:{endpoint:'https://fcm.googleapis.com/test'},previews:true,muted_rooms:[]}]};
 const db={storage:{from:()=>({createSignedUrl:async path=>({data:{signedUrl:options.avatarUrl||null}})})},rpc:async(name)=>({data:name==='orbit_claim_notification'?[event]:name==='orbit_push_call_recipient'?(allow?[{user_id:'callee'}]:[]):name==='orbit_pair_blocked'?false:[{user_id:'callee'}]}),from(table){const q={select(){return q;},eq(){return q;},in(){return q;},single:async()=>({data:rows[table]}),maybeSingle:async()=>({data:rows[table]}),upsert(patch){writes.push({table,patch});return q;},update(patch){writes.push({table,patch});return q;},delete(){writes.push({table,deleted:true,patch:{}});return q;},then(resolve){return Promise.resolve({data:rows[table]||[],error:null}).then(resolve);}};return q;}};
 let src=fs.readFileSync(require('node:path').join(__dirname,'../supabase/functions/orbit-message-push/index.ts'),'utf8').replace(/^import .*;\r?\n/gm,'');src=stripTypeScriptTypes(src,{mode:'transform'});
 const c=vm.createContext({console,Date,JSON,URL,Request,Response,URLSearchParams,TextEncoder,TextDecoder,Uint8Array,AbortSignal,atob,btoa,crypto:require('node:crypto').webcrypto,fetch:options.fetch,clearTimeout,setTimeout:(fn,delay)=>{if(delay===400){fn();return 1;}return setTimeout(fn,delay);},Deno:{env:{get:key=>key==='ORBIT_PUSH_WEBHOOK_SECRET'?'secret':options.env?.[key]??'test'},serve:fn=>handler=fn},createClient:()=>db,webpush:{setVapidDetails(){},sendNotification:async(_sub,body,options)=>{attempts++;if(transient&&attempts===1)throw {statusCode:503};sent.push({body:JSON.parse(body),options});}}});vm.runInContext(src,c);
 const request=(body,secret='secret')=>handler(new Request('https://edge.example',{method:'POST',headers:{'x-orbit-webhook-secret':secret,'Content-Type':'application/json'},body:JSON.stringify(body)}));
 const callAction=body=>handler(new Request('https://edge.example',{method:'POST',headers:{'x-orbit-call-action':'decline','Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {request,callAction,event,id,rows,sent,writes,setTransient:v=>transient=v,setAllowed:v=>allow=v};
}
test('push endpoint rejects untrusted requests and authorizes calls independently of read receipts',async()=>{
 const f=fixture();assert.equal((await f.request({eventId:f.id},'wrong')).status,401);assert.equal((await f.request({table:'messages'})).status,400);const response=await f.request({eventId:f.id});assert.equal(response.status,200);assert.equal(f.sent[0].body.isCall,true);assert.equal(f.sent[0].body.callId,f.id);assert.equal(f.sent[0].options.urgency,'high');assert.equal(f.sent[0].options.topic.length,32);
 const denied=fixture();denied.setAllowed(false);await denied.request({eventId:denied.id});assert.equal(denied.sent.length,0);
});
test('transient push failures retry, expired subscriptions are not mistaken for delivery',async()=>{const f=fixture();f.setTransient(true);await f.request({eventId:f.id});assert.equal(f.sent.length,1);assert.ok(f.writes.some(row=>row.patch.sent_at));});

test('message outbox retries only devices without confirmed push acceptance',async()=>{
 const f=fixture('message');await f.request({eventId:f.id});assert.equal(f.sent[0].body.msgId,f.id);assert.equal(f.sent[0].options.urgency,'high');
 assert.ok(f.writes.some(row=>row.table==='orbit_notification_deliveries'&&row.patch.event_id===f.id));
 f.rows.orbit_notification_deliveries=[{endpoint:f.rows.orbit_push_subscriptions[0].endpoint}];await f.request({eventId:f.id});assert.equal(f.sent.length,1);
 const read=fixture('message');read.rows.messages.deleted_at=new Date().toISOString();await read.request({eventId:read.id});assert.equal(read.sent.length,0);
});
test('ended calls carry a silent stop event and notes preserve private previews',async()=>{
 const f=fixture('call_stop');f.rows.orbit_calls.state='ended';await f.request({eventId:f.id});assert.equal(f.sent[0].body.ended,true);
 const n=fixture('note');n.rows.orbit_push_subscriptions[0].previews=false;await n.request({eventId:n.id});assert.equal(n.sent[0].body.noteId,'19');assert.equal(n.sent[0].body.title,'Orbit Messenger');assert.ok(!n.sent[0].body.body.includes('Secret'));
 const old=fixture('note');old.rows.secure_notes.reminder_at='2020-01-01';await old.request({eventId:old.id});assert.equal(old.sent.length,0);
});

test('push rejects mismatched subscription endpoints and non-provider destinations',async()=>{
 const f=fixture('message');f.rows.orbit_push_subscriptions[0].subscription.endpoint='http://127.0.0.1/internal';await f.request({eventId:f.id});assert.equal(f.sent.length,0);
 const g=fixture('message');g.rows.orbit_push_subscriptions[0].endpoint=g.rows.orbit_push_subscriptions[0].subscription.endpoint='https://attacker.example/push';await g.request({eventId:g.id});assert.equal(g.sent.length,0);
});

test('activity push routes to inbox, masks private text and skips read or resolved requests',async()=>{
 const f=fixture('activity');f.rows.orbit_activity={id:f.id,user_id:'callee',actor_id:'caller',kind:'friend_request',body:'sent you a friend request',created_at:new Date().toISOString(),target:{}};f.rows.user_presence={display_name:'Alex'};
 assert.equal((await f.request({eventId:f.id})).status,200);assert.equal(f.sent[0].body.activity,true);assert.equal(f.sent[0].body.title,'Alex');
 const g=fixture('activity');g.rows.orbit_activity={...f.rows.orbit_activity,kind:'alert',body:'Private alert'};g.rows.user_presence={display_name:'Alex'};g.rows.orbit_push_subscriptions[0].previews=false;await g.request({eventId:g.id});assert.equal(g.sent[0].body.body,'New Orbit activity');
 const h=fixture('activity');h.rows.orbit_activity={...f.rows.orbit_activity,target:{resolved:true}};await h.request({eventId:h.id});assert.equal(h.sent.length,0);
 const i=fixture('activity');i.rows.orbit_activity={...f.rows.orbit_activity,read_at:new Date().toISOString()};await i.request({eventId:i.id});assert.equal(i.sent.length,0);
});

async function androidFixture(kind='message',failures=[],avatarUrl=null){
 const {privateKey}=require('node:crypto').generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
 const config={private_key:privateKey,private_key_id:'test-key',client_email:'push@example.test',project_id:'orbit-test'};
 const calls=[],env={ORBIT_FCM_PROJECT_ID:'orbit-test',ORBIT_FCM_SERVICE_ACCOUNT_BASE64:Buffer.from(JSON.stringify(config)).toString('base64')};
 const f=fixture(kind,{env,avatarUrl,fetch:async(url,options)=>{
  calls.push({url,body:String(options.body)});
  if(url.includes('oauth2'))return Response.json({access_token:'test-access',expires_in:3600});
  const error=failures.shift();return error?Response.json({error},{status:error.code}):Response.json({name:'projects/orbit-test/messages/test'});
 }});
 f.rows.orbit_android_push_devices=[{installation_id:'22222222-2222-4222-8222-222222222222',binding:'33333333-3333-4333-8333-333333333333',user_id:'callee',token:'fcm-test-device',updated_at:new Date().toISOString(),muted_rooms:[]}];
 return {...f,calls};
}
test('native data push hides content, signs OAuth, records independent delivery and retries without duplicating browser push',async()=>{
 const f=await androidFixture();await f.request({eventId:f.id});
 const calls=f.calls.filter(c=>c.url.includes('fcm.googleapis'));assert.equal(calls.length,1);
 const payload=JSON.parse(calls[0].body);assert.equal(payload.message.notification,undefined);assert.equal(payload.message.data.kind,'message');assert.equal(payload.message.data.account,'callee');assert.equal(payload.message.android.priority,'high');
 assert.ok(!calls[0].body.includes('Alex'));assert.ok(!calls[0].body.includes('private_key'));assert.ok(!calls[0].body.includes('test-access'));
 const receipt=f.writes.find(w=>w.table==='orbit_notification_deliveries'&&w.patch.endpoint.startsWith('android:'));assert.ok(receipt);
 f.rows.orbit_notification_deliveries=[{endpoint:receipt.patch.endpoint},{endpoint:f.rows.orbit_push_subscriptions[0].endpoint}];await f.request({eventId:f.id});assert.equal(f.calls.filter(c=>c.url.includes('fcm.googleapis')).length,1);assert.equal(f.sent.length,1);
});
test('native push respects mute and revokes only a confirmed unregistered token; transient failures stay retryable',async()=>{
 const f=await androidFixture();f.rows.orbit_android_push_devices[0].muted_rooms=['room'];await f.request({eventId:f.id});assert.equal(f.calls.length,0);
 const g=await androidFixture('message',[{code:404,details:[{'@type':'type.googleapis.com/google.firebase.fcm.v1.FcmError',errorCode:'UNREGISTERED'}]}]);await g.request({eventId:g.id});assert.ok(g.writes.some(w=>w.patch.sent_at));
 const h=await androidFixture('message',[{code:503},{code:503}]);const response=await h.request({eventId:h.id});assert.equal((await response.json()).failed,1);assert.ok(!h.writes.some(w=>w.table==='orbit_notification_outbox'&&w.patch.sent_at));
});
test('native transport works independently of VAPID configuration and activity routes to inbox',async()=>{
 const f=await androidFixture('activity');f.rows.orbit_push_subscriptions=[];f.rows.orbit_activity={id:f.id,user_id:'callee',kind:'alert',body:'Personal information',created_at:new Date().toISOString(),target:{}};
 await f.request({eventId:f.id});const payload=JSON.parse(f.calls.find(c=>c.url.includes('fcm.googleapis')).body);assert.equal(payload.message.data.kind,'activity');assert.ok(!JSON.stringify(payload).includes('Personal information'));
});

test('only the matching registered device receives its opaque preview; browser endpoints receive none',async()=>{
 const f=await androidFixture(),device=f.rows.orbit_android_push_devices[0];device.previews=true;
 const box={v:1,u:device.user_id,i:device.installation_id,b:device.binding,k:'wrapped',n:'nonce',c:'ciphertext'};
 f.rows.messages.notification_previews=[{...box,i:'another-device'},box];
 await f.request({eventId:f.id});
 const payload=JSON.parse(f.calls.find(c=>c.url.includes('fcm.googleapis')).body);
 assert.deepEqual(JSON.parse(payload.message.data.preview),box);
 assert.equal(f.sent[0].body.devicePreviews,undefined);
 device.previews=false;f.calls.length=0;f.rows.orbit_notification_deliveries=[];
 await f.request({eventId:f.id});
 assert.equal(JSON.parse(f.calls.find(c=>c.url.includes('fcm.googleapis')).body).message.data.preview,undefined);
});

test('private profile photos get signed for native alerts, remain private when previews are disabled, and cannot exceed FCM limits',async()=>{
 const signed='https://dhtbiggamuwoqurguhib.supabase.co/storage/v1/object/sign/chat-assets/avatars/caller/photo.jpg?token='+'a'.repeat(900);
 const f=await androidFixture('message',[],signed),device=f.rows.orbit_android_push_devices[0];device.previews=true;
 f.rows.user_profiles={dp_url:'https://dhtbiggamuwoqurguhib.supabase.co/storage/v1/object/public/chat-assets/avatars/caller/photo.jpg'};
 await f.request({eventId:f.id});let payload=JSON.parse(f.calls.find(c=>c.url.includes('fcm.googleapis')).body);assert.equal(payload.message.data.avatar,signed);assert.ok(!JSON.stringify(f.sent).includes('?token='));
 f.calls.length=0;f.rows.orbit_notification_deliveries=[];f.rows.messages.notification_previews=[{v:1,u:device.user_id,i:device.installation_id,b:device.binding,k:'k'.repeat(344),n:'n'.repeat(16),c:'c'.repeat(2300)}];
 await f.request({eventId:f.id});payload=JSON.parse(f.calls.find(c=>c.url.includes('fcm.googleapis')).body);assert.ok(payload.message.data.preview);assert.equal(payload.message.data.avatar,undefined);assert.ok(Buffer.byteLength(JSON.stringify(payload))<4096);
 f.calls.length=0;f.rows.orbit_notification_deliveries=[];device.previews=false;await f.request({eventId:f.id});payload=JSON.parse(f.calls.find(c=>c.url.includes('fcm.googleapis')).body);assert.equal(payload.message.data.avatar,undefined);
});

test('obsolete events never send an Android push or revoke a valid installation',async()=>{
 const f=await androidFixture();f.event.expires_at=new Date(Date.now()-1000).toISOString();
 await f.request({eventId:f.id});
 assert.equal(f.calls.filter(c=>c.url.includes('fcm.googleapis')).length,0);
 assert.ok(f.writes.some(w=>w.table==='orbit_notification_outbox'&&w.patch.sent_at));
 assert.ok(!f.writes.some(w=>w.table==='orbit_android_push_devices'));
});

test('closed-app decline capability is call/callee/expiry bound and can only decline a ringing call',async()=>{
 const f=fixture('call'),account='22222222-2222-4222-8222-222222222222',expires=Date.now()+45000;
 f.rows.orbit_calls.callee_id=account;
 const proof=(id=f.id,who=account,time=expires)=>require('node:crypto').createHmac('sha256','secret').update(JSON.stringify(['orbit-call-decline-v1',id,who,time])).digest('base64url');
 const body={id:f.id,account,expires,proof:proof()};
 assert.equal((await f.callAction({...body,proof:'x'.repeat(43)})).status,401);assert.equal(f.writes.length,0);
 assert.equal((await f.callAction({...body,account:'33333333-3333-4333-8333-333333333333'})).status,401);
 assert.equal((await f.callAction({...body,expires:Date.now()-1})).status,401);
 const response=await f.callAction(body);assert.equal(response.status,200);assert.equal((await response.json()).accepted,true);
 assert.ok(f.writes.some(w=>w.table==='orbit_calls'&&w.patch.state==='declined'));
 const before=f.writes.length;f.rows.orbit_calls.state='connected';await f.callAction(body);assert.equal(f.writes.length,before,'A late decline must not terminate an answered call');
});
