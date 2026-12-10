const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
function source(){const c=vm.createContext({File,Blob,WeakSet,Error,Array,setTimeout,clearTimeout});vm.runInContext(fs.readFileSync('js/media-source.js','utf8'),c);return c.OrbitMediaSource;}
test('120 photos preserve picker order across bounded albums and byte boundaries',async()=>{
 const media=source(),files=Array.from({length:120},(_,i)=>new File([String(i)],'Photo-'+i+'.png',{type:'image/png'}));
 const captured=await media.capture(files);assert.deepEqual(Array.from(captured,f=>f.name),files.map(f=>f.name));assert.deepEqual(await Promise.all(Array.from(captured,f=>f.text())),files.map((_,i)=>String(i)));
 const batches=media.batches(captured.map(file=>({file})));assert.deepEqual(Array.from(batches,b=>b.length),[50,50,20]);assert.deepEqual(Array.from(batches).flat().map(i=>i.file.name),files.map(f=>f.name));
 assert.deepEqual(Array.from(media.batches([{file:{size:49*1024*1024}},{file:{size:49*1024*1024}}]),b=>b.length),[1,1]);
 assert.throws(()=>media.validate(Array(251).fill(files[0])));assert.throws(()=>media.validate([{size:50*1024*1024}]));
});
test('partial queue failure reports accepted photos so retry cannot duplicate them',async()=>{
 const code=fs.readFileSync('js/chat/chat-dispatcher.js','utf8'),start=code.indexOf('async function queueMediaMessage('),end=code.indexOf('let _lastQueuedMediaTime',start),media=source(),accepted=[];
 const c=vm.createContext({OrbitMediaSource:media,Error,Array,_queueMediaAlbum:async(items,caption)=>{if(accepted.length===1)throw Error('Synthetic queue failure');accepted.push({items,caption});}});vm.runInContext(code.slice(start,end),c);
 const items=Array.from({length:120},(_,i)=>({file:new File(['x'],String(i))}));await assert.rejects(c.queueMediaMessage(items,'Trip'),e=>e.queuedMediaCount===50);assert.equal(accepted.length,1);assert.equal(accepted[0].caption,'Trip');assert.deepEqual(Array.from(accepted[0].items,i=>i.file.name),items.slice(0,50).map(i=>i.file.name));
});
