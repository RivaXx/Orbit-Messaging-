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
 figure.innerHTML=`<svg viewBox="0 0 240 260" aria-hidden="true" focusable="false"><ellipse class="nova-shadow" cx="120" cy="242" rx="60" ry="7" fill="#10274730"/><g class="nova-character" stroke="#633816" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path fill="#e99135" d="M94 179v39l-17 12h34l5-49m22-2 3 39 20 12h-34l-7-49"/><path class="nova-arm" fill="#fff7de" d="M54 115 30 147l-9-4-7 13 15 9 38-35m118-15 25 32 9-4 7 13-15 9-38-35"/><circle cx="120" cy="108" r="76" fill="#e79136"/><circle cx="120" cy="108" r="65" fill="#ffd17a"/><g stroke="#b8732c"><path d="M120 50v12m0 92v12m-58-58h12m92 0h12m-99-41 8 9m66 65 8 9m0-82-8 9m-66 65-8 9"/></g><path stroke="#a76328" d="M120 85v25l20 15"/><ellipse class="nova-eye" cx="99" cy="98" rx="8" ry="14" fill="#473222"/><ellipse class="nova-eye" cx="145" cy="98" rx="8" ry="14" fill="#473222"/><path class="nova-smile" fill="#fff7de" d="M102 133q18 22 38 0Z"/><path stroke="#dc7954" stroke-width="7" d="M82 122h7m65 0h7"/></g></svg>`;
 const bubble=document.createElement('p');bubble.className='nova-speech';bubble.setAttribute('role','status');bubble.setAttribute('aria-live','polite');
 const caption=document.createElement('p');caption.className='nova-daily';
 const floating=document.createElement('div');
 floating.className='nova-float';floating.setAttribute('aria-hidden','true');
 floating.append(figure.querySelector('svg').cloneNode(true));
 document.body.append(floating);
 const microphone=document.getElementById('orbit-voice');
 if(microphone)new MutationObserver(()=>floating.classList.toggle('awake',microphone.classList.contains('hearing'))).observe(microphone,{attributes:true,attributeFilter:['class']});
 document.addEventListener('visibilitychange',()=>floating.hidden=document.hidden);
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
