// Run with Playwright on NODE_PATH. All market data requests here are real provider requests.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),api=require('../api/stocks.js');
const csp=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8')).headers[0].headers.find(h=>h.key==='Content-Security-Policy').value;
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/api/stocks'){
  req.query=Object.fromEntries(url.searchParams);res.status=n=>{res.statusCode=n;return res};res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};await api(req,res);return;
 }
 const target=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
 if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[path.extname(target)]||'application/octet-stream');res.setHeader('Content-Security-Policy',csp);fs.createReadStream(target).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.ORBIT_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const page=await context.newPage();
  const blocked=[];page.on('console',message=>{if(/Refused to (frame|load)|Content Security Policy/.test(message.text()))blocked.push(message.text());});
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.OrbitMarkets);
  assert.equal(await page.locator('iframe[src*="tradingview"]').count(),0,'Startup loaded charts');
  await page.evaluate(()=>OrbitMarkets.open());
  await page.getByRole('heading',{name:'Markets',exact:true}).waitFor();
  assert.equal(await page.locator('#orbit-stock-research iframe').count(),0);
  await page.getByRole('searchbox',{name:'Search BSE stocks'}).fill('Reliance');
  await page.getByRole('heading',{name:/Search results/}).waitFor({timeout:20000});
  await page.locator('.stocks-company').filter({hasText:'RELIANCE INDUSTRIES'}).first().click();
  await page.waitForFunction(()=>document.querySelectorAll('#orbit-stock-research iframe').length===2);
  const quote=page.frames().find(f=>f.url().includes('/embed-widget/symbol-info/'))||await page.waitForEvent('framenavigated',{predicate:f=>f.url().includes('/embed-widget/symbol-info/'),timeout:25000});
  assert.ok(quote,'Quote iframe never navigated');
  await quote.waitForFunction(()=>(/reliance/i.test(document.body?.innerText||'') && /\d/.test(document.body?.innerText||'')) || /only available|invalid symbol/i.test(document.body?.innerText||''),{timeout:30000}).catch(async error=>{console.log('Quote load diagnostics:',await quote.locator('body').innerText());await page.screenshot({path:path.resolve(root,'../../outputs/orbit-markets-diagnostic.png')});throw error;});
  const quoteText=await quote.locator('body').innerText();
  console.log('Provider quote:',quoteText.slice(0,650));
  assert.doesNotMatch(quoteText,/only available on TradingView|Invalid symbol/,'BSE quote unavailable');
  assert.match(quoteText,/Reliance/i);assert.match(quoteText,/\d/);
  await page.getByRole('button',{name:'Add to watchlist',exact:true}).click();
  await page.getByRole('button',{name:'5Y',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'5Y',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(page.frames().find(f=>f.url().includes('/embed-widget/symbol-info/')),quote,'Time range recreated the quote header');
  const chart=await page.waitForEvent('framenavigated',{predicate:f=>f.url().includes('/embed-widget/advanced-chart/'),timeout:25000}).catch(()=>page.frames().find(f=>f.url().includes('/embed-widget/advanced-chart/')));
  await chart.waitForFunction(()=>document.querySelectorAll('canvas').length>0&&/RELIANCE/i.test(document.body?.innerText||'')&&/\d[\d,]*\.\d{2}/.test(document.body?.innerText||'')).catch(async error=>{console.log('Chart diagnostics:',await chart.locator('body').innerText());console.log('Chart child frames:',chart.childFrames().map(f=>f.url().slice(0,180)));await page.screenshot({path:path.resolve(root,'../../outputs/orbit-markets-chart-diagnostic.png')});throw error;});
  console.log('Provider chart:',(await chart.locator('body').innerText()).slice(0,400));
  const output=path.resolve(root,'../../outputs');fs.mkdirSync(output,{recursive:true});
  await page.screenshot({path:path.join(output,'orbit-markets-dark.png')});
  await page.evaluate(()=>window.dispatchEvent(new Event('orbit-android-pause')));
  assert.equal(await page.locator('#orbit-stock-research iframe').count(),0,'Backgrounding kept provider frames running');
  await page.evaluate(()=>window.dispatchEvent(new Event('orbit-android-resume')));
  await page.waitForFunction(()=>document.querySelectorAll('#orbit-stock-research iframe').length===2);
  await page.getByRole('button',{name:'Financials',exact:true}).click();
  assert.equal(await page.locator('#orbit-stock-research iframe').count(),1);
  await page.waitForTimeout(6000);
  const financial=page.frames().find(f=>f.url().includes('/embed-widget/financials/'));
  const financialText=await financial.locator('body').innerText();console.log('Provider financials:',financialText.slice(0,500));assert.match(financialText,/RELIANCE/);assert.match(financialText,/Market capitalization|Income Statement/);
  await page.getByRole('button',{name:'Compare',exact:true}).click();
  await page.getByRole('button',{name:'TCS',exact:true}).click();
  const comparison=await page.locator('#orbit-stock-research iframe').getAttribute('src');assert.match(decodeURIComponent(comparison),/BSE:TCS/);
  await page.frameLocator('iframe[title="Company price performance comparison"]').locator('body').filter({hasText:/TCS|Tata Consultancy/i}).waitFor({timeout:30000});
  await page.getByRole('button',{name:'Back to stock search',exact:true}).click();
  assert.equal(await page.locator('#orbit-stock-research iframe').count(),0);
  await page.getByRole('button',{name:'Watchlist',exact:true}).click();assert.equal(await page.locator('.stocks-company').count(),1);
  await page.keyboard.press('Escape');assert.equal(await page.locator('#orbit-stock-research').evaluate(n=>n.open),false);
  await page.evaluate(()=>{document.body.classList.add('light-mode');OrbitMarkets.open();});
  await page.getByRole('button',{name:'Watchlist',exact:true}).click();assert.equal(await page.locator('.stocks-company').count(),1);
  await page.screenshot({path:path.join(output,'orbit-markets-light.png')});
  await page.route('**/api/stocks?**',route=>route.abort());
  await page.getByRole('button',{name:'Explore',exact:true}).click();
  await page.getByRole('searchbox',{name:'Search BSE stocks'}).fill('reli');
  await page.getByRole('heading',{name:'Saved company matches'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Retry search'}).count(),1,'Failed search offered no retry');
  assert.equal(await page.locator('#orbit-stock-research').evaluate(n=>n.scrollWidth>n.clientWidth),false,'Research overflows mobile viewport');
  await page.evaluate(()=>OrbitMarkets.close());
  assert.equal(await page.locator('iframe[src*="tradingview"]').count(),0);
  assert.deepEqual(blocked,[],'CSP blocked a provider panel');
  console.log('PASS real BSE search, quote and chart data, time ranges, financials, comparison, watchlist persistence, offline fallback, mobile layout, background/resume, back and frame cleanup.');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
