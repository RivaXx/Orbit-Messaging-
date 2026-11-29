import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {STARTERS,stock,members,toggle,searchLocal,frameUrl,PROVIDER} from '../js/stocks-core.mjs';
const require=createRequire(import.meta.url),api=require('../api/stocks.js');

test('stock directory normalizes public BSE entries and deduplicates symbols',()=>{
 const row={segment:'BSE_EQ',isin:'INE002A01018',trading_symbol:'RELIANCE',name:'Reliance Industries',exchange_token:'500325'};
 const rows=api.normalize([row,{...row}, {...row,segment:'NSE_EQ'}, {...row,isin:'INF123'}, {...row,trading_symbol:'<script>'}]);
 assert.equal(rows.length,1);assert.equal(rows[0].exchange,'BSE');assert.equal(rows[0].code,'500325');
});
test('search prioritizes exact symbols and BSE codes, supports names and caps results',()=>{
 const rows=[{symbol:'ABC',name:'Reliance Bank',code:'123'},{symbol:'RELIANCE',name:'Reliance Industries',code:'500325'}];
 assert.equal(api.search(rows,'reliance')[0].symbol,'RELIANCE');assert.equal(api.search(rows,'500325')[0].symbol,'RELIANCE');
 assert.equal(api.search(rows,'Reliance Industries').length,1);assert.equal(api.search(Array.from({length:40},(_,i)=>({symbol:'R'+i,name:'Reliance '+i,code:String(i)})),'Reliance').length,24);
});
test('search endpoint rejects missing, oversized and array queries before contacting a provider',async()=>{
 for(const q of [undefined,'x','a'.repeat(81),['RELIANCE'],'ab\u0000']){
  let code;const res={setHeader(){},status(n){code=n;return this},json(v){return v}};
  await api({method:'GET',query:{q}},res);assert.equal(code,400);
 }
 let code;await api({method:'POST',query:{q:'RELIANCE'}},{setHeader(){},status(n){code=n;return this},json(){}});assert.equal(code,405);
});
test('watchlists reject untrusted symbols, deduplicate and cap saved companies',()=>{
 assert.equal(stock({exchange:'NSE',symbol:'RELIANCE'}),null);assert.equal(stock({exchange:'BSE',symbol:'../../secret'}),null);
 assert.equal(members([STARTERS[0],STARTERS[0],null]).length,1);assert.equal(toggle([],STARTERS[0]).length,1);assert.equal(toggle([STARTERS[0]],STARTERS[0]).length,0);
 assert.equal(members(Array.from({length:60},(_,i)=>({symbol:'A'+i,exchange:'BSE'}))).length,50);
 assert.equal(searchLocal(STARTERS,'500325')[0].symbol,'RELIANCE');
});
test('provider frames use an isolated allowed origin and validated symbols and options',()=>{
 for(const kind of ['symbol-info','advanced-chart','financials','technical-analysis','symbol-profile','timeline','symbol-overview','screener']){
  const url=new URL(frameUrl(kind,STARTERS[0]));assert.equal(url.origin,PROVIDER);assert.equal(url.searchParams.get('symbol'),'BSE:RELIANCE');assert.equal(JSON.parse(decodeURIComponent(url.hash.slice(1))).symbol,'BSE:RELIANCE');
 }
 assert.throws(()=>frameUrl('https://evil.example',STARTERS[0]));assert.throws(()=>frameUrl('financials',{exchange:'BSE',symbol:'"</script>'}));
 const value=JSON.parse(decodeURIComponent(new URL(frameUrl('advanced-chart',STARTERS[0],{range:'bad',theme:'light'})).hash.slice(1)));
 assert.equal(value.range,'12M');assert.equal(value.theme,'light');assert.equal(value.allow_symbol_change,false);
});
test('comparison keeps the selected company first and allows at most three real symbols',()=>{
 const url=new URL(frameUrl('symbol-overview',STARTERS[0],{compare:[...STARTERS].reverse()}));
 const config=JSON.parse(decodeURIComponent(url.hash.slice(1)));assert.equal(config.symbols.length,3);assert.equal(config.symbols[0][1],'BSE:RELIANCE|1D');assert.equal(config.scaleMode,'Percentage');
});
