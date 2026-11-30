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
 window.OrbitWeatherCompanion={scene};
 const page=document.getElementById('modal-orbit-weather'),hero=page?.querySelector('.orbit-weather-hero');if(!hero)return;
 const figure=document.createElement('button');figure.type='button';figure.className='nova-companion';figure.setAttribute('aria-label','Meet Nova, your weather companion. Tap for a discovery.');
 figure.innerHTML=`<svg viewBox="0 0 240 260" aria-hidden="true" focusable="false">
 <ellipse class="nova-shadow" cx="124" cy="241" rx="60" ry="7" fill="#10274730"/>
 <g class="nova-character" stroke="#283f57" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
  <path fill="#ffba68" d="M91 210q-16 7-12 22h34l7-20m15-2q19 6 15 22h-32l-3-20"/>
  <path fill="#ffe77b" d="M83 158q-9 33 8 60h46q19-30 10-60Z"/>
  <path class="nova-arm" fill="#fff4ce" d="M83 164q-27 12-25 33 8 11 18 0l18-20"/>
  <path fill="#fff4ce" d="M145 164q28 13 25 33-9 12-18-1l-18-18"/>
  <path fill="#f7fbff" d="M65 99q0-57 54-57t54 57v35q-3 42-54 42t-54-42Z"/>
  <path fill="#a8e7ef" d="M77 100q0-43 42-43t42 43v28q0 33-42 33t-42-33Z"/>
  <path stroke="#fff" opacity=".9" stroke-width="7" d="M87 89q4-17 19-20"/>
  <path class="nova-eye" fill="#283f57" d="M100 113v8m37-8v8"/>
  <path class="nova-smile" fill="none" d="M110 137q10 8 19-1"/>
  <path stroke="#ef9e82" stroke-width="6" d="M91 131h5m45 0h5"/>
  <path fill="#fbffff" d="M70 87h-8v37h9m97-37h9v37h-9"/>
  <path stroke="#ffe785" d="M120 42V27"/><circle fill="#ffe785" cx="120" cy="22" r="7"/>
  <rect fill="#fff9e6" x="103" y="180" width="32" height="24" rx="9"/><circle stroke="#c99539" cx="119" cy="192" r="5" fill="#ffd15d"/>
  <g class="nova-shades" fill="#29475b"><path d="M84 108h30v13q-15 14-25-1Zm42 0h30l-5 14q-12 12-25-1Z"/><path d="M114 112h12"/></g>
  <g class="nova-scarf" fill="#ef826f"><path d="M79 156q40 17 80 0v13q-40 17-80 0Z"/><path d="m139 172 14 31 14-6-14-29Z"/></g>
  <g class="nova-umbrella"><path fill="#f9ce6c" d="M27 65q22-65 81-29-17-5-23 9-11-2-20 11-15-2-20 13Z"/><path fill="none" d="m65 56 22 99q6 13 16 0"/></g>
  <g class="nova-lantern"><path fill="#ffdb72" d="M154 180h31v31h-31Z"/><path fill="none" d="M159 180v-10q11-13 21 0v10"/><path stroke="#fff8c9" d="M164 187v15"/></g>
  <g class="nova-moon"><path fill="#fff0af" d="M171 102q-19 25 5 42-35 0-35-24 0-19 30-18Z"/></g>
  <g class="nova-snowball"><circle fill="#f7ffff" cx="171" cy="195" r="19"/><circle fill="#283f57" cx="166" cy="191" r="1"/><path stroke="#f0aa6e" d="m175 194 8 3-8 2"/></g>
 </g><g class="nova-sparkles" fill="#fff2a9"><path d="m43 102 3 8 8 3-8 3-3 8-3-8-8-3 8-3Zm153-43 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/><circle cx="196" cy="154" r="4"/></g></svg>`;
 const bubble=document.createElement('p');bubble.className='nova-speech';bubble.setAttribute('role','status');bubble.setAttribute('aria-live','polite');
 const caption=document.createElement('p');caption.className='nova-daily';
 hero.append(figure,bubble);page.querySelector('.orbit-weather-sheet-heading')?.after(caption);
 let model,index=0,reaction=0,midnight=0;
 function refresh(){
  if(!page.classList.contains('active')){clearTimeout(midnight);clearTimeout(reaction);delete figure.dataset.action;return;}
  const next=scene(page.dataset.weather||'idle',page.dataset.phase||'day');
  if(!model||next.key!==model.key||next.kind!==model.kind||next.phase!==model.phase){model=next;index=0;bubble.textContent=model.greeting;caption.textContent='Nova’s daily discoveries · Tap the little explorer';}
  clearTimeout(midnight);const tomorrow=new Date();tomorrow.setHours(24,0,0,30);midnight=setTimeout(refresh,Math.max(50,tomorrow-Date.now()));
 }
 function discover(){refresh();if(!model||!page.classList.contains('active'))return;const [action,text]=model.deck[index++%model.deck.length];bubble.textContent=text;caption.textContent=`Nova’s daily discoveries · ${Math.min(index,model.deck.length)} / ${model.deck.length}`;clearTimeout(reaction);delete figure.dataset.action;void figure.offsetWidth;figure.dataset.action=action;reaction=setTimeout(()=>delete figure.dataset.action,1800);}
 figure.onclick=discover;
 page.addEventListener('click',event=>{if(event.target.closest('.orbit-weather-orb,.orbit-weather-trail'))discover();});
 new MutationObserver(refresh).observe(page,{attributes:true,attributeFilter:['class','data-weather','data-phase']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(reaction);delete figure.dataset.action;clearTimeout(midnight);}else refresh();});
 window.addEventListener('orbit-android-pause',()=>{clearTimeout(reaction);clearTimeout(midnight);delete figure.dataset.action;});window.addEventListener('orbit-android-resume',refresh);
})();
