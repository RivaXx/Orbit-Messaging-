/* Opaque-frame renderer. Python supplies bounded widget data, never HTML. */
window.OrbitTkGui=(()=>{
 const host=document.createElement('main'),style=document.createElement('style');
 style.textContent='*{box-sizing:border-box}body{margin:0;background:#edf1f7;color:#142235;font:15px system-ui}main{padding:14px;min-height:100vh}.tk-window{max-width:100%;min-height:240px;background:#fff;border:1px solid #bac6d6;border-radius:16px;overflow:hidden;margin:0 auto 16px;box-shadow:0 8px 24px #18294418}.tk-title{display:flex;align-items:center;justify-content:space-between;background:#e2e8f1;padding:10px 14px;font-weight:650}.tk-title button{border:0;background:transparent;font-size:20px}.tk-content{padding:14px;position:relative;min-height:160px;gap:8px}.tk-widget{min-width:0;max-width:100%;position:relative;gap:6px}.tk-widget input,.tk-widget textarea,.tk-widget select{font:inherit;max-width:100%;padding:9px 11px;border:1px solid #aebdd0;border-radius:8px;background:#fff;color:#142235}.tk-widget button,button.tk-widget{font:inherit;border:1px solid #b0c1d7;border-radius:9px;padding:10px 18px;background:#edf3fc;color:#143762;min-height:40px;cursor:pointer}.tk-widget input:focus,.tk-widget textarea:focus{outline:2px solid #4f85c7;outline-offset:1px}.tk-widget:disabled{opacity:.45}canvas.tk-widget{touch-action:none;background:white;border:1px solid #c2cddd}fieldset.tk-widget{border:1px solid #b9c7d9;border-radius:10px;padding:12px}.tk-label{white-space:pre-wrap;padding:5px}.tk-check{display:flex;align-items:center;gap:8px;min-height:40px}';
 document.head.append(style);document.body.append(host);
 const timers=new Map();let send=()=>{},nodes=new Map(),drag=null,lastDrag=0;
 const kinds=new Set(['menu','notebook','progressbar','window','frame','labelframe','label','button','entry','text','checkbutton','radiobutton','scale','spinbox','combobox','listbox','canvas']);
 const num=(v,f=0)=>Number.isFinite(Number(v))?Math.max(-10000,Math.min(10000,Number(v))):f;
 const text=v=>String(v??'').slice(0,20000);
 function event(w,event,value,extra={}){send({id:w.id,event,value,...extra});}
 function pointer(w,e,eventName){const box=e.currentTarget.getBoundingClientRect();event(w,eventName,null,{x:Math.round(e.clientX-box.left),y:Math.round(e.clientY-box.top)});}
 function canvas(el,w){
  const o=w.options||{};el.width=Math.max(1,Math.min(1200,num(o.width,360)));el.height=Math.max(1,Math.min(1200,num(o.height,240)));
  const c=el.getContext('2d');c.clearRect(0,0,el.width,el.height);
  for(const item of (w.items||[]).slice(0,1000)){
   const a=(item.coords||[]).flat().slice(0,256).map(n=>num(n)),p=item.options||{};c.beginPath();c.lineWidth=Math.max(.5,Math.min(50,num(p.width,1)));c.strokeStyle=text(p.outline||p.fill||'#152238');c.fillStyle=text(p.fill||'#152238');
   if(item.kind==='line'||item.kind==='polygon'){for(let i=0;i+1<a.length;i+=2)i?c.lineTo(a[i],a[i+1]):c.moveTo(a[i],a[i+1]);if(item.kind==='polygon'){c.closePath();if(p.fill!==''&&p.fill!==undefined)c.fill();}c.lineCap='round';c.lineJoin='round';c.stroke();}
   else if(item.kind==='rectangle'&&a.length>=4){if(p.fill)c.fillRect(a[0],a[1],a[2]-a[0],a[3]-a[1]);if(p.outline!=='')c.strokeRect(a[0],a[1],a[2]-a[0],a[3]-a[1]);}
   else if(item.kind==='oval'&&a.length>=4){c.ellipse((a[0]+a[2])/2,(a[1]+a[3])/2,Math.abs(a[2]-a[0])/2,Math.abs(a[3]-a[1])/2,0,0,Math.PI*2);if(p.fill)c.fill();if(p.outline!=='')c.stroke();}
   else if(item.kind==='text'){const font=Array.isArray(p.font)?p.font:['sans-serif',14];c.font=Math.max(8,Math.min(100,num(font[1],14)))+'px '+text(font[0]);c.textAlign=p.anchor==='w'?'left':p.anchor==='e'?'right':'center';c.textBaseline='middle';c.fillText(text(p.text),a[0]||0,a[1]||0);}
  }
 }
 function widget(w,depth=0){
  if(depth>20||!kinds.has(w.kind)||nodes.size>=200)return document.createTextNode('Unsupported or excessive GUI content');
  const o=w.options||{},tag={label:'div',button:'button',entry:'input',text:'textarea',scale:'input',spinbox:'input',combobox:'select',listbox:'select',canvas:'canvas',labelframe:'fieldset',checkbutton:'label',radiobutton:'label'}[w.kind]||'div';
  const el=document.createElement(tag);nodes.set(String(w.id),el);el.dataset.widget=text(w.id);el.className='tk-widget';
  if(o.background||o.bg)el.style.backgroundColor=text(o.background||o.bg);if(o.foreground||o.fg)el.style.color=text(o.foreground||o.fg);
  if(o.font){const f=Array.isArray(o.font)?o.font:[o.font,14];el.style.fontFamily=text(f[0]);el.style.fontSize=Math.max(8,Math.min(80,num(f[1],14)))+'px';if(String(f[2]||'').includes('bold'))el.style.fontWeight='700';}
  const l=w.layout||{};el.style.margin=[l.pady??o.pady??0,l.padx??o.padx??0].map(n=>Math.max(0,Math.min(60,num(n)))+'px').join(' ');
  if(l.method==='grid'){el.style.gridRow=(num(l.row)+1)+' / span '+Math.max(1,num(l.rowspan,1));el.style.gridColumn=(num(l.column)+1)+' / span '+Math.max(1,num(l.columnspan,1));}
  if(l.method==='place'){el.style.position='absolute';el.style.left=num(l.x)+'px';el.style.top=num(l.y)+'px';if(l.relx!==undefined)el.style.left=num(l.relx)*100+'%';if(l.rely!==undefined)el.style.top=num(l.rely)*100+'%';}
  if(o.state==='disabled')el.disabled=true;
  if(w.kind==='label'||w.kind==='button'){el.textContent=text(o.textvariable??o.text);if(typeof o.image==='string'&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(o.image)){const image=document.createElement('img');image.src=o.image;image.alt=text(o.text||'Python image');image.style.maxWidth='100%';image.style.maxHeight='70vh';el.prepend(image);}if(w.kind==='label')el.classList.add('tk-label');else el.onclick=()=>event(w,'click');}
  else if(['entry','text','scale','spinbox'].includes(w.kind)){
   if(w.kind==='scale'){el.type='range';el.min=num(o.from_,0);el.max=num(o.to,100);el.step=num(o.resolution,1);el.setAttribute('aria-label',text(o.label||'Scale'));}
   else if(w.kind==='spinbox'){el.type='number';el.min=num(o.from_,0);el.max=num(o.to,100);}
   else if(w.kind==='entry'){el.type=o.show?'password':'text';el.setAttribute('aria-label',text(o.name||'Text entry'));}
   else{el.rows=Math.max(2,Math.min(40,num(o.height,6)));el.setAttribute('aria-label','Python text area');}
   el.value=text(o.value??o.textvariable);el.oninput=()=>event(w,'change',el.value);el.onkeydown=e=>{if(e.key==='Enter'&&(w.events||[]).includes('<Return>'))event(w,'<Return>',el.value,{key:e.key});};
  }else if(w.kind==='checkbutton'||w.kind==='radiobutton'){
   el.classList.add('tk-check');const input=document.createElement('input');input.type=w.kind==='checkbutton'?'checkbox':'radio';input.name=text(o.variable_name||'tk-radio');input.checked=w.kind==='checkbutton'?o.variable===undefined?false:o.variable===o.onvalue||o.onvalue===undefined&&!!o.variable:o.variable===o.value;input.disabled=o.state==='disabled';input.onchange=()=>event(w,'change',input.checked);el.append(input,document.createTextNode(text(o.text)));
  }else if(w.kind==='combobox'||w.kind==='listbox'){
   const values=w.kind==='listbox'?w.items:o.values||[];el.setAttribute('aria-label',w.kind==='listbox'?'Python list':'Python options');if(w.kind==='listbox'){el.size=Math.min(15,Math.max(3,num(o.height,5)));el.multiple=['multiple','extended'].includes(o.selectmode);}
   for(const [i,v]of values.slice(0,1000).entries()){const option=document.createElement('option');option.textContent=text(v);option.value=w.kind==='listbox'?String(i):text(v);el.append(option);}if(w.kind==='combobox')el.value=text(o.value??o.textvariable);el.onchange=()=>{event(w,'change',w.kind==='listbox'?[...el.selectedOptions].map(x=>Number(x.value)):el.value);if((w.events||[]).includes('<<ComboboxSelected>>'))event(w,'<<ComboboxSelected>>',el.value);};
  }else if(w.kind==='progressbar'){
   const p=document.createElement('progress');p.max=Number.isFinite(Number(o.maximum))&&Number(o.maximum)>0?Math.min(Number.MAX_SAFE_INTEGER,Number(o.maximum)):100;p.value=Number(o.variable??o.value)||0;p.setAttribute('aria-label','Python progress');p.style.width='100%';el.append(p);
  }else if(w.kind==='menu'){
   el.style.display='flex';el.style.flexWrap='wrap';for(const [i,item]of (w.items||[]).entries()){
    if(item.kind==='separator'){el.append(document.createElement('hr'));continue;}
    if(item.kind==='cascade'){const nested=(w.children||[]).find(c=>String(c.id)===String(item.menu));if(nested){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=text(item.label);details.append(summary,widget(nested,depth+1));el.append(details);}}
    else{const button=document.createElement('button');button.type='button';button.textContent=text(item.label);button.disabled=item.state==='disabled';button.onclick=()=>event(w,'menu',String(i));el.append(button);}
   }
  }else if(w.kind==='notebook'){
   const tabs=document.createElement('div');tabs.setAttribute('role','tablist');tabs.style.display='flex';tabs.style.gap='6px';
   for(const item of w.items||[]){const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.textContent=text(item.text);b.setAttribute('aria-selected',String(item.id===o.selected));b.onclick=()=>event(w,'select',item.id);tabs.append(b);}el.append(tabs);
   const child=(w.children||[]).find(c=>c.id===o.selected);if(child){const panel=widget(child,depth+1);panel.setAttribute('role','tabpanel');el.append(panel);}
  }else if(w.kind==='canvas'){
   canvas(el,w);el.onpointerdown=e=>{drag={w,box:el.getBoundingClientRect()};if((w.events||[]).includes('<Button-1>'))pointer(w,e,'<Button-1>');};
  }else{
   if(w.kind==='labelframe'){const legend=document.createElement('legend');legend.textContent=text(o.text);el.append(legend);}
   const children=(w.children||[]).filter(c=>c.layout?.method||c.kind==='window');el.style.display=children.some(c=>c.layout.method==='grid')?'grid':'flex';el.style.flexDirection=children.some(c=>['left','right'].includes(c.layout.side))?'row':'column';el.style.alignItems='stretch';
   for(const child of children)el.append(child.kind==='window'?windowNode(child):widget(child,depth+1));
  }
  return el;
 }
 function windowNode(w){const o=w.options||{},box=document.createElement('section');box.className='tk-window';const size=String(o.geometry||'').match(/^(\d+)x(\d+)/);if(size){box.style.width=Math.max(180,Math.min(1200,Number(size[1])))+'px';box.style.minHeight=Math.max(160,Math.min(1200,Number(size[2])))+'px';}const header=document.createElement('header');header.className='tk-title';const name=document.createElement('span');name.textContent=text(o.title||'Python window');const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close Python window');close.onclick=()=>event(w,'close');header.append(name,close);const content=widget({...w,kind:'frame'});content.classList.add('tk-content');box.append(header,content);return box;}
 window.addEventListener('pointermove',e=>{if(!drag||!e.buttons||Date.now()-lastDrag<32||!drag.w.events.includes('<B1-Motion>'))return;lastDrag=Date.now();event(drag.w,'<B1-Motion>',null,{x:Math.round(e.clientX-drag.box.left),y:Math.round(e.clientY-drag.box.top)});});window.addEventListener('pointerup',()=>drag=null);
 function render(data,dispatch){
  send=dispatch;const active=document.activeElement,id=active?.dataset.widget,selection=[active?.selectionStart,active?.selectionEnd];nodes=new Map();host.replaceChildren(...(data.windows||[]).slice(0,8).map(windowNode));
  const next=id&&nodes.get(id);if(next){next.focus();if(next.setSelectionRange&&selection[0]!==null)try{next.setSelectionRange(...selection)}catch(_){}}
  const keys=new Set(Object.keys(data.timers||{}));for(const [key,timer]of timers)if(!keys.has(key)){clearTimeout(timer);timers.delete(key);}for(const key of keys)if(!timers.has(key)){timers.set(key,setTimeout(()=>{timers.delete(key);send({id:key,event:'timer'});},Math.max(16,Math.min(86400000,num(data.timers[key],1000)))));}
 }
 return {render};
})();
