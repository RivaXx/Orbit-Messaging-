const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
function fixture(){
 let handler;const calls=[],removed=[],admin='dbf4c8c2-af2f-4aea-a317-a63773fb8e6b';
 const db={auth:{getUser:async token=>({data:{user:token==='admin-session'?{id:admin}:null},error:null})},rpc:async(name,args)=>{calls.push({name,args});return {data:name==='orbit_orphan_batch'?[{bucket:'chat-assets',path:'approved-snapshot.bin'}]:{complete:true,deleted:1,notes_protected:true,profiles_protected:true},error:null}},storage:{from:bucket=>({remove:async paths=>{removed.push({bucket,paths});return {error:null}}})}};
 const createClient=(_url,key)=>key==='existing-service-key'?{rpc:async()=>({data:{files:1},error:null})}:key==='backend-key'?db:{rpc:async()=>({data:null,error:{message:'permission denied'}})};
 let source=fs.readFileSync('supabase/functions/orbit-admin-cleanup/index.ts','utf8').replace(/^import .*;\r?\n/gm,'');source=stripTypeScriptTypes(source,{mode:'transform'});
 vm.runInNewContext(source,{console,Request,Response,Set,Date,JSON,AbortSignal,fetch,createClient,isCleanupAdminUser:user=>user?.id===admin,Deno:{env:{get:key=>key==='SUPABASE_URL'?'https://own-project.example':key==='SUPABASE_SERVICE_ROLE_KEY'?'backend-key':null},serve:fn=>handler=fn}});
 const request=(token,body)=>handler(new Request('https://own-project.example/functions/v1/orbit-admin-cleanup',{method:'POST',headers:{'x-orbit-user-token':token,'Content-Type':'application/json',Origin:'https://appassets.androidplatform.net'},body:JSON.stringify(body)}));
 return {request,calls,removed};
}
const body={action:'orphan_clear',review_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',confirmation:'DELETE ABANDONED UPLOADS'};
test('only an existing service role or the verified admin can execute a confirmed snapshot',async()=>{
 for(const token of ['existing-service-key','admin-session']){const f=fixture(),response=await f.request(token,body);assert.equal(response.status,200);assert.equal(response.headers.get('X-Orbit-Cleanup-Version'),'266');assert.equal((await response.json()).deleted,1);assert.equal(f.removed.length,1);assert.deepEqual(f.removed[0].paths,['approved-snapshot.bin']);}
 const f=fixture();assert.equal((await f.request('anonymous-key',body)).status,401);assert.equal(f.removed.length,0);
});
test('service-role dashboard path cannot clear chats, accept client-supplied file paths or skip confirmation',async()=>{
 const f=fixture();assert.equal((await f.request('existing-service-key',{action:'clear',confirm:'CLEAR_ALL_MESSAGES',typed_confirmation:'DELETE ALL CHATS'})).status,401);
 assert.equal((await f.request('existing-service-key',{...body,confirmation:'wrong',paths:['notes/never-delete']})).status,400);
 assert.equal(f.removed.length,0);assert.equal(f.calls.length,0);
});
