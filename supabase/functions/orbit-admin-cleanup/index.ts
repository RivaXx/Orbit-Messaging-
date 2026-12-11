import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import { isCleanupAdminUser } from './cleanup.ts';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{
 global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(15000)})}
});
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const allowed=origin==='https://orbit-messaging.vercel.app'||origin==='https://appassets.androidplatform.net'||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
 const headers={'Access-Control-Allow-Origin':allowed?origin:'https://orbit-messaging.vercel.app','Access-Control-Allow-Headers':'authorization,apikey,x-client-info,content-type,x-orbit-user-token,x-orbit-cleanup-secret','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin','Cache-Control':'no-store','X-Orbit-Cleanup-Version':'266'};
 const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 try{
  const body=await req.json(),scheduled=body.action==='scheduled';let actor:string|null=null;
  if(scheduled){
   const secret=Deno.env.get('ORBIT_CLEANUP_SECRET');
   if(!secret||req.headers.get('x-orbit-cleanup-secret')!==secret)return reply({error:'Unauthorized'},401);
  }else{
   const token=req.headers.get('x-orbit-user-token')||req.headers.get('authorization')?.replace(/^Bearer\s+/i,'');
   if(!token)return reply({error:'Sign in again'},401);
   // The existing project service role already owns Storage and these RPCs.
   // Permit the dashboard's service-role test runner to execute a reviewed,
   // confirmed orphan job without impersonating a user's session or exposing
   // any key. This path never enables whole-chat deletion.
   if(body.action==='orphan_clear'&&typeof body.review_id==='string'){
    const privileged=createClient(Deno.env.get('SUPABASE_URL')!,token,{auth:{persistSession:false,autoRefreshToken:false}});
    const proof=await privileged.rpc('orbit_orphan_report',{review_key:body.review_id,actor_id:'dbf4c8c2-af2f-4aea-a317-a63773fb8e6b'});
    // PostgreSQL grants this operation only to service_role. A user's normal
    // JWT, an anonymous key or another project's key cannot satisfy the proof.
    if(!proof.error)actor='dbf4c8c2-af2f-4aea-a317-a63773fb8e6b';
   }
   if(!actor){
   const {data,error}=await db.auth.getUser(token);
   if(error||!data.user)return reply({error:'Session expired. Sign in again.'},401);
   if(!isCleanupAdminUser(data.user))return reply({error:'Verified primary admin only'},403);
   actor=data.user.id;
   }
  }
  const rpc=async(name:string,args?:Record<string,unknown>)=>{const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data;};
  if(body.action==='orphan_preview')return reply(await rpc('orbit_prepare_orphans',{actor_id:actor}));
  if(body.action==='orphan_clear'){
   if(!actor||typeof body.review_id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.review_id)||body.confirmation!=='DELETE ABANDONED UPLOADS')return reply({error:'Review abandoned uploads and confirm their deletion first.'},400);
   const batch=await rpc('orbit_orphan_batch',{review_key:body.review_id,actor_id:actor,confirmation:body.confirmation});
   if(!batch?.length)return reply(await rpc('orbit_orphan_report',{review_key:body.review_id,actor_id:actor}));
   let failed=false;
   for(const bucket of new Set<string>((batch||[]).map((r:any)=>r.bucket))){
    const result=await db.storage.from(bucket).remove(batch.filter((r:any)=>r.bucket===bucket).map((r:any)=>r.path));
    if(result.error){failed=true;break;}
   }
   return reply({...await rpc('orbit_finish_orphans',{review_key:body.review_id,actor_id:actor}),retry:failed});
  }
  if(body.action==='inventory')return reply(await rpc('orbit_cleanup_inventory'));
  if(body.action==='preview')return reply(await rpc('orbit_prepare_cleanup',{actor_id:actor}));
  if(body.action==='settings'){
   const r=await db.from('orbit_cleanup_settings').select('enabled').eq('id',true).single();if(r.error)throw r.error;
   const active=await db.from('orbit_cleanup_jobs').select('id').is('finished_at',null).maybeSingle();if(active.error)throw active.error;
   const latest=active.data?active:await db.from('orbit_cleanup_jobs').select('id').order('created_at',{ascending:false}).limit(1).maybeSingle();if(latest.error)throw latest.error;
   return reply({...r.data,job:latest.data?await rpc('orbit_cleanup_job_status',{job_key:latest.data.id}):null});
  }
  if(body.action==='schedule'){
   if(typeof body.enabled!=='boolean')return reply({error:'Invalid setting'},400);
   if(body.enabled&&!await rpc('orbit_cleanup_schedule_ready'))return reply({error:'Configure the daily cleanup cron before enabling it.'},409);
   const r=await db.from('orbit_cleanup_settings').update({enabled:body.enabled}).eq('id',true);if(r.error)throw r.error;
   return reply({enabled:body.enabled});
  }
  let jobId:string;
  if(body.action==='continue'){
   if(typeof body.job_id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.job_id))return reply({error:'Invalid job'},400);
   jobId=body.job_id;
  }else{
   if(!scheduled&&(body.action!=='clear'||body.confirm!=='CLEAR_ALL_MESSAGES'||body.typed_confirmation!=='DELETE ALL CHATS'||typeof body.preview_id!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.preview_id)))return reply({error:'Review storage in the updated app and type DELETE ALL CHATS to confirm. Notes are excluded.'},400);
   if(scheduled){const r=await db.from('orbit_cleanup_settings').select('enabled').eq('id',true).single();if(r.error)throw r.error;if(!r.data.enabled)return reply({skipped:true});}
   const cutoff=new Date(Date.now()-(scheduled?10*86400000:0)).toISOString();
   const job=scheduled?await rpc('orbit_begin_cleanup',{job_mode:'older',requested_cutoff:cutoff}):await rpc('orbit_begin_reviewed_cleanup',{preview_key:body.preview_id,actor_id:actor});
   jobId=(Array.isArray(job)?job[0]:job)?.id;if(!jobId)throw Error('Cleanup job could not start');
  }
  const deadline=Date.now()+18000;let retry=false;
  while(Date.now()<deadline){
   const lease=crypto.randomUUID(),batch=await rpc('orbit_cleanup_batch',{job_key:jobId,lease_key:lease});
   if(!batch?.length)break;
   const removed:number[]=[];
   // Remove actual bytes via Storage API, never SQL-delete storage metadata.
   // Only the server snapshot supplies paths, with profile/live-object rechecks.
   for(const bucket of new Set<string>(batch.map((item:any)=>item.bucket))){
    const items=batch.filter((item:any)=>item.bucket===bucket);
    const r=await db.storage.from(bucket).remove(items.map((item:any)=>item.path));
    if(r.error){console.error('Cleanup storage retry',bucket,r.error.message);retry=true;break;}
    removed.push(...items.map((item:any)=>item.id));
   }
   await rpc('orbit_finish_cleanup_batch',{job_key:jobId,lease_key:lease,removed_keys:removed});
   if(removed.length&&Number(await rpc('orbit_cleanup_pending_keys',{job_key:jobId,object_keys:removed}))>0)retry=true;
   if(retry)break;
  }
  const status=await rpc('orbit_cleanup_job_status',{job_key:jobId});
  const inventory=status.complete?await rpc('orbit_cleanup_inventory',{reference_time:status.cutoff}):undefined;
  return reply({...status,inventory,retry,message:retry?'Some files are still present. Resume this job to retry verified deletion; its original cutoff and Notes protection are preserved.':undefined});
 }catch(error){
  console.error('Orbit cleanup error',error);
  if(String((error as any)?.message||'').startsWith('Review expired.'))return reply({error:'Review expired. Refresh the storage preview and confirm again.'},409);
  return reply({error:'Cleanup could not finish. Progress is saved. Refresh status and resume the existing job; Notes, accounts and profile pictures are preserved.'},500);
 }
});
