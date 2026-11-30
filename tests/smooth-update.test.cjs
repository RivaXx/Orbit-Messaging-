const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const load=(file,c)=>vm.runInNewContext(fs.readFileSync(file,'utf8'),c);
test('notification media labels cover encrypted previews, captions, albums, GIFs, stickers, video and voice',()=>{
 const c={window:{}};load('js/notification-content.js',c);const preview=c.window.OrbitNotificationContent.preview;
 for(const [message,expected]of [
  [{type:'image',text:'Beach day',attachments:[{mime:'image/jpeg'}]},'Photo · Beach day'],
  [{attachments:[{type:'image'},{type:'image'}]},'2 photos'],[{type:'video'},'Video'],
  [{type:'voice'},'Voice message'],[{metadata:{orbit_sticker:{image:'private'}},text:'Sticker'},'Sticker'],
  [{metadata:{orbit_gif:{id:'abc'}},text:''},'GIF'],[{attachments:'[{"mime":"image/gif"}]'},'GIF'],
  [{_e2ee_locked:true,metadata:{orbit_sticker:{}},text:'private caption'},'You have a new encrypted message.'],
  [{type:'text',text:'Hello'},'Hello'],[{type:'file'},'Document']])assert.equal(preview(message),expected);
});
test('weather discoveries are deterministic for a day, change tomorrow and follow real weather without storing location',()=>{
 const c={window:{},document:{getElementById:()=>null},Date};load('js/weather-companion.js',c);const scene=c.window.OrbitWeatherCompanion.scene;
 const today=new Date(2026,10,30),tomorrow=new Date(2026,11,1);
 assert.deepEqual(scene('rain','day',today),scene('rain','day',today));assert.notDeepEqual(scene('rain','day',today).deck.slice(1),scene('rain','day',tomorrow).deck.slice(1));
 for(const [kind,action]of Object.entries({sun:'shade',rain:'umbrella',storm:'shelter',snow:'snowball',fog:'lantern',moon:'sleep',idle:'wave'})){const m=scene(kind,'night',today);assert.equal(m.deck[0][0],action);assert.equal(m.deck.length,13);assert.equal(new Set(m.deck.map(x=>x[1])).size,13);}
 assert.match(scene('idle','day',today).greeting,/Meet Nova/);
});
function policy({cores=8,ram=8,profile}={}){
 const events={},frames=[],timers=[],classes=new Set();const c={navigator:{hardwareConcurrency:cores,deviceMemory:ram},document:{hidden:false,body:{classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},addEventListener:(k,fn)=>events[k]=fn},matchMedia:()=>({matches:false,addEventListener(){}}),requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},cancelAnimationFrame(){},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},Event:class{},addEventListener:(k,fn)=>events[k]=fn,dispatchEvent(){}};c.window=c;if(profile)c.OrbitDevice=async()=>profile;load('js/render-policy.js',c);return {c,events,frames,timers,classes};
}
test('smaller devices get lighter rendering without overwriting full-quality preferences',()=>{const p=policy({cores:4,ram:2});assert.equal(p.c.OrbitRender.effective('full'),'fast');assert.ok(p.classes.has('orbit-device-low'));assert.equal(p.frames.length,0);});
test('native hardware profile is applied and background/resume pause decoration',async()=>{const p=policy({profile:{lowRam:true,memoryMb:2048,cores:8}});await new Promise(setImmediate);assert.equal(p.c.OrbitRender.effective('full'),'fast');p.c.OrbitAndroidBackground=true;p.events['orbit-android-pause']();assert.ok(p.classes.has('orbit-document-hidden'));p.c.OrbitAndroidBackground=false;p.events['orbit-android-resume']();assert.ok(!p.classes.has('orbit-document-hidden'));});
test('slow-frame detection is bounded and only changes the session policy after scrolling',()=>{const p=policy();assert.equal(p.c.OrbitRender.effective('full'),'full');p.events.scroll();let index=0;while(index<p.frames.length&&index<25){p.frames[index](100+index*50);index++;}assert.equal(index,19);assert.equal(p.c.OrbitRender.effective('full'),'full');p.timers.forEach(fn=>fn());assert.equal(p.c.OrbitRender.effective('full'),'fast');p.events.scroll();assert.equal(p.frames.length,19);});
test('bulk avatars reserve dimensions and decode lazily while explicit header avatars remain immediate',()=>{
 const c={window:{},document:{createElement:()=>({dataset:{}}),addEventListener(){}},setInterval(){},formatMediaUrl:value=>value,Map,Set};load('js/orbit-interface.js',c);
 let child;const container={replaceChildren:node=>child=node};c.orbitPaintAvatar(container,'Friend',['https://example.com/photo.png'],false,true);assert.equal(child.loading,'lazy');assert.equal(child.decoding,'async');assert.equal(child.width,96);assert.equal(child.height,96);
 c.orbitPaintAvatar(container,'Friend',['https://example.com/photo.png'],false,false);assert.notEqual(child.loading,'lazy');
});
test('automatic native clock refresh is quiet and bounded; a user action still reports its failure',async()=>{
 const toasts=[],timers=[];const c={document:{readyState:'loading',hidden:false,getElementById:()=>null,addEventListener(){}},performance:{now:()=>0},localStorage:{getItem:()=>null,setItem(){}},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},requestAnimationFrame:()=>0,cancelAnimationFrame(){},addEventListener(){},OrbitDevice:async()=>{throw Error('Android did not respond.');},showToast:text=>toasts.push(text),saveNewAlarm(){},toggleAlarm(){},deleteAlarm(){},checkTriggerAlarms(){},switchClockView(){},Map,Date};c.window=c;load('js/clock-reliable.js',c);
 await c.OrbitClockUI.refresh();assert.equal(toasts.length,0);assert.equal(timers.length,1);await c.OrbitClockUI.refresh();assert.equal(timers.length,1);await c.cancelTimer();assert.deepEqual(toasts,['Android did not respond.']);
});
