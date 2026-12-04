/* Code runs only on explicit Run. Never grant a preview the Orbit origin or bridge. */
window.OrbitCodeRunner=(()=>{
 let current=null;
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function stop(message='Stopped'){if(!current)return;clearTimeout(current.timer);current.frame?.remove();current.frame=null;current.stop.disabled=true;if(message)current.status.textContent=message;}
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
    frame.hidden=true;frame.src=new URL('assets/runtime/python/runner.html',document.baseURI).href;
    run.start=()=>frame.contentWindow.postMessage({type:'orbit-python-run',token,source,stdin:dialog.querySelector('[data-stdin]').value},'*');
    run.timer=setTimeout(()=>stop('Python could not start in 45 seconds. Retry or check Android System WebView.'),45000);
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
