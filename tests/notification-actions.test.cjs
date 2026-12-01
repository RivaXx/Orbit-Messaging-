const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
async function action(kind,{members=['owner'],account='owner'}={}){
 const calls=[],timers=[],store=new Map();let focus=false;
 const context={currentUser:{id:'owner'},currentRoom:'room',allRoomsMap:new Map([['room',{name:'Test chat',is_direct:true,participants:['owner','peer']}]]),console,Set,Date,
 document:{readyState:'complete',addEventListener(){},getElementById:()=>({focus(){focus=true;}})},setTimeout:fn=>timers.push(fn),addEventListener(){},
 OrbitDevice:async(method,args)=>{calls.push([method,args]);return method==='takeNotificationAction'?{action:kind,room:'room',account,at:Date.now()}:true;},
 ensureSupabase:async()=>({rpc:async(method,args)=>{calls.push([method,args]);return {data:method==='orbit_encryption_members'?members:null,error:null};}}),
 localStorage:{setItem:(k,v)=>store.set(k,v)},OrbitChatSelect:{getMutedRooms:()=>['other']},enableOrbitBackgroundPush(){},showToast:(...args)=>calls.push(['toast',...args]),
 orbitClearConversationUnread:room=>calls.push(['clearUnread',room]),updateTabUnreadBadges(){},openChatRoom:async(...args)=>calls.push(['open',...args])};
 context.OrbitActivity={open:async()=>calls.push(['activity'])};
 context.window=context;vm.runInNewContext(fs.readFileSync('js/notification-actions.js','utf8'),context);timers.shift()();await new Promise(setImmediate);return {calls,store,focus};
}
test('notification Mark as read checks server membership and advances only the notified room',async()=>{const {calls}=await action('read');assert.ok(calls.some(([m,a])=>m==='orbit_mark_room_read'&&a.chat_room==='room'));assert.ok(calls.some(([m])=>m==='clearUnread'));assert.ok(calls.some(([m,a])=>m==='clearNotification'&&a.tag==='orbit-room-room'));});
test('notification Mute preserves existing muted rooms and scopes preference to the account',async()=>{const {store}=await action('mute');assert.deepEqual(JSON.parse(store.get('orbit_muted_rooms_owner')),['other','room']);});
test('notification Reply opens the validated conversation and focuses its composer',async()=>{const {calls,focus}=await action('reply');assert.ok(calls.some(([m,room,title,,self,peer])=>m==='open'&&room==='room'&&title==='Test chat'&&!self&&peer==='peer'));assert.ok(focus);});
test('notification actions reject another account and removed conversation membership',async()=>{for(const options of [{account:'other'},{members:['other']}]){const {calls,store,focus}=await action('read',options);assert.ok(!calls.some(([m])=>['orbit_mark_room_read','open','clearNotification'].includes(m)));assert.equal(store.size,0);assert.equal(focus,false);}});

test('activity notification taps open only the authenticated inbox and do not require a chat room',async()=>{const {calls}=await action('activity',{members:[]});assert.ok(calls.some(([method])=>method==='activity'));assert.ok(!calls.some(([method])=>method==='orbit_encryption_members'));const other=await action('activity',{account:'other'});assert.ok(!other.calls.some(([method])=>method==='activity'));});
