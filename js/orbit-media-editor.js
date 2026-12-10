// Local image editing. Edits are baked into the uploaded file, not captions.
let orbitEditorItem=null,orbitEditorCanvas=null,orbitEditorMode='draw',orbitEditorHistory=[],orbitEditorPointer=false,orbitEditorBusy=false;
let orbitEditorBase=null,orbitEditorLayers=[],orbitEditorSelected=null,orbitEditorLast=null,orbitEditorDrag=null,orbitEditorFrame=0;
function orbitBlobFromData(url){const [head,data]=url.split(',');return new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:head.match(/:(.*?);/)[1]});}
function orbitImage(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Could not load this image.'));img.src=url;});}
function orbitSaveCaption(){const item=mediaPreviewList[currentPreviewIndex];if(item)item.caption=document.getElementById('media-preview-caption-input')?.value||'';}
function orbitUpdateEditedImage(item,canvas){
    if(item.thumbUrl?.startsWith('blob:'))URL.revokeObjectURL(item.thumbUrl);item.thumbUrl='';item.previewFile=null;
    if(item.url?.startsWith('blob:'))URL.revokeObjectURL(item.url);
    item.file=orbitBlobFromData(canvas.toDataURL('image/jpeg',.94));item.url=URL.createObjectURL(item.file);item.rotation=0;item.name=item.name.replace(/\.[^.]+$/,'')+'.jpg';
}
// Selection and album dispatch are owned by media-preview.js. The editor only
// changes the selected item's pixels; it must never split an album into sends.
async function snapCameraToPreview(){
    const video=document.getElementById('live-camera-video');if(!video?.videoWidth){showToast('Wait for the camera to start.');return;}
    const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;canvas.getContext('2d').drawImage(video,0,0);
    closeLiveCameraModal();const file=orbitBlobFromData(canvas.toDataURL('image/jpeg',.94));
    openMediaPreviewScreen([{file,url:URL.createObjectURL(file),type:'image',name:`Photo_${Date.now()}.jpg`}]);
}
async function openOrbitMediaEditor(mode='draw'){
    orbitSaveCaption();const item=mediaPreviewList[currentPreviewIndex];if(!item||item.type!=='image'){showToast('This editor is available for photos.');return;}
    if(orbitEditorBusy)return;orbitEditorBusy=true;
    try{
        const img=await orbitImage(item.url);if(mediaPreviewList[currentPreviewIndex]!==item)return;
        orbitEditorItem=item;orbitEditorCanvas=document.getElementById('orbit-editor-canvas');
        const rotated=item.rotation%180!==0,w=rotated?img.height:img.width,h=rotated?img.width:img.height,scale=Math.min(1,2400/Math.max(w,h));
        orbitEditorCanvas.width=Math.round(w*scale);orbitEditorCanvas.height=Math.round(h*scale);
        const ctx=orbitEditorCanvas.getContext('2d');ctx.save();ctx.translate(orbitEditorCanvas.width/2,orbitEditorCanvas.height/2);ctx.rotate(item.rotation*Math.PI/180);ctx.drawImage(img,-img.width*scale/2,-img.height*scale/2,img.width*scale,img.height*scale);ctx.restore();
        orbitEditorBase=document.createElement('canvas');orbitEditorBase.width=orbitEditorCanvas.width;orbitEditorBase.height=orbitEditorCanvas.height;orbitEditorBase.getContext('2d').drawImage(orbitEditorCanvas,0,0);orbitEditorLayers=[];orbitEditorSelected=null;orbitEditorHistory=[];orbitRememberEdit();setOrbitEditorMode(mode);document.getElementById('modal-orbit-editor').classList.add('active');
    }catch(error){showToast(error.message,'error');}finally{orbitEditorBusy=false;}
}
function setOrbitEditorMode(mode){orbitEditorMode=mode;document.querySelectorAll('[data-editor-mode]').forEach(b=>b.classList.toggle('active',b.dataset.editorMode===mode));document.getElementById('orbit-editor-text').classList.toggle('hide',mode!=='text');document.getElementById('orbit-editor-stickers').classList.toggle('hide',mode!=='sticker');document.getElementById('orbit-editor-filters').classList.toggle('hide',mode!=='filter');document.getElementById('orbit-editor-help').textContent={draw:'Draw on the photo. Use Undo to remove the last stroke.',text:'Enter text, then tap the photo to place it.',sticker:'Choose an emoji, then tap the photo to place it.',filter:'Choose a filter. The actual photo pixels will change.'}[mode];}
function orbitRenderEditor(){
 const ctx=orbitEditorCanvas.getContext('2d');ctx.clearRect(0,0,orbitEditorCanvas.width,orbitEditorCanvas.height);ctx.drawImage(orbitEditorBase,0,0);
 for(const layer of orbitEditorLayers){ctx.save();ctx.translate(layer.x,layer.y);ctx.rotate(layer.angle||0);ctx.font='700 '+layer.size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  if(layer.image)ctx.drawImage(layer.image,-layer.size/2,-layer.size*layer.image.height/layer.image.width/2,layer.size,layer.size*layer.image.height/layer.image.width);else{ctx.fillStyle=layer.color;ctx.strokeStyle='#0008';ctx.lineWidth=Math.max(1,layer.size/32);ctx.strokeText(layer.text,0,0);ctx.fillText(layer.text,0,0);}ctx.restore();}
}
function orbitRememberEdit(){const row={base:orbitEditorBase.toDataURL('image/png'),layers:orbitEditorLayers.map(x=>({...x}))};orbitEditorHistory.push(row);while(orbitEditorHistory.length>6||orbitEditorHistory.length>1&&orbitEditorHistory.reduce((sum,x)=>sum+x.base.length,0)>12*1024*1024)orbitEditorHistory.shift();}
async function undoOrbitMediaEdit(){if(orbitEditorBusy||orbitEditorHistory.length<2)return;orbitEditorBusy=true;try{orbitEditorHistory.pop();const row=orbitEditorHistory.at(-1),img=await orbitImage(row.base);orbitEditorBase.getContext('2d').clearRect(0,0,orbitEditorBase.width,orbitEditorBase.height);orbitEditorBase.getContext('2d').drawImage(img,0,0);orbitEditorLayers=row.layers.map(x=>({...x}));orbitEditorSelected=null;orbitRenderEditor();}finally{orbitEditorBusy=false;}}
function orbitEditorPosition(event){const bounds=orbitEditorCanvas.getBoundingClientRect();return[(event.clientX-bounds.left)*orbitEditorCanvas.width/bounds.width,(event.clientY-bounds.top)*orbitEditorCanvas.height/bounds.height];}
async function orbitEditorPointerDown(event){
 if(orbitEditorBusy||!orbitEditorItem||orbitEditorMode==='filter')return;event.preventDefault();const [x,y]=orbitEditorPosition(event);orbitEditorCanvas.setPointerCapture(event.pointerId);
 const hit=[...orbitEditorLayers].reverse().find(layer=>Math.abs(x-layer.x)<Math.max(layer.size/2,layer.text?.length*layer.size*.28||0)&&Math.abs(y-layer.y)<layer.size*.65);
 if(hit&&orbitEditorMode!=='draw'){orbitEditorSelected=hit;orbitEditorDrag={x:x-hit.x,y:y-hit.y};orbitEditorPointer=true;return;}
 const color=document.getElementById('orbit-editor-color').value;
 if(orbitEditorMode==='draw'){
  orbitEditorPointer=true;orbitEditorLast={x,y};const ctx=orbitEditorBase.getContext('2d');ctx.beginPath();ctx.moveTo(x,y);ctx.strokeStyle=color;ctx.lineWidth=Number(document.getElementById('orbit-editor-brush')?.value||5)*orbitEditorCanvas.width/orbitEditorCanvas.getBoundingClientRect().width;ctx.lineCap='round';ctx.lineJoin='round';ctx.lineTo(x+.01,y+.01);ctx.stroke();orbitRenderEditor();
 }else{
  const text=orbitEditorMode==='text'?document.getElementById('orbit-editor-text').value:document.getElementById('orbit-editor-emoji').value;if(!text.trim()){showToast('Enter text first.');return;}
  let image=null;const item=orbitEditorItem;const file=orbitEditorMode==='sticker'?window.OrbitEmojiFiles?.[text]:null;if(file){try{image=await orbitImage('assets/emoji/'+file);}catch(_){}}if(orbitEditorItem!==item)return;
  const layer={text,image,x,y,size:orbitEditorCanvas.width/8,color,angle:0};orbitEditorLayers.push(layer);orbitEditorSelected=layer;orbitRenderEditor();orbitRememberEdit();
 }
}
function orbitEditorPointerMove(event){
 if(!orbitEditorPointer)return;event.preventDefault();const [x,y]=orbitEditorPosition(event);
 if(orbitEditorDrag&&orbitEditorSelected){orbitEditorSelected.x=Math.max(0,Math.min(orbitEditorCanvas.width,x-orbitEditorDrag.x));orbitEditorSelected.y=Math.max(0,Math.min(orbitEditorCanvas.height,y-orbitEditorDrag.y));}
 else {const ctx=orbitEditorBase.getContext('2d');for(const sample of event.getCoalescedEvents?.()||[event]){const [sx,sy]=orbitEditorPosition(sample);const last=orbitEditorLast;ctx.quadraticCurveTo(last.x,last.y,(last.x+sx)/2,(last.y+sy)/2);ctx.stroke();ctx.beginPath();ctx.moveTo((last.x+sx)/2,(last.y+sy)/2);orbitEditorLast={x:sx,y:sy};}}
 if(!orbitEditorFrame)orbitEditorFrame=requestAnimationFrame(()=>{orbitEditorFrame=0;if(orbitEditorCanvas&&orbitEditorBase)orbitRenderEditor();});
}
function orbitEditorPointerUp(){if(!orbitEditorPointer)return;if(!orbitEditorDrag&&orbitEditorLast){const ctx=orbitEditorBase.getContext('2d');ctx.lineTo(orbitEditorLast.x,orbitEditorLast.y);ctx.stroke();}orbitEditorPointer=false;orbitEditorDrag=null;orbitRenderEditor();orbitRememberEdit();}
function orbitResizeLayer(value){if(!orbitEditorSelected)return;orbitEditorSelected.size=Math.max(24,orbitEditorCanvas.width*Number(value)/400);orbitRenderEditor();}
function orbitRotateLayer(){if(!orbitEditorSelected)return;orbitEditorSelected.angle+=Math.PI/12;orbitRenderEditor();orbitRememberEdit();}
function orbitDeleteLayer(){if(!orbitEditorSelected)return;orbitEditorLayers=orbitEditorLayers.filter(x=>x!==orbitEditorSelected);orbitEditorSelected=null;orbitRenderEditor();orbitRememberEdit();}
async function orbitAddOverlayImage(input){try{const file=input.files?.[0];if(!file)return;if(file.size>12*1024*1024)throw Error('Choose an overlay under 12 MB.');const url=URL.createObjectURL(file);try{const image=await orbitImage(url);if(!orbitEditorItem)return;const layer={image,x:orbitEditorCanvas.width/2,y:orbitEditorCanvas.height/2,size:orbitEditorCanvas.width*.35,angle:0};orbitEditorLayers.push(layer);orbitEditorSelected=layer;orbitRenderEditor();orbitRememberEdit();}finally{URL.revokeObjectURL(url);}}catch(error){showToast(error.message,'error');}finally{input.value='';}}
async function applyOrbitMediaFilter(filter){
    if(orbitEditorBusy)return;orbitEditorBusy=true;
    try{const img=await orbitImage(orbitEditorBase.toDataURL());const ctx=orbitEditorBase.getContext('2d');ctx.filter={vivid:'saturate(1.5) contrast(1.1)',mono:'grayscale(1)',warm:'sepia(.35) saturate(1.25)',bright:'brightness(1.2)'}[filter]||'none';ctx.drawImage(img,0,0);ctx.filter='none';orbitRenderEditor();orbitRememberEdit();}
    finally{orbitEditorBusy=false;}
}
function closeOrbitMediaEditor(){document.getElementById('modal-orbit-editor').classList.remove('active');orbitEditorItem=null;orbitEditorPointer=false;orbitEditorHistory=[];orbitEditorLayers=[];orbitEditorSelected=null;orbitEditorBase=null;cancelAnimationFrame(orbitEditorFrame);orbitEditorFrame=0;}
function applyOrbitMediaEdits(){if(orbitEditorBusy||!orbitEditorItem)return;if(mediaPreviewList[currentPreviewIndex]!==orbitEditorItem){closeOrbitMediaEditor();return;}orbitUpdateEditedImage(orbitEditorItem,orbitEditorCanvas);closeOrbitMediaEditor();renderPreviewCarousel();renderPreviewThumbStrip();}
function promptPreviewTextOverlay(){openOrbitMediaEditor('text');}
function togglePreviewDoodle(){openOrbitMediaEditor('draw');}
function triggerAiRestyle(){openOrbitMediaEditor('filter');}
function openOrbitStickerEditor(){openOrbitMediaEditor('sticker');}
async function downloadPreviewMedia(){
    const item=mediaPreviewList[currentPreviewIndex];if(!item)return;
    let url=item.url;
    if(item.type==='image'&&item.rotation)url=await bakeImageRotation(url,item.rotation);
    const link=document.createElement('a');link.href=url;link.download=item.name||'Orbit-photo.jpg';link.click();
}
function toggleViewOnceMode(){
    const item=mediaPreviewList[currentPreviewIndex];if(!item)return;
    if(item.type!=='image'||isGroupChat||isSelfChat){showToast('View once is available for photos in direct chats.');return;}
    item.viewOnce=!item.viewOnce;isViewOnceActive=item.viewOnce;document.getElementById('btn-view-once-toggle').classList.toggle('active',item.viewOnce);document.getElementById('btn-view-once-toggle').setAttribute('aria-pressed',String(item.viewOnce));document.getElementById('preview-view-once-hint').classList.toggle('hide',!item.viewOnce);
}
const orbitEditorStage=document.getElementById('orbit-editor-canvas');
orbitEditorStage.addEventListener('pointerdown',orbitEditorPointerDown);orbitEditorStage.addEventListener('pointermove',orbitEditorPointerMove);
orbitEditorStage.addEventListener('pointerup',orbitEditorPointerUp);orbitEditorStage.addEventListener('pointercancel',orbitEditorPointerUp);

const orbitOriginalViewOnceOpen=window.openViewOnceMedia;
let orbitViewOnceBusy=false;
window.openViewOnceMedia=async function(msgId,url,isOwn=false){
    if(orbitViewOnceBusy)return;
    if(isOwn){orbitOriginalViewOnceOpen(msgId,url,true);return;}
    orbitViewOnceBusy=true;
    try{
        const allowed=await orbitRpc('orbit_claim_view_once',{message_key:msgId});
        if(!allowed){showToast('This view-once photo has already been opened or is unavailable.');return;}
        orbitOriginalViewOnceOpen(msgId,url,false);
    }catch(error){showToast(`Could not open photo: ${error.message}`,'error');}
    finally{orbitViewOnceBusy=false;}
};

function orbitFitPhotoPreview(){const modal=document.getElementById('modal-media-preview');if(!modal?.classList.contains('active'))return;modal.style.setProperty('--orbit-preview-height',`${window.visualViewport?.height||window.innerHeight}px`);modal.style.setProperty('--orbit-preview-top',`${window.visualViewport?.offsetTop||0}px`);}
window.visualViewport?.addEventListener('resize',orbitFitPhotoPreview);window.visualViewport?.addEventListener('scroll',orbitFitPhotoPreview);window.addEventListener('resize',orbitFitPhotoPreview);
