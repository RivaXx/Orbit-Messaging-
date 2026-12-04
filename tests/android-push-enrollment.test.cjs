const {test,after}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const timers=new Set();after(()=>{for(const timer of timers)clearTimeout(timer);});
function fixture(options={}){
 const calls=[],store=new Map(),owner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const c={console,Date,AbortController,Promise,Set,Uint8Array,atob,setTimeout:(fn,delay)=>{const timer=setTimeout(fn,delay);timers.add(timer);return timer;},clearTimeout,setInterval(){},currentUser:{id:owner},currentRoom:null,navigator:{onLine:options.online!==false},
  document:{hidden:false,addEventListener(){},getElementById(){return null;}},addEventListener(){},updateNotificationSettingsUI(){},
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},notificationPreference:()=>true,
  resolveRoomAliases:room=>[room+'-alias'],OrbitChatSelect:{getMutedRooms:()=>['muted']},
  OrbitDevice:async(method,args)=>{calls.push([method,args]);if(options.native) return options.native(method,args);return method==='pushRegistration'?{account:owner,installation:'install',proof:'proof',binding:'binding',revision:3,token:'token'}:method==='pushDisable'?{account:owner,installation:'install',proof:'proof',revision:4}:true;},
  ensureSupabase:async()=>({rpc:async(method,args)=>{calls.push([method,args]);return options.rpc?options.rpc(method,args):{data:true,error:null};}})
 };c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync('js/messaging-notifications.js','utf8'),c);return {c,calls,store};
}
test('native enrollment authenticates server registration before activating the matching account binding',async()=>{
 const f=fixture();assert.equal(await f.c.enableOrbitBackgroundPush(),true);
 const methods=f.calls.map(x=>x[0]);assert.ok(methods.indexOf('orbit_register_android_push')<methods.indexOf('pushActivate'));
 const args=f.calls.find(x=>x[0]==='orbit_register_android_push')[1];assert.equal(args.p_revision,3);assert.deepEqual([...args.p_muted],['muted','muted-alias']);assert.equal(args.p_proof,'proof');
 assert.match(vm.runInContext('orbitPushStatus',f.c),/connected with Firebase/);
});
test('a server registration error never enables a device; old APK reports an installation requirement',async()=>{
 const f=fixture({rpc:()=>({error:{code:'offline'}})});assert.equal(await f.c.enableOrbitBackgroundPush(),false);assert.ok(!f.calls.some(x=>x[0]==='pushActivate'));
 const g=fixture({native:(method)=>{if(method==='pushRegistration')throw Error('Unknown device action');return true;}});assert.equal(await g.c.enableOrbitBackgroundPush(),false);assert.match(vm.runInContext('orbitPushStatus',g.c),/Install the latest APK/);
});
test('offline sign-out disables the native binding without waiting for the network',async()=>{
 const f=fixture({online:false});assert.equal(await f.c.disableOrbitBackgroundPush(),true);assert.equal(f.calls[0][0],'pushDisable');assert.ok(!f.calls.some(x=>x[0]==='orbit_unregister_android_push'));
});
test('sign-out racing an in-flight registration cannot reactivate notifications',async()=>{
 let finish,started;const waiting=new Promise(r=>started=r),f=fixture({rpc:()=>{started();return new Promise(r=>finish=r);}});
 const pending=f.c.enableOrbitBackgroundPush();await waiting;f.c.navigator.onLine=false;await f.c.disableOrbitBackgroundPush();finish({data:true,error:null});assert.equal(await pending,false);assert.ok(!f.calls.some(x=>x[0]==='pushActivate'));
});
