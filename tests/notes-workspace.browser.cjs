const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{
 const p=await b.newPage({viewport:{width:360,height:740}});
 p.setDefaultTimeout(45000);
 p.on('pageerror',e=>console.error(e.message));
 await p.route('http://127.0.0.1:49292/',r=>r.fulfill({body:'<html></html>',contentType:'text/html'}));await p.goto('http://127.0.0.1:49292/');
 await p.setContent('<div id="modal-note" style="height:100dvh" class="active"><div class="note-editor"><header class="note-editor-header">Code</header><main class="note-editor-paper"><input id="note-title-inp"><textarea id="note-body-inp"></textarea></main></div></div>');
 for(const file of ['notes.css','power-update.css','studio.css'])await p.addStyleTag({content:fs.readFileSync(file,'utf8')});
 for(const file of ['assets/vendor/highlight.min.js','assets/vendor/highlight-vbscript.min.js','js/orbit-code-runner.js','js/orbit-note-code.js'])await p.addScriptTag({content:fs.readFileSync(file,'utf8')});
 await p.evaluate(()=>OrbitNoteCode.bind(document.querySelector('textarea')));
 const input=p.locator('#note-body-inp'),html='<html><title>My project</title><script>\nfunction launch(){}\n</script><p>'+('word '.repeat(80))+'</p></html>';
 await input.fill(html);await p.locator('[data-wrap]').click();await p.locator('[data-plus]').click();
 const metrics=await input.evaluate(e=>[e.clientWidth,e.scrollWidth,e.clientHeight,getComputedStyle(e).fontSize,e.wrap]);
 console.log(metrics);assert.ok(metrics[0]>100&&metrics[1]<=metrics[0]+1&&metrics[2]>80&&metrics[3]==='16px'&&metrics[4]==='soft');
 await p.locator('[data-find]').click();await p.getByLabel('Find in code').fill('word');await p.getByLabel('Next match').click();
 assert.equal(await input.evaluate(e=>e.selectionStart),html.indexOf('word')+5);
 await p.locator('[data-wrap]').click();
 const long=Array.from({length:20001},(_,i)=>'const row'+i+' = '+i+';').join('\n');
 await input.evaluate((e,src)=>{e.value=src;e.dispatchEvent(new Event("input",{bubbles:true}))},long);await p.getByLabel('Go to line number').fill('20001');
 await p.locator('[data-code-go]').click();
 assert.equal(await input.evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd)),'const row20000 = 20000;');
 await p.waitForFunction(()=>document.querySelector('.note-code-paint').textContent.includes('row20000'));
 assert.ok(await p.locator('.note-code-paint .hljs-keyword').count()>0);
 await input.fill(html);await p.waitForFunction(()=>document.querySelector('.note-code-tools [data-language]').textContent==='HTML / XML');
 await p.evaluate(()=>{window.data=[];window.OrbitDevice=async(m,a)=>{data.push([m,a]);return 'id'}});
 await p.locator('[data-save]').click();assert.equal(await p.locator('.code-save input').inputValue(),'My-project.html');
 await p.locator('.code-save [type=submit]').click();await p.waitForFunction(()=>window.data.length===3);const data=await p.evaluate(()=>window.data);
 assert.equal(Buffer.from(data[1][1].data,'base64').toString(),html);assert.equal(data[2][1].name,'My-project.html');
 await p.locator('[data-code-run]').click();await p.locator('[data-run]').click();
 assert.equal(await p.evaluate(()=>window.data.at(-1)[0]),'runHtmlOutput');
 for(const [language,source,output] of [['javascript','console.log(2+3)','5'],['json','{"x":2}','Valid JSON']]){
 await p.evaluate(({source,language})=>{delete window.OrbitDevice;OrbitCodeRunner.open({source,language})},{source,language});
 await p.locator('[data-run]').click();await p.waitForFunction(t=>document.querySelector('[data-output]').textContent.includes(t),output);
 }
 await p.evaluate(()=>OrbitCodeRunner.open({source:'const x=1;\nthrow Error("bad value")',language:'javascript'}));
 await p.locator('[data-run]').click();
 await p.waitForFunction(()=>document.querySelector('[data-output]').textContent.includes('bad value'));
 assert.match(await p.locator('[data-line]').textContent(),/line 2/);
 await p.evaluate(()=>OrbitCodeRunner.open({source:'body{background:rgb(9, 18, 27)}',language:'css'}));
 await p.locator('[data-run]').click();
 assert.equal(await p.frameLocator('iframe').locator('body').evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(9, 18, 27)');
 console.log('PASS wrap, zoom, search, HTML detection, Android bridge mock, JavaScript, JSON');
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(-400));process.exitCode=1});

