// Public instrument directory only. Prices and financial data stay in the provider's widgets.
const {gunzipSync}=require('node:zlib');
const DIRECTORY='https://assets.upstox.com/market-quote/instruments/exchange/BSE.json.gz';
let saved=null,pending=null;
function normalize(rows){
 if(!Array.isArray(rows))throw Error('Invalid instrument directory');
 const seen=new Set();
 return rows.filter(r=>r.segment==='BSE_EQ'&&/^INE[A-Z0-9]+$/.test(r.isin||'')&&/^[A-Z0-9][A-Z0-9&._-]{0,39}$/.test(r.trading_symbol||'')).flatMap(r=>{
  if(seen.has(r.trading_symbol))return [];seen.add(r.trading_symbol);
  return [{symbol:r.trading_symbol,name:String(r.name||r.trading_symbol).slice(0,160),exchange:'BSE',code:String(r.exchange_token||'').slice(0,12),isin:r.isin}];
 });
}
function search(rows,query){
 const q=query.trim().toUpperCase(),terms=q.split(/\s+/);
 const score=r=>r.symbol===q||r.code===q?0:r.symbol.startsWith(q)?1:r.name.toUpperCase().startsWith(q)?2:3;
 return rows.filter(r=>terms.every(t=>(r.symbol+' '+r.name+' '+r.code).toUpperCase().includes(t)))
  .sort((a,b)=>score(a)-score(b)||a.name.localeCompare(b.name)).slice(0,24);
}
async function directory(){
 if(saved&&Date.now()-saved.at<86400000)return saved.rows;
 if(pending)return pending;
 pending=(async()=>{
  const response=await fetch(DIRECTORY,{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('Instrument directory unavailable');
  if(Number(response.headers.get('content-length'))>12*1024*1024)throw Error('Directory too large');
  const chunks=[];let size=0;
  for await(const chunk of response.body){size+=chunk.length;if(size>12*1024*1024)throw Error('Directory too large');chunks.push(chunk);}
  let bytes=Buffer.concat(chunks);
  if(bytes[0]===0x1f&&bytes[1]===0x8b)bytes=gunzipSync(bytes,{maxOutputLength:32*1024*1024});
  if(bytes.length>32*1024*1024)throw Error('Directory too large');
  const rows=normalize(JSON.parse(bytes.toString('utf8')));
  if(!rows.length)throw Error('Empty instrument directory');
  saved={rows,at:Date.now()};return rows;
 })().catch(error=>{if(saved)return saved.rows;throw error;}).finally(()=>{pending=null;});
 return pending;
}
async function handler(req,res){
 res.setHeader('Access-Control-Allow-Origin','https://appassets.androidplatform.net');
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 if(typeof req.query?.q!=='string'||req.query.q.trim().length<2||req.query.q.length>80||/[\x00-\x1f]/.test(req.query.q))return res.status(400).json({error:'Enter between 2 and 80 characters.'});
 try{
  const rows=await directory();
  res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).json({items:search(rows,req.query.q),source:'Upstox public BSE instrument directory',directoryUpdatedAt:new Date(saved.at).toISOString(),pricesIncluded:false});
 }catch(_){res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Stock search is temporarily unavailable. Try a saved company or retry.'});}
}
module.exports=handler;module.exports.normalize=normalize;module.exports.search=search;
