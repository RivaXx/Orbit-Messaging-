const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(){const c=vm.createContext({window:{},Intl});for(const file of ['js/emoji-art.js','js/emoji-runtime.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);return c.window.OrbitEmoji;}
test('emoji-only detection preserves family sequences, skin tones, flags and keycaps without treating ordinary text as emoji',()=>{
 const e=setup();for(const text of ['😀','😀 ❤️ 🎉','👨‍👩‍👧‍👦','👍🏽','🇮🇳','1️⃣'])assert.ok(e.only(text).length,text);
 for(const text of ['hello 😀','123','#','<img>','😀!','', '😀'.repeat(25)])assert.equal(e.only(text).length,0,text);
});
test('bundled emoji art has a PNG for every mapped glyph and retains Unicode text fallback',()=>{
 const e=setup();assert.ok(Object.keys(e.files).length>=90);for(const file of Object.values(e.files)){const bytes=fs.readFileSync('assets/emoji/'+file);assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.ok(bytes.equals(fs.readFileSync('apk/assets/emoji/'+file)),'Native and web emoji art differ');}
 assert.match(e.markup('😀'),/alt="😀"/);assert.match(e.markup('🇮🇳'),/orbit-emoji-glyph.*🇮🇳/);assert.ok(!e.markup('<script>bad</script>').includes('<script>'));assert.match(fs.readFileSync('assets/emoji/LICENSE','utf8'),/Microsoft/);
});

test('mixed text keeps joined emoji intact with distinct motion and escaped text',()=>{
 const e=setup();
 for(const item of ['👨‍👩‍👧‍👦','🧑🏾‍🚀','🇮🇳','1️⃣','🫶🏽','🙂‍↕️']){
   const html=e.inline('Hi '+item+'!');
   assert.equal(html.split('orbit-motion').length,2);
   assert.ok(html.includes(item));
 }
 assert.match(e.inline('Hi ❤️'),/om-pulse/);
 assert.match(e.inline('Hi 👋'),/om-wave/);
 assert.equal(e.inline('2 + 2 = 4 &lt;ok&gt;'),'2 + 2 = 4 &lt;ok&gt;');
});
