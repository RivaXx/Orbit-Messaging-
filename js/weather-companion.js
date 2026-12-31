// Original vector character; date-based discoveries need no requests or location storage.
(() => {
 const calendar=date=>`${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()}`;
 const gifts=[['comet','A tiny comet brought Nova a postcard.'],['bubbles','Zero-gravity bubbles. One escaped the helmet!'],['salute','Mission control says hello to you.'],['rocket','Pocket rocket: three, two, one… boop.'],['heart','A little kindness, delivered from orbit.'],['dance','Nova found the secret moonwalk button.'],['stars','A constellation shaped like a rubber duck.'],['wave','Hello, Earth friend. Nova saved you a seat.'],['spin','One small spin for a very small astronaut.'],['wish','A wishing star. Make a quiet wish.'],['snack','Emergency space-cookie inspection: delicious.'],['rainbow','A pocket-sized rainbow, just for today.']];
 const conditions={sun:['shade','Sunshine calls for Nova’s very serious tiny shades.'],rain:['umbrella','Umbrella check. Boots check. Puddle-sized adventure ready.'],storm:['shelter','Nova is watching the storm from a cosy space shelter.'],snow:['snowball','A snow friend for our little space friend.'],fog:['lantern','Nova’s lantern makes a gentle glow in the mist.'],cloud:['kite','Cloud spotting: that one looks like a sleepy rocket.'],moon:['sleep','A moon pillow and a sky full of stories.'],idle:['wave','Nova is waiting for your local forecast.']};
 function scene(kind,phase,date=new Date()){
  const key=calendar(date);let seed=0;for(const char of key)seed=(seed*31+char.charCodeAt(0))>>>0;
  const deck=gifts.slice();seed=seed||0x9e3779b9;for(let i=deck.length-1;i>0;i--){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;const j=(seed>>>0)%(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
  const first=conditions[kind]||conditions.cloud;
  return {key,deck:[first,...deck],greeting:kind==='idle'?'Meet Nova, your little weather companion.':phase==='night'?'A little company under the stars.':phase==='evening'?'Golden skies. A tiny explorer.':'A new day. A little Orbit adventure.',kind,phase};
 }
 function clockTime(date){
  const h=date.getHours(),m=date.getMinutes(),s=date.getSeconds();
  return {hour:(h%12)*30+m/2+s/120,minute:m*6+s/10,second:s*6,
   greeting:h<5?'Still awake?':h<12?'Good morning!':h<17?'Good afternoon!':h<22?'Good evening!':'Good night!'};
 }
 window.OrbitWeatherCompanion={scene,clockTime};
 const page=document.getElementById('modal-orbit-weather'),hero=page?.querySelector('.orbit-weather-hero');if(!hero)return;
 const figure=document.createElement('button');figure.type='button';figure.className='nova-companion';figure.setAttribute('aria-label','Meet Nova, your weather companion. Tap for a discovery.');
 function clockFace(id){
  const ticks=Array.from({length:12},(_,i)=>`<path transform="rotate(${i*30} 158 150)" d="M158 45v${i%3?14:24}" stroke-width="${i%3?2.8:6}"/>`).join('');
  const eyes=[0,1].map(i=>`<g transform="${i?'translate(316 3) scale(-1 1)':''}">
   <g class="nova-eye ${i?"right":"left"}"><path fill="#131820" d="M106 104l-7-15 14 12 1-16 7 16 9-11-3 17z"/>
   <path fill="url(#${id}-ice)" d="M88 155Q85 98 114 98Q138 98 135 159Q135 169 125 169L99 167Q89 166 88 155Z"/>
   <path class="nova-pupil" transform="${i?'translate(232 0) scale(-1 1)':''}"  fill="#111724" stroke="none" d="M104 142Q104 110 120 110L117 125L127 117Q132 124 128 147C125 168 104 162 104 142Z"/></g></g>`).join('');
  return `<svg viewBox="0 0 320 360" aria-hidden="true" focusable="false">
   <defs>
    <radialGradient id="${id}-sun" cx=".48" cy=".44" r=".58"><stop stop-color="#ffae16"/><stop offset=".77" stop-color="#ff8600"/><stop offset="1" stop-color="#f26403"/></radialGradient>
    <linearGradient id="${id}-ice" x2="0" y2="1"><stop stop-color="#fffefa"/><stop offset="1" stop-color="#b8dcf4"/></linearGradient>
   </defs>
   <ellipse cx="158" cy="344" rx="66" ry="6" fill="#120f2430"/>
   <g class="nova-character" stroke="#141620" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.5" fill="#ff8105">
    <g class="nova-leg-left"><path d="M137 254l-4 67" stroke-width="11"/>
     <path d="M145 339l-43-1q-2-19 18-21l3-12 19 2z"/><path d="M103 330q21-5 29 5m-15-14q7-2 11 2m-6-9 9 2" fill="none"/></g>
    <g class="nova-leg-right"><path d="M171 255l-1 68" stroke-width="11"/>
     <path d="M154 342l3-35 22 1 3 12q18 3 17 23z"/><path d="M164 338q10-8 34-2m-28-10 12-2m-13-6 11-1" fill="none"/></g>
    <path d="M42 151Q32 177 14 195Q8 211 26 211L59 203L56 181L46 192L55 167"/>
    <path d="M276 144q7 22 33 60 8 15-7 21l-44 14-5-13 38-15-26-34zM288 214l6 13m-14-10 6 13m-15-10 6 12"/>
    <g class="nova-glove-right" fill="url(#${id}-ice)"><path d="M260 222q17 14 1 22l7 6q3 18-17 13-17-4-11-22z"/><path d="M254 254q-2-10 9-8m-10 10q6-7 13-2" fill="none"/></g>
    <circle cx="160" cy="145" r="124" fill="#ffad14" stroke="none"/>
    <circle cx="158" cy="150" r="122" stroke-width="5" fill="url(#${id}-sun)"/>
    ${ticks}${eyes}
    <path class="nova-smile" d="M133 188q21 11 48-4-20 18-48 4" fill="#382121" stroke-width="2"/>
    <g class="nova-shades" fill="#19233e"><path d="M82 113h57q0 46-28 46t-29-46m95 0h57q0 46-28 46t-29-46M139 118q19-13 38 0"/><path stroke="white" d="M96 134l10-12m81 13 10-12"/></g>
    <g class="nova-umbrella"><path fill="#7387ff" d="M190 47Q230-14 301 25L270 36 245 31 221 48Z"/><path d="M294 29l-20 97"/></g>
    <g stroke="#10121b"><path class="nova-hour" d="M158 151V85" stroke-width="9"/><path class="nova-minute" d="M158 151V48" stroke-width="6"/>
    <path class="nova-second" d="M158 164V42" stroke="#ab2811" stroke-width="2"/><circle cx="158" cy="150" r="10" fill="#242633"/><circle cx="156" cy="148" r="3" stroke="none" fill="#63636c"/></g>
    <g class="nova-arm"><path d="M15 200q-4 15 30 12l1-15-23-3" stroke="none"/><path d="M16 208l32 5 2-16-25-3m2 1-3 13m10-12-3 14m10-13-3 14"/></g>
    <g class="nova-arm" fill="url(#${id}-ice)"><path d="M42 211q-2-35 30-32 12 1 11 16l-4 5-12 5q-1 13-25 6Z"/><path d="M52 195q13 4 14 12m-6-21q13 4 14 15m-4-19q9 4 9 15" fill="none"/></g>
    <g class="nova-sparkles" fill="#ffe974" stroke="white" stroke-width="2"><path d="M36 38q2 20 17 22-15 1-17 23-2-22-18-23 16-2 18-22M288 52q2 16 15 17-14 2-15 18-2-16-15-18 13-1 15-17"/></g>
   </g></svg>`;
 }
 figure.innerHTML=clockFace('nova-weather');
 const bubble=document.createElement('p');bubble.className='nova-speech';bubble.setAttribute('role','status');bubble.setAttribute('aria-live','polite');
 const caption=document.createElement('p');caption.className='nova-daily';
 const floating=document.createElement('div');
 floating.className='nova-float';floating.setAttribute('aria-hidden','true');
 const face=clockFace('nova-mobile');
 const button=document.createElement('button');button.type='button';button.className='nova-handle';
 button.setAttribute('aria-label','Talk to Nova. Drag to move or use arrow keys.');
 button.innerHTML=face;floating.removeAttribute('aria-hidden');floating.append(button);
 let anchor=null,moved=false,pos=[.96,.68];
 try{const saved=JSON.parse(localStorage.getItem('nova-position'));if(Array.isArray(saved)&&saved.length===2&&saved.every(Number.isFinite))pos=saved;}catch{}
 const clamp=n=>Math.min(1,Math.max(0,n));
 function place(x,y,save=false){
  pos=[clamp(x),clamp(y)];
  floating.classList.toggle('near-left',pos[0]<.5);floating.classList.toggle('near-top',pos[1]<.1);
  floating.style.left=(pos[0]*100)+'%';floating.style.top=(pos[1]*100)+'%';
  floating.style.transform='translate(-'+(pos[0]*100)+'%,-'+(pos[1]*100)+'%)';
  if(save)try{localStorage.setItem('nova-position',JSON.stringify(pos));}catch{}
 }
 place(...pos);
 const close=document.createElement('button');
 close.type='button';close.className='nova-dismiss';close.setAttribute('aria-label','Hide Nova');
 close.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
 close.onclick=e=>{
  e.stopPropagation();
  const toggle=document.getElementById('nova-roam');
  if(toggle?.checked)toggle.click();
  window.showToast?.('Nova hidden. Restore in Settings → Voice.','info');
 };
 floating.append(close);
 window.addEventListener('nova-reset-position',()=>place(.96,.68,true));
 button.onpointerdown=e=>{
  if(!e.isPrimary)return;
  moved=false;anchor=[e.clientX,e.clientY,...pos];button.setPointerCapture(e.pointerId);
 };
 button.onpointermove=e=>{
  if(!anchor||!e.isPrimary)return;
  const dx=e.clientX-anchor[0],dy=e.clientY-anchor[1];
  if(!moved&&Math.hypot(dx,dy)<5)return;
  moved=true;place(anchor[2]+dx/Math.max(1,innerWidth-floating.offsetWidth),anchor[3]+dy/Math.max(1,innerHeight-floating.offsetHeight));
 };
 button.onpointerup=button.onpointercancel=e=>{if(e.isPrimary){anchor=null;place(...pos,true);}};
 button.onkeydown=e=>{
  const step={ArrowUp:[0,-.04],ArrowDown:[0,.04],ArrowLeft:[-.04,0],ArrowRight:[.04,0]}[e.key];
  if(step){e.preventDefault();place(pos[0]+step[0],pos[1]+step[1],true);}
 };
 button.onclick=e=>{if(moved&&e.detail)return;window.OrbitVoice?.talkNow?.();};
 document.body.append(floating);
 const microphone=document.getElementById('orbit-voice');
 if(microphone)new MutationObserver(()=>floating.classList.toggle('awake',microphone.classList.contains('hearing'))).observe(microphone,{attributes:true,attributeFilter:['class']});
 const greeting=document.createElement('span');
 greeting.className='nova-hello';greeting.setAttribute('role','status');floating.append(greeting);
 const clocks=[floating,figure].map(root=>({root,hands:['hour','minute','second'].map(k=>root.querySelector('.nova-'+k))}));
 const visible=new Set();
 let timer,finish,paused=false,lastGreeting='',nextSurprise=0,lastAction='';
 function perform(action,text=''){
  clearTimeout(finish);
  floating.dataset.action=action;
  greeting.textContent=text;
  finish=setTimeout(()=>{delete floating.dataset.action;greeting.textContent='';},text?3600:2100);
 }
 function tick(){
  clearTimeout(timer);
  if(paused||document.hidden||!visible.size)return;
  const now=new Date(),time=clockTime(now);
  for(const {root,hands} of clocks){
   if(!visible.has(root))continue;
   hands.forEach((hand,i)=>hand.setAttribute('transform','rotate('+[time.hour,time.minute,time.second][i]+' 158 150)'));
  }
  if(visible.has(floating)&&!anchor&&!floating.matches('.talking,.awake')){
   const key=calendar(now)+time.greeting;
   if(key!==lastGreeting){
    lastGreeting=key;perform('wave',time.greeting);window.OrbitVoice?.greet?.(time.greeting);
    nextSurprise=+now+30000;
   }else if(+now>=nextSurprise){
    const choices=['dance','sparkle','kick','wink','wave'].filter(k=>k!==lastAction);
    lastAction=choices[Math.floor(Math.random()*choices.length)];
    perform(lastAction);
    nextSurprise=+now+35000+Math.random()*45000;
   }
  }
  timer=setTimeout(tick,1000-now.getMilliseconds()+5);
 }
 const watch=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.isIntersecting&&entry.intersectionRatio>0)visible.add(entry.target);
   else visible.delete(entry.target);
  }
  tick();
 });
 clocks.forEach(({root})=>watch.observe(root));
 document.addEventListener('visibilitychange',()=>{floating.hidden=document.hidden;tick();});
 window.addEventListener('orbit-android-pause',()=>{paused=true;tick();});
 window.addEventListener('orbit-android-resume',()=>{paused=false;tick();});
 window.addEventListener('pageshow',tick);
 hero.append(figure,bubble);page.querySelector('.orbit-weather-sheet-heading')?.after(caption);
 let model,index=0,reaction=0,midnight=0;
 function refresh(){
  if(!page.classList.contains('active')){clearTimeout(midnight);clearTimeout(reaction);delete figure.dataset.action;return;}
  const next=scene(page.dataset.weather||'idle',page.dataset.phase||'day');
  if(!model||next.key!==model.key||next.kind!==model.kind||next.phase!==model.phase){model=next;index=0;bubble.textContent=clockTime(new Date()).greeting+" "+model.greeting;caption.textContent='Nova’s daily discoveries · Tap the little explorer';}
  clearTimeout(midnight);const tomorrow=new Date();tomorrow.setHours(24,0,0,30);midnight=setTimeout(refresh,Math.max(50,tomorrow-Date.now()));
 }
 function discover(){refresh();if(!model||!page.classList.contains('active'))return;const [action,text]=model.deck[index++%model.deck.length];bubble.textContent=text;caption.textContent=`Nova’s daily discoveries · ${Math.min(index,model.deck.length)} / ${model.deck.length}`;clearTimeout(reaction);delete figure.dataset.action;void figure.offsetWidth;figure.dataset.action=action;reaction=setTimeout(()=>delete figure.dataset.action,1800);}
 figure.onclick=discover;
 page.addEventListener('click',event=>{if(event.target.closest('.orbit-weather-orb,.orbit-weather-trail'))discover();});
 new MutationObserver(refresh).observe(page,{attributes:true,attributeFilter:['class','data-weather','data-phase']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(reaction);delete figure.dataset.action;clearTimeout(midnight);}else refresh();});
 window.addEventListener('orbit-android-pause',()=>{clearTimeout(reaction);clearTimeout(midnight);delete figure.dataset.action;});window.addEventListener('orbit-android-resume',refresh);
})();
