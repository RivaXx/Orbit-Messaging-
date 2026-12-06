const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
test('painting cached chats neither initializes auth nor waits for an unresponsive SDK',async()=>{
 const source=fs.readFileSync(path.join(root,'js/rooms.js'),'utf8'),body=source.slice(source.indexOf('async function loadMainChats(')).match(/^async function loadMainChats[\s\S]*?^}/m)[0];
 let painted=0,cleared=0;const list={firstElementChild:null};
 const c=vm.createContext({AbortController,currentUser:{id:'self'},recentChatsController:null,document:{getElementById:()=>list},window:{},navigator:{onLine:true},localStorage:{getItem:()=>JSON.stringify([{roomId:'saved-room'}])},setTimeout:()=>1,clearTimeout:()=>cleared++,renderRecentChatsFromCache:()=>{painted++;list.firstElementChild={}},ensureSupabase:()=>{throw Error('Cached paint tried to initialize auth')}});
 vm.runInContext(body,c);await c.loadMainChats(true);assert.equal(painted,1);assert.equal(cleared,1);
});
test('bundled branding images are served offline without caching contact photo URLs',async()=>{
 const handlers={};let response,calls=0;
 const c=vm.createContext({importScripts(){},URL,Response,Promise,fetch:()=>{calls++;throw Error('offline');},self:{registration:{scope:'https://orbit.example/'},location:{origin:'https://orbit.example'},addEventListener:(k,fn)=>handlers[k]=fn},caches:{open:async()=>({match:async request=>String(request.url||request).includes('?')?null:new Response('cached brand image')})}});
 vm.runInContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),c);
 handlers.fetch({request:{method:'GET',url:'https://orbit.example/assets/brand/orbit.png'},respondWith:v=>response=v,waitUntil(){}});assert.equal(await (await response).text(),'cached brand image');assert.equal(calls,0);
 handlers.fetch({request:{method:'GET',url:'https://orbit.example/assets/brand/orbit.png?v=orbit-1.11.0'},respondWith:v=>response=v,waitUntil(){}});assert.equal(await (await response).text(),'cached brand image');assert.equal(calls,0);
 response=null;handlers.fetch({request:{method:'GET',url:'https://dhtbiggamuwoqurguhib.supabase.co/storage/v1/object/public/avatars/private.jpg'},respondWith:v=>response=v});assert.equal(response,null);
});
test('cached navigation stays usable when an online network request never responds',async()=>{
 const handlers={},cached=new Response('cached Orbit shell');let response;
 const c=vm.createContext({importScripts:()=>{},URL,Response,Promise,fetch:()=>new Promise(()=>{}),setTimeout:()=>{throw Error('Cached startup must not wait for a timeout');},
  self:{location:{origin:'https://orbit.example'},navigator:{onLine:true},addEventListener:(name,fn)=>handlers[name]=fn},
  caches:{open:async()=>({match:async()=>cached})}});
 vm.runInContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),c);
 handlers.fetch({request:{method:'GET',url:'https://orbit.example/',mode:'navigate'},waitUntil(){},respondWith:value=>response=value});
 assert.equal(await (await response).text(),'cached Orbit shell');
});
test('every deferred local script and stylesheet has an offline cache entry and exists on disk',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 const assets=[...html.matchAll(/<(script|link)\b[^>]*(?:src|href)="((?:js\/|assets\/vendor\/)[^"]+|[^"/]+\.css\?[^"]+)"[^>]*>/g)];
 assert.ok(assets.length>25);
 for(const [tag,type,url] of assets){if(type==='script')assert.match(tag,/\bdefer\b/);assert.ok(fs.existsSync(path.join(root,url.split('?')[0])),url);assert.ok(worker.includes('"./'+url+'"'),url);}
 assert.doesNotMatch(worker,/_polish-review/);
});

test('other HTML pages do not accidentally receive the cached main app shell',async()=>{
 const handlers={},cached=new Response('wrong app shell');let response;
 const c=vm.createContext({importScripts:()=>{},URL,Response,Promise,fetch:async()=>new Response('correct separate page'),setTimeout,
 self:{location:{origin:'https://orbit.example'},registration:{scope:'https://orbit.example/'},addEventListener:(name,fn)=>handlers[name]=fn},
 caches:{open:async()=>({match:async key=>key==='./index.html'?cached:null,put:async()=>{}})}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),c);
 handlers.fetch({request:{method:'GET',url:'https://orbit.example/other.html',mode:'navigate'},waitUntil(){},respondWith:value=>response=value});
 assert.equal(await(await response).text(),'correct separate page');
});
