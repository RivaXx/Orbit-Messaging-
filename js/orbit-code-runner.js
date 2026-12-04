/* Code runs only on explicit Run. Never grant a preview the Orbit origin or bridge. */
window.OrbitCodeRunner=(()=>{
 let current=null;
 const runtimeHashes={
  'runner.html':'e235fab13b69774763429d6a56a9cfc585a7cb592ecde3ffe3dd5c8894ffc257',
  'pyodide.js':'b4cb23a53aba19c221659b9fb40a2f18281d685691dc06647fb0afd0681baf98',
  'pyodide.asm.js':'6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51',
  'pyodide.asm.wasm':'a50dd1843f805a0b7c45b61037ee0d7b26dfe85efe0e18ef95a34ad24e401f5f',
  'python_stdlib.zip':'16611534726e5d8ac2bd8f926410b2dcb8d6f49aa24913463533b457a2115c16',
  'pyodide-lock.json':'9c45b916001a750f4102fc287494f3eab215909c7535c626a20db80fd6333e2c'
 };
 async function runtimeFiles(signal,progress){
  let cache=null;try{if(!window.OrbitDevice&&window.caches)cache=await caches.open('python-runtime-files-v1');}catch(_){}
  let loaded=0,completed=0,last=0;
  const update=(size,done=false)=>{loaded+=size;if(done)completed++;if(done||Date.now()-last>200){last=Date.now();progress('Preparing Python · '+completed+'/6 files · '+(loaded/1048576).toFixed(1)+' MB');}};
  async function checked(name,bytes){
   if(/\.(html|js|json)$/.test(name))bytes=new TextEncoder().encode(new TextDecoder().decode(bytes).replace(/\r\n/g,'\n')).buffer;
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   return digest===runtimeHashes[name]?bytes:null;
  }
  return Object.fromEntries(await Promise.all(Object.keys(runtimeHashes).map(async name=>{
   const url=new URL('assets/runtime/python/'+name,document.baseURI);url.searchParams.set('integrity',runtimeHashes[name].slice(0,16));
   const saved=await cache?.match(url.href).catch(()=>null);if(saved){const bytes=await checked(name,await saved.arrayBuffer());if(bytes){update(bytes.byteLength,true);return[name,bytes];}await cache.delete(url.href);}
   const response=await fetch(url.href,{signal,credentials:'omit'});if(!response.ok)throw Error('Could not load Python file: '+name);
   let bytes;const reader=response.body?.getReader();if(reader){const chunks=[];let size=0;while(true){const part=await reader.read();if(part.done)break;chunks.push(part.value);size+=part.value.length;update(part.value.length);}const joined=new Uint8Array(size);let offset=0;for(const chunk of chunks){joined.set(chunk,offset);offset+=chunk.length;}bytes=joined.buffer;}else{bytes=await response.arrayBuffer();update(bytes.byteLength);}
   bytes=await checked(name,bytes);if(!bytes)throw Error('Python file verification failed. Reload Orbit and retry.');
   if(cache)await cache.put(url.href,new Response(bytes)).catch(()=>{});update(0,true);return[name,bytes];
  })));
 }
 function stop(message='Stopped'){if(!current)return;clearTimeout(current.timer);current.abort?.abort();current.frame?.remove();current.frame=null;current.stop.disabled=true;if(message)current.status.textContent=message;}
 function close(){stop('');current?.dialog.remove();current=null;}
 function open({source,language,onLine}){
  close();const dialog=document.createElement('dialog');dialog.className='orbit-code-runner';
  dialog.innerHTML='<header><div><strong>Run code</strong><p>Isolated on this device · HTML / Python</p></div><button data-close aria-label="Close code runner">✕</button></header><div class="code-run-controls"><label>Language<select data-language><option value="html">HTML preview</option><option value="python">Python</option></select></label><button data-run>Run</button><button data-stop disabled>Stop</button></div><details><summary>Python input (stdin)</summary><textarea data-stdin rows="3" maxlength="20000" aria-label="Python standard input" placeholder="One input per line"></textarea></details><p data-status role="status">Ready. Python standard library is bundled. External packages and Android APIs are unavailable.</p><button data-line hidden></button><pre data-output aria-label="Program output"></pre><div data-preview></div>';
  document.body.append(dialog);dialog.showModal();const select=dialog.querySelector('[data-language]');select.value=language==='python'?'python':'html';
  current={dialog,status:dialog.querySelector('[data-status]'),stop:dialog.querySelector('[data-stop]'),frame:null,timer:null};
  dialog.querySelector('[data-close]').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});current.stop.onclick=()=>stop();
  dialog.querySelector('[data-run]').onclick=async()=>{
   stop('');const run=current,token=crypto.randomUUID(),output=dialog.querySelector('[data-output]'),line=dialog.querySelector('[data-line]');output.textContent='';line.hidden=true;run.token=token;run.ready=false;run.stop.disabled=false;run.status.textContent=select.value==='python'?'Starting bundled Python…':'Running HTML preview…';
   const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.title='Isolated code preview';run.frame=frame;dialog.querySelector('[data-preview]').replaceChildren(frame);
   function result(data){if(current!==run||run.token!==token)return;if(data.type==='ready'){if(run.ready)return;run.ready=true;clearTimeout(run.timer);run.status.textContent='Running Python…';run.timer=setTimeout(()=>stop('Stopped after 10 seconds. Check loops or reduce the input.'),10000);return;}
    if(data.type==='console'){output.textContent=(output.textContent+data.output+'\n').slice(0,20000);return;}
    clearTimeout(run.timer);output.textContent=String(data.output||'').slice(0,20000)+(data.error?'\n'+String(data.error).slice(0,4000):'');run.status.textContent=data.error?'Program reported an error':'Finished';run.stop.disabled=true;
    const number=Number(data.line);if(Number.isInteger(number)&&number>0&&number<=source.split('\n').length){line.hidden=false;line.textContent='Go to error · line '+number;line.onclick=()=>{close();onLine(number);};}
   }
   run.receive=result;
   if(select.value==='python'){
    frame.hidden=true;run.abort=new AbortController();
    const bundled=!!window.OrbitDevice;
    run.timer=setTimeout(()=>stop(bundled?'Python could not start. Retry or update Android System WebView.':'Python download timed out. Check your connection and retry.'),bundled?45000:180000);
    try{
     const files=await runtimeFiles(run.abort.signal,text=>{if(current===run&&run.token===token&&run.frame&&!run.abort.signal.aborted)run.status.textContent=text;});
     if(current!==run||run.token!==token||!run.frame)return;
     const base=new URL('assets/runtime/python/',document.baseURI).href;
     const template=new TextDecoder().decode(files['runner.html']).replace("const base=new URL('./',location.href).href;",'const base='+JSON.stringify(base)+';');
     run.start=()=>frame.contentWindow.postMessage({type:'orbit-python-run',token,source,stdin:dialog.querySelector('[data-stdin]').value,files},'*',Object.values(files));
     run.status.textContent='Starting Python…';frame.srcdoc=template;
    }catch(error){if(current===run&&run.token===token&&run.frame&&!run.abort.signal.aborted){run.abort.abort();result({type:'result',error:error.message,line:0});}}
   }else{
    frame.setAttribute('sandbox','');
    frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; frame-src \'none\'; form-action \'none\'; base-uri \'none\'">'+source;
    try{
     if(!window.HTMLHint)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='assets/vendor/htmlhint.min.js';script.onload=resolve;script.onerror=()=>reject(Error('HTML checker could not load'));document.head.append(script);});
     if(current!==run||run.token!==token)return;
     const errors=(HTMLHint.HTMLHint||HTMLHint).verify(source,{'tag-pair':true,'attr-no-duplication':true,'id-unique':true,'spec-char-escape':false});
     result({type:'result',output:errors.length?errors.slice(0,30).map(e=>'Line '+e.line+', column '+e.col+': '+e.message).join('\n'):'HTML preview ready. Scripts and network access are disabled.',error:errors.length?'HTML validation found '+errors.length+' issue(s)':'',line:errors[0]?.line||0});
    }catch(error){result({type:'result',error:error.message,line:0});}

   }
  };
 }
 window.addEventListener('message',event=>{const run=current;if(!run?.frame||event.source!==run.frame.contentWindow)return;if(event.data?.channel==='orbit-python-frame-ready'){run.start?.();run.start=null;}if(event.data?.channel==='orbit-code-result'&&event.data.token===run.token)run.receive(event.data);});
 // Stop execution before an editor closes, locks or goes into the background.
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});window.addEventListener('orbit-code-close',close);window.addEventListener('orbit-android-pause',close);document.addEventListener('orbit-encryption-locked',close);
 return {open,close};
})();
