// Native monotonic clock state on Android; persisted page clocks on the web.
(() => {
 const native=()=>!!window.OrbitDevice;
 const mono=()=>performance.now();
 let watch={running:false,elapsed:0,laps:[]},timer={running:false,paused:false,remaining:300000,duration:300000,finished:false};
 let alarmLane=Promise.resolve(),refreshTask=null,refreshRetry=0,refreshFailures=0;
 let watchAnchor=mono(),timerAnchor=mono(),frame=0,busy=false,generation=0,ready=false,fullScreenAllowed=true,lastPaint=0,expiry=0;
 const el=id=>document.getElementById(id);
 const finite=(n,fallback=0)=>Number.isFinite(Number(n))?Math.max(0,Number(n)):fallback;
 function watchElapsed(){return watch.elapsed+(watch.running?mono()-watchAnchor:0);}
 function timerLeft(){return Math.max(0,timer.remaining-(timer.running?mono()-timerAnchor:0));}
 function save(){try{localStorage.setItem('orbit_clock_state_v2',JSON.stringify({watch:{...watch,elapsed:watchElapsed()},timer:{...timer,remaining:timerLeft()},at:Date.now()}));}catch(_){}}
 function restore(){try{const saved=JSON.parse(localStorage.getItem('orbit_clock_state_v2')||'null');if(!saved)return;const delta=Math.max(0,Date.now()-saved.at);watch={...watch,...saved.watch,elapsed:finite(saved.watch?.elapsed)+(saved.watch?.running?delta:0),laps:Array.isArray(saved.watch?.laps)?saved.watch.laps.slice(0,100).filter(Number.isFinite):[]};timer={...timer,...saved.timer,duration:finite(saved.timer?.duration,300000),remaining:Math.max(0,finite(saved.timer?.remaining,300000)-(saved.timer?.running?delta:0))};watchAnchor=timerAnchor=mono();}catch(_){}}
 function apply(state){
  if(Array.isArray(state.alarms)){userAlarms=state.alarms;try{localStorage.setItem('orbit_alarms',JSON.stringify(userAlarms));}catch(_){}renderAlarmsList();}
  const w=state.watch||{};watch={running:!!w.running,elapsed:finite(w.displayElapsed),laps:Array.isArray(w.laps)?w.laps.slice(0,100):[]};watchAnchor=mono();
  const t=state.timer||{};timer={running:!!t.running,paused:!!t.paused,duration:finite(t.duration,300000)||300000,remaining:finite(t.remaining,300000),finished:!!t.finished};if(!('remaining' in t))timer.remaining=300000;timerAnchor=mono();
  fullScreenAllowed=state.fullScreen!==false;
  const status=el('orbit-clock-readiness');if(status){status.textContent=!state.notifications?'Allow clock notifications and alarm controls':!state.exact?'Allow exact alarms for reliable timing':!fullScreenAllowed?'Allow the full-screen alarm display':'Lock screen · Preview & test alarm';status.classList.toggle('needs-permission',!state.exact||!state.notifications||!fullScreenAllowed);}
  save();paint(true);run();
 }
 async function request(method,args={},quiet=false){if(busy)return null;busy=true;paint(true);try{return await OrbitDevice(method,args);}catch(error){if(!quiet)showToast(error.message||'Clock action could not be saved.','error');return null;}finally{busy=false;paint(true);}}
 function syncAlarms(){if(!native())return Promise.resolve();alarmLane=alarmLane.catch(()=>{}).then(async()=>{const epoch=++generation;try{const state=await OrbitDevice('clockSync',{alarms:userAlarms});if(state&&epoch===generation)apply(state);}catch(error){showToast(error.message||'Alarm scheduling failed.','error');}});return alarmLane;}
 async function refresh(){if(!native()){paint(true);run();return;}if(refreshTask)return refreshTask;refreshTask=(async()=>{const epoch=++generation;const state=await request('clockState',{},true);if(!state){if(++refreshFailures<=1){clearTimeout(refreshRetry);refreshRetry=setTimeout(()=>{if(!document.hidden&&!window.OrbitAndroidBackground)void refresh();},1200);}return;}if(epoch!==generation)return;refreshFailures=0;clearTimeout(refreshRetry);if(!state.configured){ready=true;await syncAlarms();}else{ready=true;apply(state);}})();try{await refreshTask;}finally{refreshTask=null;}}
 const oldSave=saveNewAlarm,oldToggle=toggleAlarm,oldDelete=deleteAlarm,oldTrigger=checkTriggerAlarms;
 window.saveNewAlarm=function(){oldSave();if(el('modal-add-alarm')?.classList.contains('active'))return;void syncAlarms();};
 window.toggleAlarm=function(id,on){oldToggle(id,on);void syncAlarms();};window.deleteAlarm=function(id,event){oldDelete(id,event);void syncAlarms();};
 window.checkTriggerAlarms=function(){if(!native())oldTrigger();};
 window.orbitEnableClockNotifications=async()=>{orbitUnlockAudio();if(native()){
   const state=await OrbitDevice('clockState');
   if(!state.notifications)await requestNotificationPermission();
   else if(!state.exact)await OrbitDevice('clockSettings');
   else if(state.fullScreen===false)await OrbitDevice('clockFullScreenSettings');
   else window.OrbitSleepGuide?.open();
   await refresh();
  }else if('Notification' in window){await Notification.requestPermission();showToast('Web alarms require this page to stay open.','info');}};
 function format(ms){const v=Math.max(0,Math.floor(ms));const hours=Math.floor(v/3600000),mins=Math.floor(v/60000)%60,secs=Math.floor(v/1000)%60,centis=Math.floor(v%1000/10);return (hours?String(hours).padStart(2,'0')+':':'')+String(mins).padStart(2,'0')+':'+String(secs).padStart(2,'0')+'.'+String(centis).padStart(2,'0');}
 function laps(){const list=el('stopwatch-laps-table');if(!list)return;const values=watch.laps;const splits=values.map((n,i)=>n-(values[i-1]||0));const best=Math.min(...splits),worst=Math.max(...splits);list.replaceChildren();
  for(let i=values.length-1;i>=0;i--){const row=document.createElement('div');row.className='stopwatch-lap-row'+(values.length>1&&splits[i]===best?' fastest':values.length>1&&splits[i]===worst?' slowest':'');for(const text of ['Lap '+(i+1),format(splits[i]),format(values[i])]){const span=document.createElement('span');span.textContent=text;row.append(span);}list.append(row);}
  if(el('orbit-copy-laps'))el('orbit-copy-laps').disabled=!values.length;
 }
 window.toggleStopwatch=async()=>{
  if(busy)return;
  if(native()){const state=await request('clockStopwatch',{action:watch.running?'pause':'start'});if(state)apply(state);}
  else{watch.elapsed=watchElapsed();watch.running=!watch.running;watchAnchor=mono();save();paint(true);run();}
 };
 window.lapStopwatch=async()=>{
  if(busy)return;
  if(native()){const state=await request('clockStopwatch',{action:watch.running?'lap':'reset'});if(state)apply(state);}
  else{if(watch.running){if(watch.laps.length<100)watch.laps.push(watchElapsed());else showToast('100 laps saved. Stop and reset to start another session.','info');}else{watch={running:false,elapsed:0,laps:[]};watchAnchor=mono();}save();paint(true);}
 };
 window.orbitCopyLaps=async()=>{try{await navigator.clipboard.writeText(watch.laps.map((value,i)=>'Lap '+(i+1)+'\t'+format(value-(watch.laps[i-1]||0))+' split\t'+format(value)+' total').join('\n'));showToast('Laps copied.','success');}catch(_){showToast('Clipboard is unavailable.','error');}};
 function duration(){const m=Number(el('timer-inp-min')?.value||0),s=Number(el('timer-inp-sec')?.value||0);if(!Number.isInteger(m)||!Number.isInteger(s)||m<0||m>1440||s<0||s>59||m*60+s>86400)throw Error('Choose a duration from 1 second to 24 hours.');const ms=(m*60+s)*1000;if(ms<1000)throw Error('Set a timer duration first.');return ms;}
 window.toggleTimer=async()=>{
  if(busy)return;
  try{const ms=timer.running||timer.paused?timer.duration:duration();
   if(native()){const state=await request('clockTimer',{action:timer.running?'pause':'start',duration:ms});if(state)apply(state);}
   else{if(timer.running){timer.remaining=timerLeft();timer.running=false;timer.paused=true;}else{if(!timer.paused){timer.duration=ms;timer.remaining=ms;}timer.running=true;timer.paused=false;timer.finished=false;timerAnchor=mono();}save();paint(true);run();}
  }catch(error){showToast(error.message,'error');}
 };
 window.cancelTimer=async()=>{if(busy)return;if(native()){const state=await request('clockTimer',{action:'reset'});if(state)apply(state);}else{timer={...timer,running:false,paused:false,finished:false,remaining:timer.duration};save();paint(true);}};
 window.orbitSetTimerPreset=async minutes=>{if(busy)return;await cancelTimer(false);el('timer-inp-min').value=minutes;el('timer-inp-sec').value=0;timer.duration=timer.remaining=minutes*60000;timer.running=false;timer.paused=false;timer.finished=false;save();paint(true);};
 function paint(all=false){
  if(el('stopwatch-display'))el('stopwatch-display').textContent=format(watchElapsed());
  const toggle=el('stopwatch-btn-toggle'),lap=el('stopwatch-btn-lap');if(toggle){toggle.textContent=watch.running?'Pause':watch.elapsed?'Resume':'Start';toggle.disabled=busy;toggle.classList.toggle('stop',watch.running);toggle.classList.toggle('start',!watch.running);}if(lap){lap.textContent=watch.running?'Lap':'Reset';lap.disabled=busy||!watch.running&&!watch.elapsed;}
  const left=timerLeft(),seconds=Math.ceil(left/1000),h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;
  if(el('timer-display-text'))el('timer-display-text').textContent=(h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  if(el('timer-progress-circle'))el('timer-progress-circle').style.strokeDashoffset=565.48*(1-Math.min(1,left/(timer.duration||1)));
  const timerBtn=el('timer-btn-toggle');if(timerBtn){timerBtn.textContent=timer.running?'Pause':timer.paused?'Resume':timer.finished?'Start again':'Start';timerBtn.disabled=busy;}
  for(const id of ['timer-inp-min','timer-inp-sec'])if(el(id))el(id).disabled=timer.running||timer.paused||busy;
  if(el('timer-btn-cancel')){el('timer-btn-cancel').textContent='Reset';el('timer-btn-cancel').disabled=busy;}
  swIsRunning=watch.running;swElapsed=watchElapsed();swStartTime=Date.now()-swElapsed;swLaps=watch.laps.map((time,i)=>({lapNum:i+1,time,split:time-(watch.laps[i-1]||0)}));timerIsRunning=timer.running;timerRemainingSeconds=seconds;timerTotalSeconds=timer.duration/1000;
  if(all){laps();arm();}
 }
 function visible(){return !document.hidden&&!el('tab-clock')?.classList.contains('hide')&&el('screen-dash')?.classList.contains('active')&&['timer','stopwatch'].includes(currentClockView);}
 function finish(){if(timer.running&&timerLeft()<=0){timer.running=false;timer.paused=false;timer.finished=true;timer.remaining=0;save();paint(true);if(!native())orbitRingAlarm({label:'Timer finished',tone:'orbit'});}}
 function arm(){clearTimeout(expiry);if(!native()&&timer.running)expiry=setTimeout(()=>{finish();if(timer.running)arm();},Math.max(1,timerLeft()+20));}
 function tick(now){frame=0;if(!visible())return;if(now-lastPaint>32){lastPaint=now;paint();}finish();if(watch.running||timer.running)frame=requestAnimationFrame(tick);}
 function run(){arm();if(!frame&&visible()&&(watch.running||timer.running))frame=requestAnimationFrame(tick);}
 const originalSwitch=switchClockView;window.switchClockView=function(view,button){originalSwitch(view,button);paint(true);run();};
 document.addEventListener('visibilitychange',()=>{if(document.hidden){save();cancelAnimationFrame(frame);frame=0;}else void refresh();});window.addEventListener('orbit-android-resume',()=>void refresh());window.addEventListener('pagehide',save);
 window.orbitUsePhoneAlarm=async()=>{
    const time=el('alarm-time-inp').value;
    if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)){showToast('Choose a valid time.','error');return;}
    const days=[...document.querySelectorAll('[data-orbit-alarm-day]:checked')].map(input=>Number(input.dataset.orbitAlarmDay));
    const label=el('alarm-label-inp').value.trim().slice(0,80);
    try{
      if(await OrbitDevice('openPhoneAlarm',{time,days,label}))closeAddAlarmModal();
      else showToast('No compatible phone clock found. Save this alarm in Orbit instead.','error');
    }catch{showToast('Could not open your phone clock. Your Orbit draft is still here.','error');}
 };
 async function init(){restore();const panel=el('tab-clock');if(panel&&!el('orbit-clock-readiness')){const status=document.createElement('button');status.type='button';status.id='orbit-clock-readiness';status.className='orbit-clock-readiness';status.textContent=native()?'Checking Android alarm permissions…':'Web clock · keep this page open for alarms';status.onclick=orbitEnableClockNotifications;panel.prepend(status);}
  const note=el('orbit-alarm-music')?.closest('.orbit-clock-controls')?.querySelector('small');if(note&&native())note.textContent='Android alarm tones ring while the app is closed. Allow notifications and exact alarms. Tap Stop & play music on the alarm screen to open your link. YouTube Music may require Play.';
  if(el('timer-inp-min'))el('timer-inp-min').max='1440';paint(true);run();if(native())await refresh();
  const version=el('orbit-current-version');if(version&&native())try{version.textContent=await OrbitDevice('versionName');}catch(_){}
 }
 window.OrbitClockUI={refresh,format};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else void init();
})();
