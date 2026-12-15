const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
function setup(){
 const ids=new Map(),opened=[],previews=[],toasts=[],openOptions=[];let previewActive=false;
 const element=tag=>({tag,children:[],value:'',attributes:{},classList:{add(){},contains:()=>false},setAttribute(name,value){this.attributes[name]=value},focus(){},append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},remove(){this.removed=true},click(){this.clicked=true}});
 const body=element('body'),input=element('input');ids.set('inp-orbit-share-photos',input);ids.set('modal-media-preview',{classList:{contains:()=>previewActive}});
 const c=vm.createContext({File,Blob,URL,URLSearchParams,crypto,console,setTimeout,clearTimeout,queueMicrotask,location:{href:'https://orbit.example/'},history:{replaceState(){}},
  document:{body,createElement:element,getElementById:id=>ids.get(id)||null,addEventListener(){}},window:{},currentUser:{id:'owner'},currentRoom:null,
  allRoomsMap:new Map([['room',{id:'room',is_direct:true,participants:['owner','peer']}]]),globalUsersMap:new Map([['peer',{display_name:'Recipient'}]]),myFriendsSet:new Set(),
  showToast:message=>toasts.push(message),resolveCanonicalRoomId:async()=> 'room',prepareMediaPreviewItems:async items=>items,releaseMediaPreviewItem(){},openMediaPreviewScreen:(items,destination)=>{previews.push(items);c.previewDestination=destination;previewActive=true;}});
 c.openChatRoom=async (room,title,avatar,self,peer,options)=>{opened.push(room);openOptions.push(options);c.currentRoom=room};
 vm.runInContext(fs.readFileSync(path.join(root,'js/media-source.js'),'utf8'),c);
 vm.runInContext(fs.readFileSync(path.join(root,'js/chat-data.js'),'utf8'),c);
 const buttons=()=>{const nodes=[];function visit(node){if(node.removed)return;if(node.tag==='button')nodes.push(node);for(const child of node.children||[])visit(child)}visit(body);return nodes};
 return {c,input,opened,previews,toasts,buttons,openOptions};
}
test('Gallery fallback captures files, asks for destination and opens preview without sending',async()=>{
 const {c,input,buttons,previews,opened}=setup();c.window.OrbitChatData.openPhotoPicker();assert.equal(input.clicked,true);
 input.files=[new File(['one'],'one.jpg',{type:'image/jpeg'}),new File(['two'],'two.jpg',{type:'image/jpeg'})];input.value='selected';
 await c.window.OrbitChatData.photosPicked(input);assert.equal(input.value,'');assert.equal(previews.length,0);assert.equal(opened.length,0);
 await buttons().find(button=>button.attributes['aria-label']==='Recipient').onclick();assert.deepEqual(opened,[]);assert.equal(previews.length,1);await c.previewDestination.navigate();assert.deepEqual(opened,['room']);assert.equal(previews[0].length,2);assert.equal(await previews[0][1].file.text(),'two');
});
test('Android Gallery notification is retried when it arrives during an empty inbox check',async()=>{
 const {c,buttons,previews}=setup();let resolveFirst,checks=0;
 c.OrbitDevice=c.window.OrbitDevice=method=>{
  assert.equal(method,'pendingShare');
  if(++checks===1)return new Promise(resolve=>{resolveFirst=resolve});
  return {id:'batch',files:[{name:'photo.png',type:'image/png',path:'/_orbit-native-share/photo-id'}]};
 };
 const pending=c.window.OrbitChatData.receiveAndroidShare();
 c.window.OrbitChatData.receiveAndroidShare();
 resolveFirst(null);await pending;await new Promise(resolve=>setImmediate(resolve));
 assert.equal(checks,2);assert.ok(buttons().some(button=>button.attributes['aria-label']==='Recipient'));assert.equal(previews.length,0);
});
test('Android Files shares keep the document name, MIME and bytes in the chat preview', async () => {
 const {c,buttons,previews,toasts}=setup();
 c.location.origin='https://orbit.example';
 c.AbortSignal=AbortSignal;
 c.OrbitDevice=c.window.OrbitDevice=async method=>method==='pendingShare'
  ? {id:'document-batch',files:[{name:'report.pdf',type:'application/pdf',path:'/_orbit-native-share/report-id'}]}
  : null;
 c.fetch=async url=>{
  assert.equal(url.pathname,'/_orbit-native-share/report-id');
  return {ok:true,blob:async()=>new Blob(['%PDF-example'],{type:'application/octet-stream'})};
 };
 await c.window.OrbitChatData.receiveAndroidShare();
 await buttons().find(button=>button.attributes['aria-label']==='Recipient').onclick();
 assert.deepEqual(toasts,[]);
 assert.equal(previews[0][0].type,'file');
 assert.equal(previews[0][0].file.name,'report.pdf');
 assert.equal(previews[0][0].file.type,'application/pdf');
 assert.equal(await previews[0][0].file.text(),'%PDF-example');
});
test('closing a Gallery selection during file copying cannot reopen a recipient picker',async()=>{
 const {c,input,buttons,previews}=setup();let release;const file=new File(['one'],'one.jpg');file.arrayBuffer=()=>new Promise(resolve=>release=resolve);input.files=[file];
 const pending=c.window.OrbitChatData.photosPicked(input);c.window.OrbitChatData.close();release(new TextEncoder().encode('one').buffer);await pending;
 assert.equal(buttons().length,0);assert.equal(previews.length,0);assert.equal(input.disabled,false);
});
test('switching account during Gallery capture never hands files to the new account',async()=>{
 const {c,input,buttons,previews,toasts}=setup();const file=new File(['one'],'one.jpg'),read=file.arrayBuffer.bind(file);file.arrayBuffer=async()=>{c.currentUser={id:'other'};return read()};input.files=[file];
 await c.window.OrbitChatData.photosPicked(input);assert.ok(!buttons().some(button=>button.attributes['aria-label']==='Recipient'));assert.equal(previews.length,0);assert.match(toasts.at(-1),/account or chat changed/);
});

test('Gallery to Note to Self requests media navigation and reaches preview',async()=>{
 const {c,input,buttons,previews,opened,toasts,openOptions}=setup();
 input.files=[new File(['photo'],'self.png',{type:'image/png'})];
 await c.window.OrbitChatData.photosPicked(input);
 await buttons().find(button=>button.attributes['aria-label']==='Note to Self').onclick();
 assert.deepEqual(opened,[]);assert.equal(previews.length,1);await c.previewDestination.navigate();assert.deepEqual(opened,['self_owner']);assert.equal(openOptions[0].sharedMedia,true);assert.deepEqual(toasts,[]);
});

test('Gallery preview opens even while chat navigation would never resolve',async()=>{
 const {c,input,buttons,previews}=setup();c.openChatRoom=()=>new Promise(()=>{});
 input.files=[new File(['image'],'photo.png',{type:'image/png'})];await c.window.OrbitChatData.photosPicked(input);
 await buttons().find(button=>button.attributes['aria-label']==='Recipient').onclick();
 assert.equal(previews.length,1);assert.equal(c.previewDestination.title,'Recipient');
});
