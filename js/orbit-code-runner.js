/* Code runs only on explicit Run. Never grant a preview the Orbit origin or bridge. */
window.OrbitCodeRunner=(()=>{
 let current=null;
 const runtimeHashes={
  'runner.html':'c3aed5a4f4ec89621ae37564d3e71160ce9a61f038bd222746002591fe088791',
  'orbit_tkinter.py':'024b38a7126b6aa31078722fcb4ea30a6a633ef280bb1851ecbf0f910489b2dd',
  'gui.js':'f02cbe0000c0bdce1900cfc49c209aa68848f599a8374d0cc232d6e0c0673242',
  'pyodide.js':'b4cb23a53aba19c221659b9fb40a2f18281d685691dc06647fb0afd0681baf98',
  'pyodide.asm.js':'6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51',
  'pyodide.asm.wasm':'a50dd1843f805a0b7c45b61037ee0d7b26dfe85efe0e18ef95a34ad24e401f5f',
  'python_stdlib.zip':'16611534726e5d8ac2bd8f926410b2dcb8d6f49aa24913463533b457a2115c16',
  'pyodide-lock.json':'9c45b916001a750f4102fc287494f3eab215909c7535c626a20db80fd6333e2c'
 };
 async function runtimeFiles(signal,progress){
  let cache=null;try{if(!window.OrbitDevice&&window.caches)cache=await caches.open('python-runtime-files-v1');}catch(_){}
  let loaded=0,completed=0,last=0;
  const update=(size,done=false)=>{loaded+=size;if(done)completed++;if(done||Date.now()-last>200){last=Date.now();progress('Preparing Python · '+completed+'/'+Object.keys(runtimeHashes).length+' files · '+(loaded/1048576).toFixed(1)+' MB');}};
  async function checked(name,bytes){
   if(/\.(html|js|json|py)$/.test(name))bytes=new TextEncoder().encode(new TextDecoder().decode(bytes).replace(/\r\n/g,'\n')).buffer;
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   return digest===runtimeHashes[name]?bytes:null;
  }
  return Object.fromEntries(await Promise.all(Object.keys(runtimeHashes).map(async name=>{
   const url=new URL('assets/runtime/python/'+name,window.OrbitCodeAssetBase||document.baseURI);url.searchParams.set('integrity',runtimeHashes[name].slice(0,16));
   const saved=await cache?.match(url.href).catch(()=>null);if(saved){const bytes=await checked(name,await saved.arrayBuffer());if(bytes){update(bytes.byteLength,true);return[name,bytes];}await cache.delete(url.href);}
   const response=await fetch(url.href,{signal,credentials:'omit'});if(!response.ok)throw Error('Could not load Python file: '+name);
   let bytes;const reader=response.body?.getReader();if(reader){const chunks=[];let size=0;while(true){const part=await reader.read();if(part.done)break;chunks.push(part.value);size+=part.value.length;update(part.value.length);}const joined=new Uint8Array(size);let offset=0;for(const chunk of chunks){joined.set(chunk,offset);offset+=chunk.length;}bytes=joined.buffer;}else{bytes=await response.arrayBuffer();update(bytes.byteLength);}
   bytes=await checked(name,bytes);if(!bytes)throw Error('Python file verification failed. Reload Orbit and retry.');
   if(cache)await cache.put(url.href,new Response(bytes)).catch(()=>{});update(0,true);return[name,bytes];
  })));
 }
 function stop(message='Stopped'){if(!current)return;clearTimeout(current.timer);current.abort?.abort();current.frame?.remove();current.frame=null;current.stop.disabled=true;if(message)current.status.textContent=message;}
 function close(){stop('');current?.dialog.remove();current=null;}
 function htmlDocument(source){return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; connect-src \'none\'; worker-src \'none\'; frame-src \'none\'; object-src \'none\'; form-action \'none\'; base-uri \'none\'">'+source;}
 async function browserWorkspace(source,language,stdin){
  const target=window.OrbitDevice?null:window.open('about:blank','_blank');if(target)target.opener=null;
  try{
  const project=JSON.stringify({source,language,stdin});if(new TextEncoder().encode(project).length>5500000)throw Error('Code exceeds the 5 MB limit.');
  let bytes=new TextEncoder().encode(project),mode='raw';
  if(typeof CompressionStream!=='undefined'){bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());mode='gz';}
  if(bytes.length>120000)throw Error('This code is too large to transfer to a browser. Use Run full screen in Orbit.');
  const encoded=btoa(Array.from(bytes,b=>String.fromCharCode(b)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const url=new URL('https://orbit-messaging.vercel.app/code-output.html');url.hash=mode+'.'+encoded;
  if(window.OrbitDevice)await OrbitDevice('openCodeOutput',{url:url.href});
  else if(target)target.location.href=url.href;else throw Error('Allow Orbit to open a browser tab and try again.');
  }catch(error){target?.close();throw error;}
 }
 function open({source,language,onLine,standalone=false,outputOnly=false}){
  const originalSource=source;
  close();const dialog=document.createElement('dialog');dialog.className='orbit-code-runner';
  dialog.innerHTML='<header><div><strong>Code workspace</strong><p>On this device · HTML / Python / JavaScript / CSS / JSON</p></div><button data-expand aria-label="Toggle full-screen code runner">⛶</button><button data-close aria-label="Close code runner">✕</button></header><div class="code-run-controls"><label>Language<select data-language><option value="html">HTML preview</option><option value="python">Python</option><option value="javascript">JavaScript console</option><option value="css">CSS preview</option><option value="json">JSON check</option></select></label><button data-run>Run full screen</button><button data-stop disabled>Stop</button><button data-browser>Run in browser</button></div><details><summary>Python input (stdin)</summary><textarea data-stdin rows="3" maxlength="20000" aria-label="Python standard input" placeholder="One input per line"></textarea></details><p data-status role="status">Ready. Python standard library and common Tkinter widgets are available. Desktop extensions and Android APIs are unavailable.</p><button data-line hidden></button><pre data-output aria-label="Program output"></pre><div data-preview></div>';
  document.body.append(dialog);dialog.showModal();const select=dialog.querySelector('[data-language]');select.value=['python','javascript','css','json'].includes(language)?language:'html';
  function explain(){
   dialog.querySelector('[data-stdin]').closest('details').hidden=select.value!=='python';
   dialog.querySelector('[data-status]').textContent=({
    html:'Self-contained HTML, CSS and scripts run here. Remote resources and local file links are blocked.',
    python:'Bundled Python with standard library and common Tkinter widgets. Add input above if your program uses input().',
    javascript:'JavaScript console · use console.log for output. For DOM or animations, embed the script in HTML.',
    css:'Styles are applied to sample headings, a card, a list and controls.',
    json:'Validate JSON without changing any values.'
   })[select.value];
  }
  select.onchange=explain;explain();
  const sourcePanel=document.createElement('details');sourcePanel.className='code-run-draft';sourcePanel.innerHTML='<summary>Source · run draft</summary><div class="code-run-source"><pre data-numbers aria-hidden="true"></pre><textarea spellcheck="false" aria-label="Code source"></textarea></div>';
  dialog.querySelector('.code-run-controls').after(sourcePanel);const sourceEditor=sourcePanel.querySelector('textarea'),numbers=sourcePanel.querySelector('[data-numbers]');sourceEditor.value=source;
  function numberLines(){numbers.textContent=Array.from({length:Math.min(100000,sourceEditor.value.split('\n').length)},(_,i)=>i+1).join('\n');}numberLines();let numberTimer;sourceEditor.oninput=()=>{clearTimeout(numberTimer);numberTimer=setTimeout(numberLines,120);};sourceEditor.onscroll=()=>numbers.scrollTop=sourceEditor.scrollTop;
  const exit=document.createElement('button');exit.type='button';exit.className='code-output-exit';exit.textContent='×';exit.setAttribute('aria-label','Back to code workspace');exit.hidden=true;dialog.append(exit);exit.onclick=()=>{dialog.classList.remove('is-output-only');exit.hidden=true;};
  if(standalone)exit.remove();
  current={dialog,status:dialog.querySelector('[data-status]'),stop:dialog.querySelector('[data-stop]'),frame:null,timer:null};
  dialog.querySelector('[data-close]').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});current.stop.onclick=()=>stop();
  dialog.querySelector('[data-expand]').onclick=()=>{const expanded=dialog.classList.toggle('is-expanded');dialog.querySelector('[data-expand]').setAttribute('aria-pressed',String(expanded));};
  dialog.querySelector('[data-browser]').title='Run the result in your browser. Code stays in the URL fragment and is removed from browser history after loading.';
  dialog.querySelector('[data-browser]').onclick=async()=>{const button=dialog.querySelector('[data-browser]');button.disabled=true;try{await browserWorkspace(sourceEditor.value,select.value,dialog.querySelector('[data-stdin]').value);}catch(error){if(current?.dialog===dialog)current.status.textContent=error.message;}finally{button.disabled=false;}};
  dialog.querySelector('[data-run]').onclick=async()=>{
   source=sourceEditor.value;dialog.querySelector('[data-continue]')?.remove();
   const domScript=select.value==='javascript'&&/\b(?:document|window)\s*\.|\brequestAnimationFrame\s*\(/.test(source);
   const markup=domScript?'<body><script>'+source.replace(/<\/script/gi,'<\\/script')+'<\/script></body>':source;
   if(window.OrbitDevice&&!standalone&&(select.value==='html'||domScript)){
    const run=current,button=dialog.querySelector('[data-run]');if(button.disabled)return;
    button.disabled=true;run.status.textContent='Opening isolated HTML preview…';
    try{await OrbitDevice('runHtmlOutput',{html:htmlDocument(markup)});if(current===run)close();return;}
    catch(error){if(current!==run)return;run.status.textContent='Using in-app preview…';}
    finally{button.disabled=false;}
   }
   dialog.classList.remove('is-console-output');dialog.classList.add('is-expanded','is-output-only');exit.hidden=false;
   stop('');const run=current,token=crypto.randomUUID(),output=dialog.querySelector('[data-output]'),line=dialog.querySelector('[data-line]');output.textContent='';line.hidden=true;run.token=token;run.ready=false;run.stop.disabled=false;run.status.textContent=select.value==='python'?'Starting bundled Python…':'Running HTML preview…';
   const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.title='Isolated code preview';run.frame=frame;dialog.querySelector('[data-preview]').replaceChildren(frame);
   function result(data){if(current!==run||run.token!==token)return;if(data.type==='gui'){clearTimeout(run.timer);frame.hidden=false;run.stop.disabled=false;run.status.textContent='Python GUI running · Stop to close';return;}
    if(data.type==='busy'){clearTimeout(run.timer);run.timer=setTimeout(()=>stop('Stopped after 10 seconds. Check loops or reduce the input.'),10000);return;}
    if(data.type==='ready'){if(run.ready)return;run.ready=true;clearTimeout(run.timer);run.status.textContent='Running Python…';run.timer=setTimeout(()=>stop('Stopped after 10 seconds. Check loops or reduce the input.'),10000);return;}
    if(data.type==='console'){output.textContent=(output.textContent+data.output+'\n').slice(0,20000);return;}
    if(data.error){dialog.classList.remove('is-output-only');exit.hidden=true;}
    if(!domScript&&!data.gui&&!data.error&&['python','javascript','json'].includes(select.value))dialog.classList.add('is-console-output');
    clearTimeout(run.timer);output.textContent=String(data.output||'').slice(0,20000)+(data.error?'\n'+String(data.error).slice(0,4000):'');run.status.textContent=data.error?'Program reported an error':data.gui?'Python GUI running · Stop to close':'Finished';run.stop.disabled=!data.gui;
    const number=Number(data.line);if(Number.isInteger(number)&&number>0&&number<=source.split('\n').length){line.hidden=false;line.textContent='Go to error · line '+number;line.onclick=()=>{if(!standalone&&source===originalSource&&typeof onLine==='function'){close();onLine(number);return;}sourcePanel.open=true;const start=source.split('\n').slice(0,number-1).join('\n').length+(number>1?1:0);sourceEditor.focus();sourceEditor.setSelectionRange(start,source.indexOf('\n',start)<0?source.length:source.indexOf('\n',start));sourceEditor.scrollTop=(number-1)*22;};}
   }
   run.receive=result;
   if(select.value==='json'){
    frame.hidden=true;
    try{JSON.parse(source);result({output:'Valid JSON\n\n'+source});}
    catch(e){const pos=/position (\d+)/.exec(e.message);result({error:e.message,line:pos?source.slice(0,Number(pos[1])).split('\n').length:0});}
    return;
   }
   if(select.value==='css'){
    frame.srcdoc=htmlDocument('<style>'+source.replace(/<\/style/gi,'<\\/style')+'</style><main class="container"><h1>Heading</h1><section class="card"><h2>Card title</h2><p>Paragraph with a <a href="#">link</a>.</p><button class="btn">Button</button><input placeholder="Text field"><ul><li>List item</li></ul></section></main>');
    result({output:'Preview using sample markup.'});return;
   }
   if(select.value==='javascript'&&!domScript){
    frame.hidden=true;run.status.textContent='Running JavaScript…';
    run.timer=setTimeout(()=>{stop('Stopped after 10 seconds. Check loops or reduce the input.');dialog.classList.remove('is-output-only');exit.hidden=true;},10000);
    const program=JSON.stringify(source).replace(/</g,'\\u003c');
    frame.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\';script-src \'unsafe-inline\' blob:;worker-src blob:;connect-src \'none\'"><script>('+
    function(source,token){
     const worker=new Worker(URL.createObjectURL(new Blob([
      'const report=postMessage.bind(self);let out="";for(const k of ["log","warn","info","error","debug"])console[k]=(...args)=>{if(out.length<20000)out+=args.map(x=>{try{return typeof x==="object"?JSON.stringify(x):String(x)}catch{return String(x)}}).join(" ")+"\\n"};\n',
      source,'\n;report({output:out||"Finished without console output."})'
     ],{type:'text/javascript'})));
     const finish=data=>{worker.terminate();parent.postMessage({channel:'orbit-code-result',token,type:'result',output:String(data.output||'').slice(0,20000),error:data.error,line:data.line},'*');};
     worker.onmessage=e=>finish(e.data||{});worker.onerror=e=>finish({error:e.message,line:Math.max(1,e.lineno-1)});
     window.addEventListener('pagehide',()=>worker.terminate());
    }.toString()+')('+program+','+JSON.stringify(token)+')<\/script>';return;
   }
   if(select.value==='python'){
    frame.hidden=true;run.abort=new AbortController();
    const bundled=!!window.OrbitDevice;
    run.timer=setTimeout(()=>stop(bundled?'Python could not start. Retry or update Android System WebView.':'Python download timed out. Check your connection and retry.'),bundled?45000:180000);
    try{
     const files=await runtimeFiles(run.abort.signal,text=>{if(current===run&&run.token===token&&run.frame&&!run.abort.signal.aborted)run.status.textContent=text;});
     if(current!==run||run.token!==token||!run.frame)return;
     const base=new URL('assets/runtime/python/',window.OrbitCodeAssetBase||document.baseURI).href;
     const template=new TextDecoder().decode(files['runner.html']).replace('/* ORBIT_GUI_RENDERER */',new TextDecoder().decode(files['gui.js'])).replace("const base=new URL('./',location.href).href;",'const base='+JSON.stringify(base)+';');
     run.start=()=>frame.contentWindow.postMessage({type:'orbit-python-run',token,source,stdin:dialog.querySelector('[data-stdin]').value,files},'*',Object.values(files));
     run.status.textContent='Starting Python…';frame.srcdoc=template;
    }catch(error){if(current===run&&run.token===token&&run.frame&&!run.abort.signal.aborted){run.abort.abort();result({type:'result',error:error.message,line:0});}}
   }else{
    frame.setAttribute('sandbox','allow-scripts');
    frame.srcdoc=htmlDocument(markup);
    result({type:'result',output:'HTML running in an isolated preview. Network and Orbit access are unavailable.'});
    // Advisory diagnostics are available after leaving full-screen. Never interrupt rendering.
    try{
     if(!window.HTMLHint)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('assets/vendor/htmlhint.min.js',window.OrbitCodeAssetBase||document.baseURI).href;script.onload=resolve;script.onerror=reject;document.head.append(script);});
     if(current!==run||run.token!==token)return;
     const warnings=(HTMLHint.HTMLHint||HTMLHint).verify(source,{'tag-pair':true,'attr-no-duplication':true,'id-unique':true,'spec-char-escape':false});
     if(warnings.length){
      output.textContent=warnings.slice(0,30).map(e=>'Line '+e.line+' · '+e.message).join('\n');
      line.hidden=false;line.textContent='Review line '+warnings[0].line;
      line.onclick=()=>{if(onLine&&source===originalSource){close();onLine(warnings[0].line);}else{sourcePanel.open=true;sourceEditor.focus();}};
     }
    }catch(_){/* Optional checker may be offline. */}

   }
  };
 }
 window.addEventListener('message',event=>{const run=current;if(!run?.frame||event.source!==run.frame.contentWindow)return;if(event.data?.channel==='orbit-python-frame-ready'){run.start?.();run.start=null;}if(event.data?.channel==='orbit-code-result'&&event.data.token===run.token)run.receive(event.data);});
 // Stop execution before an editor closes, locks or goes into the background.
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});window.addEventListener('orbit-code-close',close);window.addEventListener('orbit-android-pause',close);document.addEventListener('orbit-encryption-locked',close);
 return {open,close,htmlDocument,runtimeFiles};
})();
