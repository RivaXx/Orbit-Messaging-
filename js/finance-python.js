/* Trusted expense calculations only. User text is JSON data, never Python source. */
window.OrbitExpensePython={create(){
 let worker,url,boot,closed=false,sequence=0,rejectBoot,bootTimer;const waiting=new Map(),abort=new AbortController();
 function close(){if(closed)return;closed=true;clearTimeout(bootTimer);abort.abort();worker?.terminate();if(url)URL.revokeObjectURL(url);rejectBoot?.(Error('Expense calculator closed.'));for(const p of waiting.values()){clearTimeout(p.timer);p.reject(Error('Expense calculator closed.'))}waiting.clear();}
 async function start(progress){
  if(closed)throw Error('Reopen Expenses to restart the calculator.');
  if(!boot)boot=(async()=>{
   const [files,response]=await Promise.all([OrbitCodeRunner.runtimeFiles(abort.signal,progress),fetch('assets/finance/expenses.py?v=finance-261',{signal:abort.signal,credentials:'omit'})]);
   if(!response.ok)throw Error('The Python expense calculator could not load.');const source=await response.text();if(closed)throw Error('Expense calculator closed.');
   const base=new URL('assets/runtime/python/',document.baseURI).href;
   const text=new TextDecoder().decode(files['pyodide.js'])+'\n'+new TextDecoder().decode(files['pyodide.asm.js'])+'\n'+`let py;
    self.onmessage=async e=>{const m=e.data;try{
     if(m.type==='boot'){
      const files=m.files;self.fetch=async request=>{const u=typeof request==='string'?request:request.url||String(request),name=u.startsWith(${JSON.stringify(base)})?u.slice(${base.length}):'';if(!Object.prototype.hasOwnProperty.call(files,name))throw Error('Expense calculator networking is disabled.');return new Response(files[name],{headers:{'Content-Type':name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}})};
      py=await loadPyodide({indexURL:${JSON.stringify(base)},fullStdLib:false});py.runPython(m.source);postMessage({type:'ready'});return;
     }
     if(m.type==='calculate'&&py){py.globals.set('_orbit_expense_input',JSON.stringify(m.payload));const result=py.runPython('json.dumps(calculate(json.loads(_orbit_expense_input)))');py.globals.delete('_orbit_expense_input');postMessage({id:m.id,result:JSON.parse(result)});}
    }catch(error){postMessage({id:m.id,error:String(error.message||error).slice(0,1200)})}};`;
   url=URL.createObjectURL(new Blob([text],{type:'text/javascript'}));worker=new Worker(url);
   await new Promise((resolve,reject)=>{rejectBoot=reject;const timer=bootTimer=setTimeout(()=>{reject(Error('Python startup timed out. Check your connection, then reopen Expenses.'));close()},window.OrbitDevice?60000:180000);
    worker.onmessage=e=>{const m=e.data;if(m.type==='ready'){clearTimeout(timer);rejectBoot=null;resolve();return;}if(m.id==null&&m.error){clearTimeout(timer);reject(Error(m.error));close();return;}const p=waiting.get(m.id);if(p){waiting.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error)):p.resolve(m.result)}};
    worker.onerror=()=>{clearTimeout(timer);reject(Error('Python calculator unavailable. Reopen Expenses to retry.'));close()};
    const binary=Object.fromEntries(['pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'].map(name=>[name,files[name]]));worker.postMessage({type:'boot',source,files:binary},Object.values(binary));
   });
  })();return boot;
 }
 async function calculate(rows,visibleIds,progress=()=>{}){await start(progress);if(closed)throw Error('Expense calculator closed.');const id=++sequence;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{waiting.delete(id);reject(Error('Calculation timed out. Reopen Expenses and retry.'));close()},10000);waiting.set(id,{resolve,reject,timer});worker.postMessage({type:'calculate',id,payload:{rows,visible_ids:visibleIds}})});}
 return {calculate,close};
}};
