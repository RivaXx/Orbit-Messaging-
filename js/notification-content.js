(() => {
 const object=value=>{if(typeof value==='string')try{return JSON.parse(value);}catch(_){return null;}return value;};
 function preview(msg){
  if(msg?._e2ee_locked||msg?._e2ee_error)return 'You have a new encrypted message.';
  if(!msg)return 'You have a new message.';
  const metadata=object(msg.metadata)||{},raw=object(msg.attachments),files=Array.isArray(raw)?raw:[];
  let label='';
  if(metadata.orbit_sticker||metadata.orbit_media==='sticker'||msg.type==='sticker')label='Sticker';
  else if(metadata.orbit_gif||metadata.orbit_media==='gif'||msg.type==='gif'||files.some(f=>f.mime==='image/gif'))label='GIF';
  else if(files.length){const types=files.map(f=>f.mime?.startsWith('image/')?'Photo':f.mime?.startsWith('video/')?'Video':f.type==='voice'?'Voice message':f.mime?.startsWith('audio/')?'Audio':f.type==='image'?'Photo':f.type==='video'?'Video':'Document');label=files.length===1?types[0]:types.every(t=>t==='Photo')?`${files.length} photos`:types.every(t=>t==='Video')?`${files.length} videos`:`${files.length} attachments`;}
  else label=({image:'Photo',video:'Video',audio:'Audio',voice:'Voice message',file:'Document'})[msg.type]||'';
  const text=String(msg.text||'').trim();
  if(!label)return text||'You have a new message.';
  return text&&!/^(sticker|gif|photo|image|video|attachment|attachments|voice message|audio|document)$/i.test(text)?`${label} · ${text.slice(0,400)}`:label;
 }
 window.OrbitNotificationContent={preview};
})();
