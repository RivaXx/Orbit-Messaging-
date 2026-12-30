/* Code text stays in the original textarea. Only visible lines are highlighted. */
window.OrbitNoteCode=(()=>{
 const escape=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const extensions={powershell:'ps1',dos:'bat',dart:'dart',elixir:'ex',erlang:'erl',matlab:'m',latex:'tex',julia:'jl',haskell:'hs',arduino:'ino',fsharp:'fs',clojure:'clj',fortran:'f90',x86asm:'asm',verilog:'v',vhdl:'vhd',ocaml:'ml',xml:'html',javascript:'js',typescript:'ts',python:'py',vbscript:'bas',vbnet:'vb',csharp:'cs',bash:'sh',shell:'sh',markdown:'md',plaintext:'txt',ruby:'rb',rust:'rs',kotlin:'kt',perl:'pl',yaml:'yaml',objectivec:'m','php-template':'php','python-repl':'py',makefile:'mk',wasm:'wat'};
 function detect(text){
  const s=text.slice(0,12000).trim();
  if(/^<(?:!doctype\s+html|html\b|head\b|body\b)/i.test(s))return 'xml';
  if(!s||/^\s*[-*] \[[ xX]\] /m.test(s))return null;
  const f=s.match(/^\x60{3}(\w+)/);if(f){const l=({html:'xml',js:'javascript',py:'python',vba:'vbscript'})[f[1]]||f[1];if(window.hljs?.getLanguage(l))return l;}
  if(/^(?:[\s\S]{0,160}\n)?\s*<!doctype\s+html\b/i.test(s))return 'xml';
  if(/^<\?php/i.test(s))return 'php';
  if(/^(?:<!--[\s\S]*?-->\s*)*<(?:!doctype\s+html|\?xml|[a-z][\w:-]*(?:\s|\/?>))/i.test(s))return 'xml';
  if(/^\s*(?:(?:Public |Private )?Sub \w+|End (Sub|Function)|Dim \w+ As |Option Explicit)/im.test(s))return 'vbscript';
  if(/^\s*(?:import ['"](?:package:|dart:)|void main\(\)\s*(?:async\s*)?\{)/m.test(s)&&!/System\.out|#include/.test(s))return 'dart';
  if(/^\s*(?:fun main\(|package \w+\s*\n.*fun |val \w+\s*=)/m.test(s))return 'kotlin';
  if(/^\s*(?:fn main\(|use std::|pub fn )/m.test(s))return 'rust';
  if(/^package main\b/m.test(s))return 'go';
  if(/^(?:using System;|.*Console\.WriteLine\()/m.test(s))return 'csharp';
  if(/^\s*(?:void setup\(\)|void loop\(\))/m.test(s))return 'arduino';
  if(/^(?:Write-Host|Get-ChildItem|Set-Location|Write-Output)\s/im.test(s))return 'powershell';
  if(/^#!.*\b(?:ba|z)?sh\b/.test(s))return 'bash';
  if(/^FROM \S+\n(?:RUN|WORKDIR|COPY|ENV)/m.test(s))return 'dockerfile';
  if(/^\\documentclass/.test(s))return 'latex';
  if(/^#include\s*[<"]/m.test(s))return /iostream|std::/.test(s)?'cpp':'c';
  if(/System\.out|static void main\(String|import java\./.test(s))return 'java';
  if(/^(?:interface \w+|type \w+ = |(?:const|let) \w+\s*:\s*\w+)/m.test(s))return 'typescript';
  if(/^\s*(?:(?:export\s+)?(?:async\s+)?function\s+\w+\s*\(|(?:const|let|var)\s+\w+\s*=|console\.\w+\(|document\.|import .* from ['"])/m.test(s))return 'javascript';
  if(/^\s*(?:async def |def \w+\(|from [\w.]+ import |import [\w.]+|print\s*\(|(?:for .+ in .+|if .+|while .+):\s*$)/m.test(s))return 'python';
  if(/^(?:SELECT\s+.+\s+FROM|CREATE TABLE|INSERT INTO|UPDATE \w+ SET|DELETE FROM)\b/im.test(s))return 'sql';
  if(/^[.#:@\w-][^{}\n]*\{\s*[\w-]+\s*:/.test(s))return 'css';
  if(/^[{\[]/.test(s))try{JSON.parse(text);return 'json';}catch(_){if(/^\{\s*"[^"]+"\s*:/.test(s))return 'json';}
  if(!/[{};<>]/.test(s))return null;
  const match=window.hljs?.highlightAuto(s,['python','cpp','java','javascript','css','xml','sql','php','swift','ruby','kotlin','vbscript','typescript']);return match?.relevance>=8?match.language:null;
 }
 function suggested(source,lang,title=''){
  const ext=lang==='xml'&&/^\s*<svg\b/i.test(source)?'svg':lang==='xml'&&/^\s*<\?xml/i.test(source)?'xml':extensions[lang]||lang||'txt';
  const topic=title.trim()||source.match(/<(?:title|h1)\b[^>]*>([^<]+)/i)?.[1]||source.match(/^\s*(?:def|class|function|Sub)\s+(\w+)/mi)?.[1]||(ext==='html'?'index':'main');
  return (topic.replace(/\.[a-z0-9]{1,8}$/i,'').replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,80)||'main')+'.'+ext;
 }
 async function saveSource(source,name){
  const blob=new Blob([source],{type:'application/octet-stream'});
  if(window.OrbitDevice){
   const id=await OrbitDevice('startFileExport',{size:blob.size});
   try{
    for(let offset=0;offset<blob.size;offset+=49152){
     const bytes=new Uint8Array(await blob.slice(offset,offset+49152).arrayBuffer());
     await OrbitDevice('writeStickerShare',{id,offset,data:btoa(String.fromCharCode(...bytes))});
    }
    await OrbitDevice('finishFileExport',{id,name});
   }catch(e){await OrbitDevice('cancelStickerShare',{id}).catch(()=>{});throw e;}
  }else if(window.showSaveFilePicker){
   const handle=await window.showSaveFilePicker({suggestedName:name});
   const out=await handle.createWritable();await out.write(blob);await out.close();
  }else{
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
 }
 function formatJSON(source){JSON.parse(source);let output='',depth=0,quoted=false,escaped=false;const clean=source.trim();for(let i=0;i<clean.length;i++){const char=clean[i];if(quoted){output+=char;if(escaped)escaped=false;else if(char==='\\')escaped=true;else if(char==='"')quoted=false;continue;}if(char==='"'){quoted=true;output+=char;}else if(char==='{'||char==='['){output+=char;depth++;if(depth>200)throw Error('JSON is too deeply nested to format safely.');if(!/^[ \r\n\t]*[}\]]/.test(clean.slice(i+1)))output+='\n'+'  '.repeat(depth);}else if(char==='}'||char===']'){depth--;if(!/[{[]\s*$/.test(output))output+='\n'+'  '.repeat(depth);output+=char;}else if(char===',')output+=',\n'+'  '.repeat(depth);else if(char===':')output+=': ';else if(!/\s/.test(char))output+=char;}return output;}
 let library;async function ensureHighlight(){if(window.hljs?.getLanguage('vbscript'))return;library ||= (async()=>{for(const src of ['assets/vendor/highlight.min.js','assets/vendor/highlight-vbscript.min.js','assets/vendor/notes-languages.min.js'])await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(Error('Code colors could not load'));document.head.append(script);});})();return library;}
 async function bind(input){if(!window.hljs?.getLanguage('vbscript'))try{await ensureHighlight();}catch(_){library=null;}if(!input||input.dataset.codeBound)return;input.dataset.codeBound='true';const wrap=document.createElement('div');wrap.className='note-code-wrap';input.before(wrap);wrap.append(input);const gutter=document.createElement('pre');gutter.className='note-code-gutter';gutter.setAttribute('aria-hidden','true');wrap.prepend(gutter);const paint=document.createElement('pre');paint.className='note-code-paint hljs';paint.setAttribute('aria-hidden','true');wrap.prepend(paint);const tools=document.createElement('div');tools.className='note-code-tools';tools.innerHTML='<span data-language></span><select data-code-language aria-label="Code language"><option value="">Auto-detect</option></select><button type="button" data-code-plain>Plain text</button><button type="button" data-code-format>Format JSON</button><button type="button" data-code-expand aria-pressed="false">Expand</button><button type="button" data-code-run>Run</button><label class="code-goto">Line <input data-code-line type="number" min="1" value="1" aria-label="Go to line number"></label><button type="button" data-code-go>Go</button><span data-code-position></span>';wrap.before(tools);let language=null,forced=null,plain=false,manual=false,timer;let lastValue=null,lines=[],offsets=[],revision=0,painted=null,frame=0,wasActive=false,detected=null,detectionPrefix=null;
 function render(){if(!language||input.hidden){paint.hidden=true;gutter.hidden=true;return;}paint.hidden=false;gutter.hidden=false;if(lastValue!==input.value){lastValue=input.value;lines=lastValue.split('\n');let at=0;offsets=lines.map(line=>{const start=at;at+=line.length+1;return start;});revision++;}if(soft){
   paint.style.width=Math.max(1,input.clientWidth-(soft?10:56))+'px';
   if(painted!=='wrap:'+revision+language){
    painted='wrap:'+revision+language;
    let text;
    try{text=lastValue.length<200000?window.hljs.highlight(lastValue,{language,ignoreIllegals:true}).value:escape(lastValue);}catch(_){text=escape(lastValue);}
    paint.innerHTML=text+'\n';
   }
   paint.style.transform='translateY('+(-input.scrollTop)+'px)';
   gutter.hidden=true;return;
  }
  paint.style.width='';
  const first=Math.max(0,Math.floor(input.scrollTop/lh)-1),count=Math.min(120,Math.ceil(input.clientHeight/lh)+4);const key=revision+':'+first+':'+count+':'+language;const fragment=lines.slice(first,first+count).join('\n');gutter.textContent=Array.from({length:Math.min(count,lines.length-first)},(_,i)=>String(first+i+1)).join('\n');gutter.style.transform='translateY('+(first*lh-input.scrollTop)+'px)';if(key!==painted){painted=key;try{paint.innerHTML=window.hljs.highlight(fragment,{language,ignoreIllegals:true}).value+'\n';}catch(_){paint.innerHTML=escape(fragment)+'\n';}}paint.style.transform='translate('+(-input.scrollLeft)+'px,'+(first*lh-input.scrollTop)+'px)';}
 function refresh(){const prefix=input.value.slice(0,12000);if(prefix!==detectionPrefix){detected=detect(input.value);detectionPrefix=prefix;}const next=plain?null:forced||detected||(manual?'plaintext':null);const previous=language;language=next;document.getElementById('modal-note').dataset.codeEditor=next?'true':'false';wrap.classList.toggle('is-code',!!next);tools.hidden=!next;input.wrap=next&&!soft?'off':'soft';input.spellcheck=false;tools.querySelector('[data-language]').textContent=next==='vbscript'?'VBA / Visual Basic':next==='xml'?'HTML / XML':next||'';tools.querySelector('[data-code-format]').hidden=next!=='json';runButton.hidden=false;const modal=document.getElementById('modal-note');if(!next&&modal.classList.contains('note-code-expanded'))modal.classList.remove('note-code-expanded');if(next&&!previous&&modal.classList.contains('active')){modal.classList.add('note-code-expanded');tools.querySelector('[data-code-expand]').textContent='Collapse';tools.querySelector('[data-code-expand]').setAttribute('aria-pressed','true');}render();position();}

 function goToLine(number){const list=input.value.split('\n');const line=Math.max(1,Math.min(list.length,Math.floor(Number(number)||1)));let offset=0;for(let i=0;i<line-1;i++)offset+=list[i].length+1;input.focus();input.setSelectionRange(offset,offset+list[line-1].length);reveal(offset,line-1);render();position();}
 function position(){if(!language)return;if(lastValue!==input.value)render();const cursor=input.selectionStart;let lo=0,hi=offsets.length;while(lo+1<hi){const mid=(lo+hi)>>1;if(offsets[mid]<=cursor)lo=mid;else hi=mid;}tools.querySelector('[data-code-position]').textContent='Ln '+(lo+1)+', Col '+(cursor-(offsets[lo]||0)+1);}

 tools.querySelector('[data-code-expand]').onclick=()=>{const modal=document.getElementById('modal-note'),active=modal.classList.toggle('note-code-expanded');tools.querySelector('[data-code-expand]').textContent=active?'Collapse':'Expand';tools.querySelector('[data-code-expand]').setAttribute('aria-pressed',String(active));requestAnimationFrame(render);};
 tools.querySelector('[data-code-go]').onclick=()=>goToLine(tools.querySelector('[data-code-line]').value);
 const row=document.createElement('div');row.className='code-actions';
 row.innerHTML='<button type="button" data-save>Save as</button><button type="button" data-find>Find</button><button type="button" data-wrap aria-pressed="false">Wrap</button><button type="button" data-minus aria-label="Zoom out">A−</button><button type="button" data-plus aria-label="Zoom in">A+</button>';
 const find=document.createElement('div');find.hidden=true;find.className='code-find';
 find.innerHTML='<input type="search" aria-label="Find in code" placeholder="Find in code"><span role="status"></span><button type="button" aria-label="Previous match">↑</button><button type="button" aria-label="Next match">↓</button><button type="button" aria-label="Close search">×</button>';
 const ribbon=document.createElement('div');ribbon.className='code-ribbon';
 const runButton=tools.querySelector('[data-code-run]');
 row.prepend(runButton);ribbon.append(...tools.childNodes);tools.append(row,ribbon,find);
 let font=15,lh=24,soft=false;
 let pinch=0,startSize=0;
 const distance=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
 input.addEventListener('touchstart',e=>{
  if(language&&e.touches.length===2){pinch=distance(e);startSize=font;e.preventDefault();}
 },{passive:false});
 input.addEventListener('touchmove',e=>{
  if(!pinch||e.touches.length!==2)return;
  e.preventDefault();const n=Math.round(startSize*distance(e)/pinch);
  if(n!==font)resize(n);
 },{passive:false});
 for(const event of ['touchend','touchcancel'])input.addEventListener(event,()=>{pinch=0;});
 function reveal(offset,line){
  const probe=document.createElement('span');probe.textContent=input.value.slice(0,offset)+'\u200b';
  probe.className='code-measure';probe.style.width=Math.max(1,input.clientWidth-(soft?10:56))+'px';
  if(!soft)probe.textContent=probe.textContent.slice(probe.textContent.lastIndexOf('\n')+1);
  wrap.append(probe);
  input.scrollTop=soft?Math.max(0,probe.offsetHeight-lh*3):Math.max(0,(line-2)*lh);
  input.scrollLeft=soft?0:Math.max(0,probe.scrollWidth-input.clientWidth+90);
  probe.remove();render();
 }
 function resize(n){
  const top=input.scrollTop/lh,left=input.scrollLeft/font;
  font=Math.max(10,Math.min(32,n));lh=Math.round(font*1.6);
  wrap.style.setProperty('--code-size',font+'px');wrap.style.setProperty('--code-height',lh+'px');
  painted=null;input.scrollTop=top*lh;input.scrollLeft=left*font;render();
 }
 row.querySelector('[data-minus]').onclick=()=>resize(font-1);
 row.querySelector('[data-plus]').onclick=()=>resize(font+1);
 row.querySelector('[data-wrap]').onclick=e=>{
  soft=!soft;e.currentTarget.setAttribute('aria-pressed',String(soft));wrap.classList.toggle('code-soft',soft);refresh();resize(font);
 };
 const query=find.querySelector('input'),counter=find.querySelector('span');
 function search(direction=0){
  if(!query.value){counter.textContent='';return;}
  const re=new RegExp(query.value.replace(/[.*+?^$()|[\]\\]/g,'\\$&'),'giu');
  let m,total=0,chosen=-1,index=0,first,last;
  while((m=re.exec(input.value))){
   if(!total)first=m.index;last=m.index;total++;
   if(direction<0?m.index<input.selectionStart:chosen<0&&m.index>=(direction?input.selectionEnd:0)){chosen=m.index;index=total;}
  }
  if(!total){counter.textContent='0 results';return;}
  if(chosen<0){chosen=direction<0?last:first;index=direction<0?total:1;}
  counter.textContent=index+'/'+total;
  input.setSelectionRange(chosen,chosen+query.value.length);
  if(direction)input.focus({preventScroll:true});
  reveal(chosen,input.value.slice(0,chosen).split('\n').length-1);position();
 }
 row.querySelector('[data-find]').onclick=()=>{find.hidden=!find.hidden;if(!find.hidden){query.focus();query.select();}};
 const [prev,next,hide]=find.querySelectorAll('button');
 prev.onclick=()=>search(-1);next.onclick=()=>search(1);hide.onclick=()=>{find.hidden=true;input.focus();};
 query.oninput=()=>search();query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search(e.shiftKey?-1:1);}if(e.key==='Escape'){e.stopPropagation();hide.click();}};
 input.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='f'&&language){e.preventDefault();find.hidden=false;query.focus();query.select();}});
 row.querySelector('[data-save]').onclick=()=>{
  const modal=document.createElement('dialog');modal.className='code-save';
  modal.innerHTML='<form><strong>Save a copy</strong><label>File name<input required maxlength="140"></label><label>File extension<select></select></label><small>Changing the extension keeps your original text.</small><p role="status"></p><button type="button">Cancel</button><button type="submit">Save as</button></form>';
  const name=modal.querySelector('input'),ext=modal.querySelector('select');
  name.value=suggested(input.value,forced||detect(input.value)||language,document.getElementById('note-title-inp')?.value);
  for(const x of new Set([name.value.split('.').pop(),'txt','html','htm','css','js','mjs','ts','py','json','svg','xml','csv','sql','md',...Object.values(extensions)]))ext.add(new Option('.'+x,x));
  ext.onchange=()=>name.value=name.value.replace(/\.[^.]*$/,'')+'.'+ext.value;
  modal.querySelector('button').onclick=()=>modal.close();
  modal.onclose=()=>modal.remove();document.body.append(modal);modal.showModal();
  modal.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const button=modal.querySelector('[type=submit]');button.disabled=true;
   try{
    const filename=name.value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
    if(!filename||/^\.+$/.test(filename)||!input.value)throw Error('Enter a filename and some code first.');
    await saveSource(input.value,filename);modal.close();
   }catch(err){if(err.name!=='AbortError')modal.querySelector('p').textContent=err.message;}
   finally{button.disabled=false;}
  };
 };
 runButton.onclick=()=>{
  clearTimeout(timer);refresh();
  const fenced=input.value.match(/^\s*\x60{3}[\w+#.-]*[ \t]*\n([\s\S]*?)\n\x60{3}\s*$/);
  const source=fenced?fenced[1]:input.value;
  const lang=forced||detect(input.value)||detect(source)||language;
  if(!['xml','python','javascript','css','json'].includes(lang)){
   const message='Local run supports HTML, JavaScript, CSS, JSON and Python. Use Save as for '+lang+' or select the correct language.';
   if(window.showToast)window.showToast(message,'info');else alert(message);return;
  }
  window.OrbitCodeRunner.open({source,language:lang,onLine:n=>goToLine(n+(fenced?1:0))});
 };
 input.addEventListener('keyup',position);input.addEventListener('click',position);input.addEventListener('input',position);
const selector=tools.querySelector('[data-code-language]');for(const name of window.hljs?.listLanguages()||[]){const option=document.createElement('option');option.value=name;option.textContent=name==='vbscript'?'VBA / Visual Basic':name;selector.append(option);}selector.onchange=()=>{forced=selector.value||null;plain=false;manual=true;refresh();};
 const enterCode=document.createElement('button');enterCode.type='button';enterCode.textContent='Code';enterCode.title='Code language and highlighting';enterCode.setAttribute('aria-label','Code language and highlighting');document.getElementById('note-format')?.append(enterCode);enterCode.onclick=()=>{plain=false;manual=true;forced=null;selector.value='';refresh();selector.focus();};
 tools.querySelector('[data-code-plain]').onclick=()=>{plain=true;refresh();};tools.querySelector('[data-code-format]').onclick=()=>{try{const value=formatJSON(input.value);input.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertReplacementText',bubbles:true,cancelable:true}));input.setRangeText(value,0,input.value.length,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}catch(error){showToast('JSON could not be formatted: '+error.message,'error');}};
 function insertBreak(event){if(!language||input.hidden)return;event.preventDefault();const start=input.selectionStart,begin=input.value.lastIndexOf('\n',start-1)+1,line=input.value.slice(begin,start),indent=line.match(/^[ \t]*/)[0];input.setRangeText('\n'+indent+(/[{:[]\s*$/.test(line)?'  ':''),start,input.selectionEnd,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}
 input.addEventListener('keydown',event=>{if(!language||event.isComposing)return;if(event.key==='Enter'&&!event.shiftKey){input.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertReplacementText',bubbles:true,cancelable:true}));insertBreak(event);event.stopPropagation();}if(event.key==='Tab'){event.preventDefault();event.stopPropagation();input.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertReplacementText',bubbles:true,cancelable:true}));const start=input.selectionStart,end=input.selectionEnd;if(start!==end){const begin=input.value.lastIndexOf('\n',start-1)+1,after=input.value.indexOf('\n',end),finish=after<0?input.value.length:after;const text=input.value.slice(begin,finish).split('\n').map(line=>event.shiftKey?line.replace(/^(?: {1,2}|\t)/,''):'  '+line).join('\n');input.setRangeText(text,begin,finish,'select');}else if(event.shiftKey){const begin=input.value.lastIndexOf('\n',start-1)+1,match=input.value.slice(begin,start).match(/^(?: {1,2}|\t)/);if(match){input.setRangeText('',begin,begin+match[0].length,'end');input.setSelectionRange(start-match[0].length,start-match[0].length);}}else input.setRangeText('  ',start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}});
 input.addEventListener('beforeinput',event=>{if(event.cancelable&&!event.isComposing&&['insertLineBreak','insertParagraph'].includes(event.inputType))insertBreak(event);});
 input.addEventListener('input',()=>{render();clearTimeout(timer);timer=setTimeout(refresh,180);});input.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;render();});},{passive:true});new ResizeObserver(render).observe(input);new MutationObserver(()=>{const active=document.getElementById('modal-note').classList.contains('active');if(active&&!wasActive){language=null;forced=null;plain=false;manual=false;selector.value='';query.value='';counter.textContent='';find.hidden=true;detectionPrefix=null;if(document.getElementById('modal-note').classList.contains('note-code-expanded'))document.getElementById('modal-note').classList.remove('note-code-expanded');tools.querySelector('[data-code-expand]').textContent='Expand';tools.querySelector('[data-code-expand]').setAttribute('aria-pressed','false');}if(!active)window.dispatchEvent(new Event('orbit-code-close'));wasActive=active;refresh();}).observe(document.getElementById('modal-note'),{attributes:true,attributeFilter:['class']});new MutationObserver(render).observe(input,{attributes:true,attributeFilter:['hidden']});refresh();
 }
 return {detect,bind,formatJSON,suggested,saveSource};
})();
