// Fragments are not sent to the web server. Remove this one before runtime fetches.
(async()=>{
 const fragment=location.hash.slice(1);history.replaceState(null,'',location.pathname);
 const status=document.getElementById('code-load-status');
 try{
  const [mode,encoded]=fragment.split('.');if(!['raw','gz'].includes(mode)||!encoded||encoded.length>170000||!/^[A-Za-z0-9_-]+$/.test(encoded))throw Error('Open this page with Run in browser from Orbit Notes.');
  let bytes=Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  if(mode==='gz'){
   const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),chunks=[];let size=0;
   while(true){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>5500000){await reader.cancel();throw Error('Code exceeds the 5 MB limit.')}chunks.push(p.value)}
   bytes=new Uint8Array(size);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
  }
  const project=JSON.parse(new TextDecoder().decode(bytes));if(typeof project.source!=='string'||!['python','xml','html','javascript','css','json'].includes(project.language)||typeof project.stdin!=='string')throw Error('Invalid code document.');
  status.remove();window.OrbitCodeAssetBase=location.origin+'/';OrbitCodeRunner.open({...project,standalone:true,outputOnly:true});
  const dialog=document.querySelector('.orbit-code-runner');dialog.classList.add('is-expanded','is-output-only');dialog.querySelector('[data-stdin]').value=project.stdin;dialog.querySelector('[data-run]').click();
 }catch(e){status.textContent=e.message;}
})();
