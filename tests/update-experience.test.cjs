const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const release={versionName:'1.9.0',versionCode:190,sha256:'a'.repeat(64),downloadUrl:'https://github.com/RivaXx/Orbit-Messaging-/releases/download/v1.9.0/Orbit-Messenger-v1.9.0.apk'};
function setup(bridge,fetch){const c=vm.createContext({Date,AbortSignal,setTimeout,clearTimeout,fetch,window:{addEventListener(){},OrbitDevice:bridge},OrbitDevice:bridge,document:{addEventListener(){},getElementById:()=>null,createElement(){throw Error('Current-version background checks must not open a dialog');}}});vm.runInContext(fs.readFileSync('js/orbit-release.js','utf8'),c);return c.window.OrbitRelease;}
test('older bridge falls back to independent GitHub manifest when the primary update connection times out',async()=>{
 const calls=[];const api=setup(async method=>{if(method==='versionCode')return 190;throw Error('Unknown device action');},async url=>{calls.push(url);if(url.includes('vercel'))throw new DOMException('signal timed out','TimeoutError');return {ok:true,json:async()=>release};});
 await api.check(false);assert.equal(calls.length,2);assert.match(calls[1],/^https:\/\/raw\.githubusercontent\.com\/RivaXx\/Orbit-Messaging-\/main\/orbit-update.json$/);
});
test('native release check avoids WebView fetch and stays silent when installed version is current',async()=>{
 const calls=[];const api=setup(async method=>{
  calls.push(method);
  if(method==='pendingUpdate')return null;
  return method==='versionCode'?190:release;
 },()=>{throw Error('Native checks must not rely on WebView networking');});
 await api.check(false);
 assert.deepEqual(calls.sort(),['checkUpdate','pendingUpdate','versionCode']);
});

test('a saved update can be reopened offline',async()=>{
 const nodes=new Map(['h2','[role=status]','ul','[data-install]'].map(key=>[key,{replaceChildren(){}}]));
 const view={open:false,showModal(){this.open=true;},querySelector:key=>nodes.get(key)};
 const calls=[];
 const bridge=async method=>{calls.push(method);return release;};
 const context=vm.createContext({Date,setTimeout,window:{OrbitDevice:bridge,addEventListener(){}},
  OrbitDevice:bridge,document:{addEventListener(){},getElementById:()=>view}});
 vm.runInContext(fs.readFileSync('js/orbit-release.js','utf8'),context);
 await context.window.OrbitRelease.check(true);
 assert.deepEqual(calls,['pendingUpdate']);
 assert.equal(view.open,true);
 assert.equal(nodes.get('[data-install]').textContent,'Install saved update');
});
