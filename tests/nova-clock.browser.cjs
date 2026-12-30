const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--disable-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:400,height:480}});
 await p.clock.install({time:new Date(2026,11,12,16,59,0)});
 await p.clock.pauseAt(new Date(2026,11,12,17,0,0));
 await p.setContent('<body class="nova-enabled"><div id="screen-dash" class="active"></div><div id="modal-orbit-weather"><div class="orbit-weather-hero"></div></div></body>');
 await p.addStyleTag({path:'weather-companion.css'});
 await p.addStyleTag({content:'.nova-speech,.nova-companion{display:none} .nova-float{width:320px!important;left:40px!important;top:80px!important;transform:none!important}.nova-hello{right:25%;top:-20px}'});
 await p.addScriptTag({path:'js/weather-companion.js'});
 await p.waitForSelector('.nova-hello',{timeout:4000});
 assert.equal(await p.locator('.nova-hello').textContent(),'Good evening!');
 await p.screenshot({path:'../../outputs/nova295.png'});
 await p.clock.fastForward(450);
 await p.screenshot({path:'../../outputs/nova-wave295.png'});
 await p.clock.fastForward(30550);
 assert.ok(await p.locator('.nova-float').getAttribute('data-action'));
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.clock.fastForward(32000);
 assert.equal(await p.locator('.nova-float .nova-minute').getAttribute('transform'),'rotate(6.3 158 150)');
 assert.equal(await p.locator('.nova-float svg').evaluate(e=>getComputedStyle(e).animationName),'none');
 console.log('PASS clock and surprises');
 }finally{await browser.close()}
})();
