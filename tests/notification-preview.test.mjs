import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sealNotificationPreviews,notificationSnippet} from '../js/notification-preview.mjs';
test('notification snippets keep media meaningful and view-once private',()=>{
 assert.equal(notificationSnippet({type:'image',text:'Beach',attachments:[]}), 'Photo · Beach');
 assert.equal(notificationSnippet({metadata:{orbit_sticker:true}}),'Sticker');
 assert.equal(notificationSnippet({metadata:{orbit_media:'gif'}}),'GIF');
 assert.equal(notificationSnippet({text:'secret',attachments:[{view_once:true}]}),'View-once media');
});
test('device previews expose no readable text and authenticate message, room and device binding',async()=>{
 const pair=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
 const public_key=Buffer.from(await crypto.subtle.exportKey('spki',pair.publicKey)).toString('base64');
 const device={user_id:crypto.randomUUID(),installation_id:crypto.randomUUID(),binding:crypto.randomUUID(),public_key};
 const row={id:crypto.randomUUID(),room:'room',sender_id:crypto.randomUUID()};
 const [box]=await sealNotificationPreviews({row,content:{type:'text',text:'PRIVATE_TEST_TEXT'},title:'Alex',devices:[device]});
 assert.ok(!JSON.stringify(box).includes('PRIVATE_TEST_TEXT'));assert.ok(!JSON.stringify(box).includes('Alex'));
 const secret=await crypto.subtle.decrypt({name:'RSA-OAEP'},pair.privateKey,Buffer.from(box.k,'base64'));
 const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['decrypt']);
 const decrypt=(id=row.id,binding=box.b,c=box.c)=>crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(box.n,'base64'),additionalData:new TextEncoder().encode(`orbit-notification-v1|${id}|${row.room}|${box.u}|${box.i}|${binding}`)},key,Buffer.from(c,'base64'));
 const plain=JSON.parse(new TextDecoder().decode(await decrypt()));assert.equal(plain.body,'PRIVATE_TEST_TEXT');assert.equal(plain.title,'Alex');
 await assert.rejects(decrypt(crypto.randomUUID()));await assert.rejects(decrypt(row.id,crypto.randomUUID()));
 const damaged=Buffer.from(box.c,'base64');damaged[0]^=1;await assert.rejects(decrypt(row.id,box.b,damaged.toString('base64')));
 assert.ok(JSON.stringify(box).length<3000);
});
