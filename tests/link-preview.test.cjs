const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const api=require('../api/link-preview.js');
const src=fs.readFileSync(path.join(__dirname,'../js/chat/chat-feed.js'),'utf8');
const start=src.indexOf('function orbitLinkCard(');
const card=vm.runInNewContext(src.slice(start,src.indexOf("if(typeof document!=='undefined')",start))+';orbitLinkCard',{URL});
test('local card preserves balanced punctuation and excludes emails, files and credentials',()=>{
 assert.match(card('Try (example.com/a(b)).'),/href="https:\/\/example.com\/a\(b\)"/);
 assert.match(card('open youtube.com/shorts/abc'),/YouTube · Short/);
 for(const s of ['file.pdf','person@example.com','https://admin@example.com','\x60example.com\x60'])assert.equal(card(s),'');
});
test('untrusted metadata cannot change destination, add HTML or request an external image',()=>{
 const href='https://example.com/';
 const detail={href,title:'<img onerror=foo>',description:'an & example',image:'https://example.com/image.jpg'};
 assert.doesNotMatch(card(href,detail),/<img|image.jpg/);
 assert.match(card(href,detail),/an &amp; example/);
 assert.doesNotMatch(card('https://example.net/',detail),/an &amp; example/);
});
test('public HTTPS only, including redirects and assets',()=>{
 const base=api.destination('https://example.org/topic#fragment');
 assert.equal(base.hash,'');
 assert.equal(api.destination('/img',base).href,'https://example.org/img');
 for(const u of ['//localhost/','//10.0.0.2','//example.org:3000','//host.internal','http://example.org','//[::1]/','//user:password@example.org'])assert.throws(()=>api.destination(u,base));
 for(const ip of ['127.0.0.1','10.1.0.9','192.168.1.2','172.17.2.4','169.254.169.254','100.100.100.200','::1','0.0.0.0','224.1.2.3'])assert.equal(api.publicIPv4(ip),false);
 assert.equal(api.publicIPv4('93.184.216.34'),true);
});
test('metadata handles entities, attribute order and title fallback',()=>{
 const head='<script><title>ignore</title></script><title>Other</title><meta content="A &amp; B" property="og:title"><meta name="description" content="News"><meta property="og:image" content="/cover.png">';
 assert.deepEqual(api.parse(head),{title:'A & B',description:'News',image:'/cover.png'});
 assert.equal(api.parse('<title>Example</title>').title,'Example');
});
