const {test}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function env(...files){
 const c={URL,console};c.window=c;vm.createContext(c);
 for(const path of files)vm.runInContext(fs.readFileSync(path,'utf8'),c);
 return c;
}
test('hands-free tasks restrict timers, editor actions and checklists',()=>{
 const {task}=env('js/orbit-voice.js').OrbitVoice;
 for(const [q,n] of [['start a five minute timer',300],['set a timer for 15 seconds',15],['start a timer for one hour',3600]])assert.equal(task(q)?.seconds,n);
 for(const q of ['start a timer for 0 seconds','set a timer for 25 hours','send this note','delete my chats'])assert.equal(task(q),null);
 assert.equal(task('make a checklist milk, bread and eggs').items.length,3);
 assert.equal(task('find in code total').text,'total');
 assert.equal(task('run html').action,'run html');
});
test('preview cards keep destinations explicit without contacting the linked host',()=>{
 const src=fs.readFileSync('js/chat/chat-feed.js','utf8');
 const card=vm.runInNewContext(src.slice(src.indexOf('function orbitLinkCard('),src.indexOf("if(typeof document!=='undefined')",src.indexOf('function orbitLinkCard(')))+';orbitLinkCard',{URL});
 assert.match(card('See https://instagram.com/reel/key?item=2&x=4.'),/Instagram · Reel/);
 assert.match(card('https://github.com/org/repo'),/org \/ repo/);
 assert.doesNotMatch(card('https://unknown.com/%3Cscript%3E'),/<script>/);
 for(const input of ['javascript:alert(1)','https://friend@fake.net','no links','\x60https://example.com\x60'])assert.equal(card(input),'');
});
test('more language grammars and HTML containing a markdown checklist',()=>{
 const c=env('assets/vendor/highlight.min.js','assets/vendor/highlight-vbscript.min.js','assets/vendor/notes-languages.min.js','js/orbit-note-code.js');
 assert.ok(c.hljs.listLanguages().length>=80);
 for(const [src,lang]of [['fun main() {}','kotlin'],['fn main() {}','rust'],['void setup() {}','arduino'],['<html>\n- [x] done\n</html>','xml'],['Write-Host "one"','powershell']]){
 assert.equal(c.OrbitNoteCode.detect(src),lang);
 assert.ok(c.hljs.highlight(src,{language:lang}).value.includes('hljs-'));
 }
});
