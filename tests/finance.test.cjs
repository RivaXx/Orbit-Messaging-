const {test}=require('node:test'),assert=require('node:assert/strict');
test('service worker serves the versioned Python calculator offline',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),events={};let response;
 const site='https://orbit.example/',cached=new Response('offline Python expense source');
 const self={location:{origin:'https://orbit.example'},registration:{scope:site},addEventListener:(name,fn)=>events[name]=fn};
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,importScripts(){},URL,Response,Request,TextEncoder,TextDecoder,setTimeout,clearTimeout,caches:{open:async()=>({match:async()=>cached})},fetch:async()=>{throw Error('Should use the cached versioned source')}});
 events.fetch({request:{method:'GET',url:site+'assets/finance/expenses.py?v=finance-261',mode:'cors'},respondWith:promise=>response=promise,waitUntil(){}});assert.ok(response);assert.equal(await(await response).text(),'offline Python expense source');
});
test('expense records preserve exact paise, date, size and Notes metadata',async()=>{
 const c=await import('../js/expenses-core.mjs'),v={v:1,name:'Tea',amount:c.money('25.50'),date:'2026-12-06',category:'Food',scale:'small',method:'Cash',memo:'Evening'};
 const row={id:'one',content:c.encode(v)},r=c.parse(row);assert.equal(r.amount,2550);assert.equal(r.memo,'Evening');assert.equal(r.id,'one');assert.equal(c.parse({...row,lockbox:{}}),null);assert.equal(c.parse({...row,content:'broken'}),null);assert.equal(c.parse({...row,title:'Tea (conflict copy)'}).conflict,true);
 assert.throws(()=>c.validate({...v,amount:0}));assert.throws(()=>c.validate({...v,date:'2026-02-31'}));assert.throws(()=>c.validate({...v,scale:'invalid'}));assert.throws(()=>c.money('0.001'));assert.equal(c.budget({content:c.budgetMarker+JSON.stringify({v:1,month:'2026-12',amount:10000})}).amount,10000);assert.equal(c.budget({content:c.budgetMarker+JSON.stringify({v:1,month:'2026-99',amount:10000})}),null);
});
test('finance exports reconcile debt payments and use real numeric Excel cells',async()=>{
 const f=await import('../js/finance-export.mjs'),d=(await import('../js/debts-core.mjs')).validate({v:1,name:'=not a formula',direction:'owe',total:10010,payments:[{id:'p',amount:10,at:'2026-12-06T12:00:00Z'}],row:{id:'debt'},due:'2027-01-01'}),s=f.dataset('debts',[d]);
 assert.equal(s[0].rows.find(r=>r[0]==='Outstanding')[1].money,10000);assert.equal(s[2].rows[1][4].money,10);assert.match(f.csv(s[1]),/"'=not a formula"/);const files=f.workbookFiles(s),xml=new TextDecoder().decode(files['xl/worksheets/sheet2.xml']);assert.match(xml,/<c r="F2" s="2"><v>100.00<\/v>/);assert.match(xml,/t="inlineStr"/);assert.doesNotMatch(xml,/<f>/);assert.match(xml,/state="frozen"/);assert.match(xml,/autoFilter/);assert.equal(f.units(999999999999),'9999999999.99');
});
test('CSV quotes newlines, commas and spreadsheet formula injection without changing source',async()=>{
 const f=await import('../js/finance-export.mjs'),row={id:'e',date:'2026-12-06',name:' @attack',category:'a,b',scale:'small',method:'Cash',amount:1,memo:'a"b\nc'},s=f.dataset('expenses',[row]);const csv=f.csv(s[1]);assert.match(csv,/"' @attack"/);assert.match(csv,/"a,b"/);assert.match(csv,/"a""b\nc"/);assert.match(csv,/,0.01,/);assert.equal(row.name,' @attack');assert.equal(s[0].rows[2][1].money,1);assert.throws(()=>f.dataset('expenses',[]),/No records/);assert.throws(()=>f.dataset('expenses',Array(5001).fill(row)),/5,000/);
});
