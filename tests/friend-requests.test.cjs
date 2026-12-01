const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const source=fs.readFileSync(require('path').join(__dirname,'../js/rooms.js'),'utf8');
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
test('friend form uses the actual username/email input and the checked request RPC',async()=>{
 const calls=[],toasts=[],input={value:'@bravo'},context=vm.createContext({currentUser:{id:'a'},document:{getElementById:id=>{assert.equal(id,'friend-email-input');return input;}},ensureSupabase:async()=>({rpc:async(name,args)=>{calls.push({name,args});return {data:name==='orbit_friend_lookup'?[{user_id:'b'}]:{status:'pending'}};}}),showToast:(...args)=>toasts.push(args),closeAddFriendModal(){},window:{}});
 vm.runInContext(extract('async function submitFriendRequest()','async function showNewGroupModal()'),context);await context.submitFriendRequest();assert.equal(calls[0].args.query,'@bravo');assert.equal(calls[1].name,'orbit_friend_action');assert.equal(calls[1].args.person,'b');assert.equal(input.value,'');assert.equal(toasts[0][1],'success');
});
test('a returned Supabase error never reports a friend request acceptance as successful',async()=>{
 const toasts=[];let refreshed=false;const context=vm.createContext({currentUser:{id:'a'},ensureSupabase:async()=>({rpc:async()=>({error:{message:'Permission denied'}})}),showToast:(...args)=>toasts.push(args),openFriendRequestsModal:async()=>{refreshed=true;},window:{}});
 vm.runInContext(extract('async function respondFriendRequest(','// '),context);await context.respondFriendRequest('request','accepted');assert.equal(refreshed,false);assert.equal(toasts.length,1);assert.equal(toasts[0][1],'error');assert.match(toasts[0][0],/Permission denied/);
});
test('an ambiguous username/email lookup does not send a request',async()=>{
 const calls=[],context=vm.createContext({currentUser:{id:'a'},document:{getElementById:()=>({value:'someone'})},ensureSupabase:async()=>({rpc:async(name)=>{calls.push(name);return {data:[]};}}),showToast(){},window:{}});
 vm.runInContext(extract('async function submitFriendRequest()','async function showNewGroupModal()'),context);await context.submitFriendRequest();assert.deepEqual(calls,['orbit_friend_lookup']);
});
