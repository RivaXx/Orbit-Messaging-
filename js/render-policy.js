// A session policy: preserve saved appearance controls, bound work on smaller devices.
(() => {
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const cores=Number(navigator.hardwareConcurrency)||8,ram=Number(navigator.deviceMemory)||8;
 const state={low:cores<=4||ram<=4,reduced:motion.matches,background:document.hidden,slow:false,reason:'device'};
 let probe=0,samples=[],last=0,attempts=0,idle=0,pending=false;
 function notify(){document.body.classList.toggle('orbit-device-low',state.low||state.slow);document.body.classList.toggle('orbit-document-hidden',state.background);window.refreshOrbitLiquidGlass?.();window.dispatchEvent(new Event('orbit-render-policy'));}
 function visibility(){state.background=document.hidden||!!window.OrbitAndroidBackground;if(state.background){cancelAnimationFrame(probe);clearTimeout(idle);pending=false;probe=0;samples=[];}notify();}
 function applyAfterIdle(){clearTimeout(idle);idle=setTimeout(()=>{if(state.background)return;pending=false;state.slow=true;state.reason='smooth scrolling';notify();},250);}
 function sample(now){probe=0;if(state.background)return;if(last)samples.push(now-last);last=now;if(samples.length<18){probe=requestAnimationFrame(sample);return;}const slow=samples.filter(ms=>ms>34).length>=9;if(slow){pending=true;applyAfterIdle();}samples=[];}
 document.addEventListener('scroll',()=>{if(pending){applyAfterIdle();return;}if(state.background||state.low||state.slow||probe||attempts>=2)return;attempts++;last=0;samples=[];probe=requestAnimationFrame(sample);},{capture:true,passive:true});
 document.addEventListener('visibilitychange',visibility);window.addEventListener('orbit-android-pause',visibility);window.addEventListener('orbit-android-resume',visibility);
 motion.addEventListener('change',()=>{state.reduced=motion.matches;notify();});
 window.OrbitRender={state,effective:requested=>state.low||state.slow?'fast':requested};
 notify();
 if(window.OrbitDevice)OrbitDevice('renderProfile').then(profile=>{state.low=state.low||profile.lowRam||profile.memoryMb<=4096||profile.cores<=4;notify();}).catch(()=>{});
})();
