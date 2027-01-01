// Static highlights on floating surfaces. No full-screen filters or animation loop.
(() => {
 const root=document.documentElement;
 const read=(key,otherwise)=>{try{return localStorage.getItem(key)??otherwise}catch{return otherwise}};
 const write=(key,v)=>{try{localStorage.setItem(key,String(v))}catch{}};
 const clamp=(n,limit,fallback)=>Number.isFinite(Number(n))?Math.max(0,Math.min(limit,Number(n))):fallback;
 const panel=document.getElementById('orbit-surface-controls');
 const contrast=matchMedia('(prefers-reduced-transparency: reduce)');
 const legacy=read('orbit_pref_glass_quality',window.OrbitDevice?'fast':'balanced');
 let glass=read('orbit_float_mode',read('orbit_pref_glass_enabled','1')==='0'||legacy==='fast'?'normal':'glass')==='glass';
 const values={blur:clamp(read('orbit_float_blur',12),20,12),band:clamp(read('orbit_float_band',54),100,54)};
 let frame=0,commit=0;
 function refresh(){
  const low=window.OrbitRender?.effective('balanced')==='fast';
  const active=glass&&!contrast.matches;
  const blur=active?Math.min(values.blur,low?4:20):0;
  const band=active?values.band/100:0;
  const filter=blur?'blur('+blur+'px) saturate(138%)':'none';
  document.body.classList.toggle('orbit-floating-glass',active);
  document.body.classList.toggle('orbit-normal-ui',!active);
  document.body.classList.toggle('orbit-battery-saver',!active||low);
  root.style.setProperty('--orbit-frost',filter);
  root.style.setProperty('--orbit-band',String(band));
  root.style.setProperty('--orbit-density',String(!active ? 1 : (low || !blur ? .91 : .72)));
  if(!panel)return;
  panel.hidden=!glass;
  document.querySelectorAll('[data-orbit-mode]').forEach(b=>{
   const on=(b.dataset.orbitMode==='glass')===glass;
   b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
  });
  for(const k of ['blur','band']){
   const input=document.getElementById('orbit-float-'+k);
   const out=document.getElementById('orbit-float-'+k+'-value');
   if(input)input.value=values[k];
   if(out)out.textContent=values[k]+(k==='blur'?' px':'%');
  }
  const hint=document.getElementById('orbit-surface-hint');
  if(hint)hint.textContent=!glass?'Solid navigation and buttons.':contrast.matches?'Device settings reduce transparency.':low&&values.blur>4?'Blur limited to 4 px for smoother scrolling.':'Glass on navigation and floating controls only.';
 }
 function save(){
  clearTimeout(commit);commit=0;
  for(const k of ['blur','band'])write('orbit_float_'+k,values[k]);
 }
 function change(k,n){
  if(!['blur','band'].includes(k))return;
  values[k]=clamp(n,k==='blur'?20:100,values[k]);
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh()});
  clearTimeout(commit);commit=setTimeout(save,160);
 }
 function select(mode){
  glass=mode==='glass';
  write('orbit_float_mode',glass?'glass':'normal');
  write('orbit_pref_glass_quality',glass?'balanced':'fast');
  write('orbit_pref_glass_preset',glass?'balanced':'perf');
  refresh();
 }
 window.OrbitSurfaces={select,change,reset(){values.blur=12;values.band=54;save();refresh()}};
 window.refreshOrbitLiquidGlass=refresh;
 window.setOrbitGlassQuality=mode=>select(mode==='fast'?'normal':'glass');
 document.querySelectorAll('[data-orbit-mode]').forEach(b=>b.addEventListener('click',()=>select(b.dataset.orbitMode)));
 if(panel){
  for(const k of ['blur','band']){
   const input=document.getElementById('orbit-float-'+k);
   input?.addEventListener('input',()=>change(k,input.value));
   input?.addEventListener('change',save);
  }
  document.getElementById('orbit-reset-surface')?.addEventListener('click',window.OrbitSurfaces.reset);
 }
 contrast.addEventListener('change',refresh);
 window.addEventListener('pagehide',()=>{if(commit)save()});
 window.addEventListener('orbit-android-pause',()=>{if(commit)save()});
 window.addEventListener('storage',e=>{
  if(e.key==='orbit_float_mode')glass=e.newValue==='glass';
  else if(e.key==='orbit_float_blur')values.blur=clamp(e.newValue,20,12);
  else if(e.key==='orbit_float_band')values.band=clamp(e.newValue,100,54);
  else return;
  refresh();
 });
 refresh();
})();
// CSS handles button press feedback; no per-button spring loops or pointer capture.
(() => {
 document.querySelectorAll('.chat-circle-action-btn,.chat-nav-bar .glass-icon-btn').forEach(el=>el.classList.add('spring-control'));
 const screen=document.getElementById('screen-chat');if(!screen)return;
 const header=screen.querySelector('.chat-nav-bar'),composer=screen.querySelector('.chat-input-bar');let top=0,bottom=0;
 const measure=()=>{const h=header?.offsetHeight||0,b=composer?.offsetHeight||0;if(h&&h!==top){top=h;screen.style.setProperty('--chrome-top',h+'px');}if(b&&b!==bottom){bottom=b;screen.style.setProperty('--chrome-bottom',b+'px');}};
 if(window.ResizeObserver){const observer=new ResizeObserver(measure);if(header)observer.observe(header);if(composer)observer.observe(composer);}measure();
})();
