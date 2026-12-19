const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();const server=http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname==='/'?'index.html':new URL(req.url,'http://x').pathname));if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'));fs.createReadStream(p).pipe(res)});(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{let p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(15000);await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof switchTab==='function'&&typeof OrbitNotes!=='undefined');await p.evaluate(()=>{OrbitIntroduction?.finish();currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');openSettingsModal()});
const assert=require('node:assert/strict');
p.on('pageerror',e=>console.error(e.message));
await p.evaluate(()=>{
 for(const scene of ['dawn','tide','nova','aurora','voyage','dunes']){
    previewChatWallpaper(scene);
    if(!document.querySelector('#wallpaper-preview-stage.orbit-live'))throw Error(scene);
    applyWallpaperDraft();
    if(!document.querySelector('#screen-chat.orbit-live').style.getPropertyValue('--scene-art').includes(scene))throw Error('apply');
 }
 setChatWallpaper('lunar',true);
 closeSettingsModal();
 userProfile={first_name:'',username:''};
 OrbitStudio.profile(currentUser.id);
 switchTab('calendar');
});
assert.equal(await p.locator('#screen-chat.orbit-live').count(),0);
assert.equal(await p.locator('#studio-profile').evaluate(n=>n.hidden),false);
await p.evaluate(async()=>{
 window.OrbitDevice=async(method,{calendar})=>({calendars:[{id:'3',name:'Test',account:'demo@example.org'}],events:calendar?[{id:1,title:'Demo event',start:+new Date(calSelectedDateStr+'T12:00:00'),end:+new Date(calSelectedDateStr+'T13:00:00')}]:undefined});
 await OrbitStudio.calendar();
});
await p.locator('#studio-google button').first().click();
await p.locator('#studio-google select').selectOption('3');
await p.locator('#studio-google section button').waitFor();
assert.equal(await p.locator('.studio-mark').count(),1);
await p.screenshot({path:process.env.TEMP+'/cal281.png'});
await p.locator('#studio-google button').first().click();
assert.equal(await p.locator('.studio-mark').count(),0);
await p.evaluate(async()=>{
    localStorage.setItem('orbit.google.calendar.'+currentUser.id,'3');
    const start=Date.parse(calSelectedDateStr+'T00:00:00Z');
    window.OrbitDevice=async()=>({calendars:[{id:'3',name:'Demo',account:'a@example.org'}],
        events:[{id:1,title:'Today',allDay:true,start,end:start+86400000},
                {id:2,title:'Yesterday',allDay:true,start:start-86400000,end:start}]});
    await OrbitStudio.calendar(false,true);
});
assert.deepEqual(await p.locator('#studio-google section button').allTextContents(),['All day · Today']);
await p.evaluate(async()=>{
    let finish;
    window.OrbitDevice=()=>new Promise(resolve=>{finish=resolve});
    const pending=OrbitStudio.calendar(false,true);
    OrbitStudio.leave();
    finish({calendars:[{id:'3',account:'hidden@example.org'}],events:[]});
    await pending;
});
assert.equal(await p.locator('#studio-google').textContent(),'');
console.log('Studio browser checks passed');
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
