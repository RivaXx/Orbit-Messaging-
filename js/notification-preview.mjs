// Only encrypted notification snippets leave the sender. Device RSA public keys
// are scoped to the authenticated conversation; private keys stay on Android.
const utf8=new TextEncoder();
const b64=bytes=>{let text='';for(const b of bytes)text+=String.fromCharCode(b);return btoa(text);};
const unb64=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
export function notificationSnippet(content){
 const type=content.type,meta=content.metadata||{},attachments=content.attachments||[];
 if(attachments.some(a=>a?.view_once))return 'View-once media';
 if(type==='location')return 'Location shared';
 if(meta.orbit_sticker||meta.orbit_media==='sticker'||meta.sticker||meta.is_sticker||attachments.some(a=>a?.sticker||a?.type==='sticker'))return 'Sticker';
 if(meta.orbit_gif||meta.orbit_media==='gif'||meta.gif||meta.is_gif||attachments.some(a=>a?.mime==='image/gif'||a?.type==='gif')||/giphy\.com|tenor\.com/.test(content.text||''))return 'GIF';
 const label={image:'Photo',video:'Video',file:'File',audio:'Audio',voice:'Voice message',poll:'Poll',contact:'Contact',location:'Location shared'}[type];
 return (label?label+(content.text?' · '+content.text:''):content.text||'Message').slice(0,240);
}
export async function sealNotificationPreviews({row,content,devices,title,avatar,conversation='',crypto=globalThis.crypto}){
 const result=[];
 for(const device of devices.slice(0,80)){
  try{
   const box={v:1,u:device.user_id,i:device.installation_id,b:device.binding};
   const publicKey=await crypto.subtle.importKey('spki',unb64(device.public_key),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
   const secret=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
   try{
    const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt']);
    const aad=utf8.encode(`orbit-notification-v1|${row.id}|${row.room}|${box.u}|${box.i}|${box.b}`);
    const text=JSON.stringify({title:String(title||'Orbit user').slice(0,80),body:notificationSnippet(content),sender:row.sender_id,...(conversation?{conversation:String(conversation).slice(0,64)}:{}),avatar:String(avatar||'').slice(0,450)});
    box.k=b64(new Uint8Array(await crypto.subtle.encrypt({name:'RSA-OAEP'},publicKey,secret)));
    box.n=b64(iv);box.c=b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,utf8.encode(text))));
    result.push(box);
   }finally{secret.fill(0)}
  }catch(_){/* One revoked/bad device cannot block the encrypted chat message. */}
 }
 return result;
}
