import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import * as pgp from '../assets/vendor/openpgp.min.mjs';
import {createOrbitCryptoEngine} from '../js/e2ee-core.mjs';
let a,b,c,ra,rb,rc,wire;
const passA='synthetic-only-recovery-passphrase-A',passB='synthetic-only-recovery-passphrase-B';
const ctx={id:'33333333-3333-4333-8333-333333333333',sender_id:'11111111-1111-4111-8111-111111111111',room:'synthetic-room',revision:1};
before(async()=>{a=createOrbitCryptoEngine(pgp);b=createOrbitCryptoEngine(pgp);c=createOrbitCryptoEngine(pgp);ra=await a.generate(ctx.sender_id,passA);rb=await b.generate('22222222-2222-4222-8222-222222222222',passB);rc=await c.generate('44444444-4444-4444-8444-444444444444','synthetic-only-recovery-passphrase-C');wire=await a.encrypt(ctx,{type:'text',text:'Confidential synthetic text'},[ra,rb]);});
test('signed encryption hides plaintext and supports only the actual recipients',async()=>{
 assert.equal((await b.decrypt(ctx,wire.ciphertext,ra)).text,'Confidential synthetic text');
 assert.equal((await a.decrypt(ctx,wire.ciphertext,ra)).text,'Confidential synthetic text');
 assert.ok(!wire.ciphertext.includes('Confidential synthetic text'));
 await assert.rejects(c.decrypt(ctx,wire.ciphertext,ra));
});

test('notification device certificates reject a substituted RSA key, binding or signing account',async()=>{
 const device={user_id:ra.user_id,installation_id:crypto.randomUUID(),binding:crypto.randomUUID(),public_key:'synthetic-public-key'};
 device.signature=await a.certifyNotificationKey(device);
 assert.equal(await b.verifyNotificationKey(device,ra),true);
 await assert.rejects(b.verifyNotificationKey({...device,public_key:'substituted'},ra));
 await assert.rejects(b.verifyNotificationKey({...device,binding:crypto.randomUUID()},ra));
 await assert.rejects(b.verifyNotificationKey(device,rb));
 await assert.rejects(b.certifyNotificationKey(device));
});
test('sender signatures and conversation/message/revision binding reject substitution and replay',async()=>{
 await assert.rejects(b.decrypt(ctx,wire.ciphertext,{...rc,user_id:ra.user_id}));
 for(const change of [{room:'other-room'},{id:'55555555-5555-4555-8555-555555555555'},{revision:2}])await assert.rejects(b.decrypt({...ctx,...change},wire.ciphertext,ra));
});
test('altered encrypted message data fails instead of returning unverified content',async()=>{
 const bad=wire.ciphertext.replace(/\n([A-Za-z0-9+/]{40,})/,(_,row)=>'\n'+(row[0]==='A'?'B':'A')+row.slice(1));
 assert.notEqual(bad,wire.ciphertext);await assert.rejects(b.decrypt(ctx,bad,ra));
});
test('encrypted backup recovers keys, rejects wrong passwords and binds the account',async()=>{
 const recovered=createOrbitCryptoEngine(pgp);
 assert.ok(!JSON.stringify(rb.backup).includes('PRIVATE KEY'));assert.ok(!JSON.stringify(rb.backup).includes(passB));
 await assert.rejects(recovered.unlock(rb.user_id,rb,rb.backup,'wrong-but-long-synthetic-passphrase'));
 await assert.rejects(recovered.unlock(ra.user_id,rb,rb.backup,passB));
 await assert.rejects(recovered.unlock(rb.user_id,rb,{...rb.backup,iterations:1},passB));
 await recovered.unlock(rb.user_id,rb,rb.backup,passB);
 assert.equal((await recovered.decrypt(ctx,wire.ciphertext,ra)).text,'Confidential synthetic text');
 recovered.lock();await assert.rejects(recovered.decrypt(ctx,wire.ciphertext,ra));
});
test('encrypted files require their signed parent digest and authentic sender',async()=>{
 const input=new TextEncoder().encode('Private synthetic file'),file=await a.encryptFile(input,[ra,rb]);
 assert.deepEqual(await b.decryptFile(file.ciphertext,file.digest,ra),input);
 const bad=file.ciphertext.slice();bad[Math.floor(bad.length/2)]^=1;
 await assert.rejects(b.decryptFile(bad,file.digest,ra));
 await assert.rejects(b.decryptFile(file.ciphertext,file.digest,{...rc,user_id:ra.user_id}));
 await assert.rejects(c.decryptFile(file.ciphertext,file.digest,ra));
});
test('a device-bound chat key unlocks without deriving a passphrase key and rejects tampering',async()=>{
 const box=await b.exportDeviceIdentity();
 assert.equal(box.secret.length,43);
 assert.ok(!JSON.stringify(box).includes(passB));
 assert.ok(!JSON.stringify(box).includes('PRIVATE KEY'));
 const subtle=Object.fromEntries(['importKey','decrypt'].map(name=>[name,crypto.subtle[name].bind(crypto.subtle)]));
 const recovered=createOrbitCryptoEngine(pgp,{subtle});
 await assert.rejects(recovered.unlockDevice(ra.user_id,ra,box));
 await assert.rejects(recovered.unlockDevice(rb.user_id,rb,{...box,ciphertext:(box.ciphertext[0]==='A'?'B':'A')+box.ciphertext.slice(1)}));
 await recovered.unlockDevice(rb.user_id,rb,box);
 assert.equal((await recovered.decrypt(ctx,wire.ciphertext,ra)).text,'Confidential synthetic text');
});
test('key fingerprints and sender recovery copies are mandatory',async()=>{
 await assert.rejects(a.encrypt(ctx,{type:'text',text:'x'},[rb]));
 await assert.rejects(a.encrypt(ctx,{type:'text',text:'x'},[ra,{...rb,fingerprint:'0'.repeat(64)}]));
 assert.deepEqual(Object.keys(a.status()).sort(),['fingerprint','user_id']);
});
