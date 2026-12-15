const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function editor(){const c={console};c.window=c;vm.createContext(c);for(const file of ['assets/vendor/highlight.min.js','assets/vendor/highlight-vbscript.min.js','js/orbit-note-code.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);return c;}
test('Notes detects VBA, HTML and JSON without altering source text',()=>{const c=editor();for(const [source,language] of [['print(42)','python'],['Sub Report()\nDim total As Long\ntotal = 42\nEnd Sub','vbscript'],['<!doctype html>\n<div>Literal & text</div>','xml'],['{"enabled":true,"count":42}','json']]){const before=source;assert.equal(c.OrbitNoteCode.detect(source),language);const result=c.hljs.highlight(source,{language,ignoreIllegals:true});assert.equal(result.code,before);assert.ok(result.value.includes('hljs-'));}assert.equal(c.OrbitNoteCode.detect('Remember to buy milk tomorrow'),null);});
test('highlighted code escapes HTML instead of executing pasted source',()=>{const c=editor();const source='<script>alert("test")</script>';const highlighted=c.hljs.highlight(source,{language:'xml',ignoreIllegals:true}).value;assert.ok(!highlighted.includes('<script>'));assert.ok(highlighted.includes('&lt;'));});

test('JSON formatting preserves large integers, duplicate keys and string whitespace',()=>{const c=editor();const source='{"large":9007199254740993,"a":1,"a":2,"text":"A B","empty":[]}';const formatted=c.OrbitNoteCode.formatJSON(source);assert.ok(formatted.includes('9007199254740993'));assert.equal((formatted.match(/"a"/g)||[]).length,2);assert.ok(formatted.includes('"A B"'));assert.ok(formatted.includes('[]'));assert.throws(()=>c.OrbitNoteCode.formatJSON('{invalid}'));});

test('checklists containing markup and comparison signs stay interactive',()=>{
 const c=editor();
 assert.equal(c.OrbitNoteCode.detect('- [x] 1. 3D print\n- [x] > 5. LPA TO UPDATE\n- [ ] Inspect <div>\n- [ ] print(42)'),null);
});
