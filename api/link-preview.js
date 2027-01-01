// Explicit sender-only unfurl. Never accept credentials, an arbitrary port,
// nonpublic targets, or client-supplied headers. Pin DNS on every hop.
const dns=require('node:dns').promises, https=require('node:https'), net=require('node:net');
const origins=new Set(['https://orbit-messaging.vercel.app','https://appassets.androidplatform.net']);
function publicIPv4(ip){
 if(!net.isIPv4(ip))return false;
 const [a,b,c]=ip.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||
   a===100&&b>=64&&b<=127||a===192&&(b===168||b===0||b===88&&c===99)||
   a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113||ip==='168.63.129.16');
}
function destination(raw,base){
 const u=new URL(raw,base);
 if(u.protocol!=='https:'||u.href.length>2048||u.username||u.password||u.port||net.isIP(u.hostname)||
   !/^[a-z0-9.-]+\.[a-z]{2,63}$/i.test(u.hostname)||/\.(?:local|internal|lan|test|localhost|home|invalid|arpa|example)$/i.test(u.hostname))throw Error('Not a public HTTPS site');
 u.hash='';return u;
}
async function read(u,picture,signal,hops=0){
 if(hops>3||signal.aborted)throw Error('Timeout');
 const ips=await dns.resolve4(u.hostname,{ttl:false});
 if(!ips.length||!ips.every(publicIPv4)||signal.aborted)throw Error('Address');
 const response=await new Promise((resolve,reject)=>{
  const req=https.get({hostname:ips[0],servername:u.hostname,port:443,agent:false,signal,
   path:u.pathname+u.search,headers:{Host:u.hostname,'User-Agent':'OrbitLinkPreview/1.0','Accept-Encoding':'identity',Accept:picture?'image/jpeg,image/png,image/webp':'text/html,application/xhtml+xml'}},resolve);
  req.on('error',reject);
 });
 const {headers,statusCode}=response;
 if([301,302,303,307,308].includes(statusCode)&&headers.location){
  response.destroy();return read(destination(headers.location,u),picture,signal,hops+1);
 }
 const mime=(headers['content-type']||'').split(';')[0].trim().toLowerCase();
 const limit=picture?360000:160000;
 if(statusCode!==200||!(picture?['image/jpeg','image/png','image/webp']:['text/html','application/xhtml+xml']).includes(mime)||
   picture&&Number(headers['content-length'])>limit){response.destroy();throw Error('Unavailable');}
 let n=0;const chunks=[];
 for await(const chunk of response){
  n+=chunk.length;
  if(n>limit&&picture)throw Error('Size');
  chunks.push(chunk);if(n>=limit)break;
 }
 return {data:Buffer.concat(chunks).subarray(0,limit),mime,url:u};
}
function clean(s,max){
 return String(s||'').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|lt|gt|apos|nbsp);/gi,(_,v)=>{
  if(!v.startsWith('#'))return {amp:'&',quot:'"',lt:'<',gt:'>',apos:"'",nbsp:' '}[v.toLowerCase()];
  const n=v[1].toLowerCase()==='x'?parseInt(v.slice(2),16):Number(v.slice(1));
  return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';
 }).replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
}
function parse(html){
 const meta=Object.create(null);
 const head=html.split(/<\/head\s*>/i,1)[0].replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/ig,'');
 for(const [tag] of head.matchAll(/<meta\b[^>]{1,4096}>/gi)){
  const a=Object.create(null);
  for(const [,k,v,w,t]of tag.matchAll(/\s(property|name|content)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi))a[k.toLowerCase()]=v||w||t||'';
  if(a.content)meta[String(a.property||a.name).toLowerCase()]??=a.content;
 }
 return {title:clean(meta['og:title']||meta['twitter:title']||head.match(/<title\b[^>]*>([^<]{1,1024})/i)?.[1],120),
 description:clean(meta['og:description']||meta['twitter:description']||meta.description,220),
 image:clean(meta['og:image:secure_url']||meta['og:image']||meta['twitter:image'],2048)};
}
async function handler(req,res){
 const origin=req.headers.origin;
 res.setHeader('Cache-Control','private, no-store');
 if(!origins.has(origin)&&!['http://localhost:3000','http://127.0.0.1:3000'].includes(origin))return res.status(403).end();
 res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
 res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
 if(req.method==='OPTIONS')return res.status(204).end();
 if(req.method!=='POST'||!/^application\/json\b/i.test(req.headers['content-type']||'')||typeof req.body?.url!=='string')return res.status(400).end();
 try{
  const u=destination(req.body.url);const signal=AbortSignal.timeout(5500);
  const page=await read(u,false,signal);
  const {title,description,image}=parse(page.data.toString('utf8'));
  let thumbnail='';
  if(image&&!signal.aborted)try{
   const img=await read(destination(image,page.url),true,AbortSignal.any([signal,AbortSignal.timeout(2000)]));
   thumbnail='data:'+img.mime+';base64,'+img.data.toString('base64');
  }catch{}
  if(!title&&!description&&!thumbnail)throw Error('No metadata');
  return res.status(200).json({title,description,thumbnail});
 }catch{return res.status(422).json({error:'Page preview unavailable'});}
}
module.exports=handler;module.exports.parse=parse;module.exports.destination=destination;module.exports.publicIPv4=publicIPv4;
