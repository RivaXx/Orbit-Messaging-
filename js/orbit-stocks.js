// Stock research is created on demand. No market requests or chart frames at startup.
(() => {
 let core,loading,dialog,body,title,subtitle,saveButton,searchInput,searchResults,notice,backButton;
 let selected=null,tab='overview',range='12M',watch=[],recent=[],comparisons=[],owner='',mode='discover';
 let epoch=0,timer,controller,previousFocus,suspended=false;
 const panels={overview:'Overview',financials:'Financials',technical:'Technicals',profile:'Company',news:'News',compare:'Compare',screener:'Screener'};
 const frames=new Map();
 const node=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
 const button=(text,action,className='')=>{const n=node('button',text,className);n.type='button';n.onclick=action;return n;};
 const account=()=>typeof currentUser!=='undefined'&&currentUser?.id?currentUser.id:'guest';
 const key=kind=>'orbit_markets_'+kind+'_'+owner;
 function read(kind){try{return core.members(JSON.parse(localStorage.getItem(key(kind))||'[]'),kind==='recent'?8:50);}catch(_){return [];}}
 function persist(kind,rows){try{localStorage.setItem(key(kind),JSON.stringify(rows));return true;}catch(_){status('Saved for this visit. Device storage is full.');return false;}}
 function status(text){if(notice)notice.textContent=text;}
 function theme(){return document.body.classList.contains('light-mode')?'light':'dark';}
 function link(label,url){const a=node('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
 function clearFrames(){for(const {frame,timer} of frames.values()){clearTimeout(timer);frame.remove();}frames.clear();}
 function releaseWidget(card){for(const [id,item] of frames){if(card.contains(item.frame)){clearTimeout(item.timer);item.frame.remove();frames.delete(id);}}}
 function stopSearch(){epoch++;clearTimeout(timer);controller?.abort();controller=null;}
 function ensure(){
  if(core)return Promise.resolve(core);
  return loading ||= import('./stocks-core.mjs').then(value=>core=value).catch(error=>{loading=null;throw error;});
 }
 function build(){
  if(dialog)return;
  dialog=node('dialog',undefined,'orbit-stocks');dialog.id='orbit-stock-research';dialog.setAttribute('aria-labelledby','orbit-stock-title');
  const header=node('header',undefined,'stocks-header'),names=node('div',undefined,'stocks-heading');
  backButton=button('←',back,'stocks-icon');backButton.setAttribute('aria-label','Back to news');
  subtitle=node('p','BSE · END-OF-DAY','stocks-eyebrow');title=node('h1','Markets');title.id='orbit-stock-title';names.append(subtitle,title);
  saveButton=button('☆',toggleWatch,'stocks-icon');saveButton.setAttribute('aria-label','Add to watchlist');saveButton.hidden=true;
  header.append(backButton,names,saveButton);
  const timing=node('div',undefined,'stocks-data-note');timing.append(node('span','●','stocks-data-dot'),node('span','End-of-day data · BSE · Not a live trading feed'));
  body=node('div',undefined,'stocks-body');notice=node('p','', 'stocks-status');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
  dialog.append(header,timing,body,notice);document.body.append(dialog);
  dialog.addEventListener('cancel',event=>{event.preventDefault();back();});
  dialog.addEventListener('close',cleanup);
 }
 async function open(item=null){
  try{
   await ensure();build();
   if(!dialog.open){owner=account();watch=read('watch');recent=read('recent');previousFocus=document.activeElement;dialog.showModal();document.documentElement.classList.add('orbit-stocks-open');}
   item?select(item):home();
  }catch(_){if(typeof showToast==='function')showToast('Stock research could not load. Reopen Orbit and try again.','error');}
 }
 function cleanup(){stopSearch();clearFrames();selected=null;suspended=false;document.documentElement.classList.remove('orbit-stocks-open');previousFocus?.focus?.({preventScroll:true});}
 function close(){dialog?.close();}
 function back(){if(selected)home();else close();}
 function home(){
  stopSearch();clearFrames();selected=null;mode='discover';title.textContent='Markets';subtitle.textContent='ORBIT · COMPANY RESEARCH';saveButton.hidden=true;backButton.setAttribute('aria-label','Back to news');
  body.replaceChildren();body.scrollTop=0;status('');
  const intro=node('section',undefined,'stocks-intro');intro.append(node('span','KNOW WHAT YOU OWN','stocks-eyebrow'),node('h2','A clearer view of\nevery company.'),node('p','Explore Indian stocks, understand the numbers, and keep your favourites close.'));
  const searchBox=node('div',undefined,'stocks-search'),icon=node('span','⌕');icon.setAttribute('aria-hidden','true');
  searchInput=node('input');searchInput.type='search';searchInput.placeholder='Company, symbol or BSE code';searchInput.setAttribute('aria-label','Search BSE stocks');searchInput.autocomplete='off';searchInput.maxLength=80;
  const clear=button('×',()=>{searchInput.value='';searchInput.focus();search();},'stocks-search-clear');clear.setAttribute('aria-label','Clear stock search');searchBox.append(icon,searchInput,clear);searchInput.oninput=search;
  const choices=node('div',undefined,'stocks-home-tabs');
  for(const [id,label] of [['discover','Explore'],['watch','Watchlist']]){const b=button(label,()=>{mode=id;choices.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));search();});b.setAttribute('aria-pressed',String(mode===id));choices.append(b);}
  const screen=button('Open market screener ↗',()=>select(core.STARTERS[0],'screener'),'stocks-screener-link');
  searchResults=node('div',undefined,'stocks-search-results');searchResults.id='stocks-search-results';searchResults.setAttribute('aria-live','polite');searchInput.setAttribute('aria-controls',searchResults.id);
  intro.append(searchBox,choices);body.append(intro,searchResults,screen);renderLists();
 }
 function section(label,items){
  const section=node('section',undefined,'stocks-list-section');section.append(node('h2',label));const list=node('div',undefined,'stocks-company-list');
  for(const item of items){
   const row=button('',()=>select(item),'stocks-company');
   const logo=node('span',item.symbol.slice(0,2),'stocks-company-mark'),text=node('span',undefined,'stocks-company-name');text.append(node('strong',item.name),node('small',item.symbol+' · BSE'+(item.code?' · '+item.code:'')));
   row.append(logo,text,node('span','↗','stocks-row-arrow'));list.append(row);
  }
  section.append(list);searchResults.append(section);
 }
 function renderLists(){
  searchResults.replaceChildren();
  if(mode==='watch'){if(watch.length)section('Your watchlist · '+watch.length,watch);else searchResults.append(node('p','Your watchlist is empty. Open a company and tap the star to save it.','stocks-empty'));}
  else{if(recent.length)section('Recently viewed',recent);section('Explore companies',core.STARTERS);}
 }
 function search(){
  stopSearch();const id=epoch,q=searchInput.value.trim();status('');
  if(!q){renderLists();return;}
  if(mode==='watch'){searchResults.replaceChildren();const rows=core.searchLocal(watch,q);rows.length?section('Watchlist matches',rows):searchResults.append(node('p','No watchlist matches. Switch to Explore to search all companies.','stocks-empty'));return;}
  if(q.length<2){searchResults.replaceChildren(node('p','Type at least two characters.','stocks-empty'));return;}
  searchResults.replaceChildren(node('p','Searching BSE companies…','stocks-empty'));searchResults.setAttribute('aria-busy','true');
  timer=setTimeout(async()=>{
   const request=new AbortController();controller=request;const timeout=setTimeout(()=>request.abort(),14000);
   try{
    const origin=window.OrbitDevice?'https://orbit-messaging.vercel.app':location.origin;
    const response=await fetch(origin+'/api/stocks?q='+encodeURIComponent(q),{signal:request.signal});
    if(!response.ok)throw Error('Search unavailable');const data=await response.json();
    if(id!==epoch||selected||!dialog.open)return;
    const rows=core.members(data.items,24);searchResults.replaceChildren();rows.length?section('Search results · '+rows.length,rows):searchResults.append(node('p','No BSE company found. Try its full name, symbol or BSE code.','stocks-empty'));
   }catch(_){
    if(id!==epoch||selected||!dialog.open)return;
    searchResults.replaceChildren();const rows=core.searchLocal([...watch,...recent,...core.STARTERS],q);
    if(rows.length)section('Saved company matches',rows);
    const message=node('div',undefined,'stocks-empty');message.append(node('p','Online search is unavailable. Saved companies can still be opened.'),button('Retry search',search));searchResults.append(message);
   }finally{clearTimeout(timeout);if(id===epoch)searchResults.setAttribute('aria-busy','false');}
  },280);
 }
 function select(item,nextTab='overview'){
  const value=core.stock(item);if(!value)return;
  stopSearch();selected=value;tab=nextTab;range='12M';comparisons=[];
  recent=core.members([value,...recent],8);persist('recent',recent);title.textContent=value.name;subtitle.textContent='BSE:'+value.symbol+' · COMPANY RESEARCH';backButton.setAttribute('aria-label','Back to stock search');saveButton.hidden=false;updateStar();renderDetail();
 }
 function updateStar(){const saved=watch.some(r=>r.symbol===selected?.symbol);saveButton.textContent=saved?'★':'☆';saveButton.setAttribute('aria-label',saved?'Remove from watchlist':'Add to watchlist');saveButton.setAttribute('aria-pressed',String(saved));}
 function toggleWatch(){if(!selected)return;const wasSaved=watch.some(r=>r.symbol===selected.symbol);watch=core.toggle(watch,selected);const saved=persist('watch',watch);updateStar();if(saved)status(wasSaved?'Removed from watchlist.':'Added to watchlist.');}
 function renderDetail(){
  clearFrames();body.replaceChildren();body.scrollTop=0;status('');
  const nav=node('nav',undefined,'stocks-detail-tabs');nav.setAttribute('aria-label','Company research sections');
  for(const [id,label] of Object.entries(panels)){const b=button(label,()=>{tab=id;renderDetail();});b.setAttribute('aria-current',tab===id?'page':'false');nav.append(b);}
  body.append(nav);nav.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  const content=node('div',undefined,'stocks-detail-content');body.append(content);
  if(tab==='overview'){
   content.append(widget('symbol-info',320,'Price & company essentials'));
   const card=node('section',undefined,'stocks-chart-card'),heading=node('div',undefined,'stocks-chart-heading');heading.append(node('h2','Price history'),node('span','BSE · EOD','stocks-small-badge'));
   const ranges=node('div',undefined,'stocks-ranges');let chart;
   for(const [id,label] of [['1M','1M'],['3M','3M'],['6M','6M'],['12M','1Y'],['60M','5Y'],['ALL','All']]){const b=button(label,()=>{if(range===id)return;range=id;ranges.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));releaseWidget(chart);const next=widget('advanced-chart',440,'Interactive stock price chart');chart.replaceWith(next);chart=next;});b.setAttribute('aria-pressed',String(range===id));ranges.append(b);}
   chart=widget('advanced-chart',440,'Interactive stock price chart');card.append(heading,ranges,chart);content.append(card);
   const actions=node('div',undefined,'stocks-quick-actions');actions.append(button('Financial statements →',()=>{tab='financials';renderDetail();}),button('About this company →',()=>{tab='profile';renderDetail();}));content.append(actions);
  }else if(tab==='financials'){
   content.append(node('h2','The numbers behind the business'),node('p','Valuation, revenue, earnings and financial statements. Provider coverage varies by company.','stocks-copy'),widget('financials',900,'Company financials and ratios'));
  }else if(tab==='technical'){
   content.append(node('h2','Technical snapshot'),node('p','Moving averages and oscillators from historical BSE data.','stocks-copy'),widget('technical-analysis',480,'Technical indicators'));
  }else if(tab==='profile')content.append(node('h2','Behind the ticker'),widget('symbol-profile',600,'Company profile'));
  else if(tab==='news')content.append(node('h2','Company headlines'),widget('timeline',650,'Company news'));
  else if(tab==='compare')renderCompare(content);
  else if(tab==='screener')content.append(node('h2','Find your next research idea'),node('p','Filter companies using the provider’s market screener. Data timing varies by exchange.','stocks-copy'),widget('screener',730,'Indian market stock screener'));
  const footer=node('footer',undefined,'stocks-attribution');
  footer.append(link('Market data & charts by TradingView','https://www.tradingview.com/'),node('p','BSE prices are end-of-day. Some symbols or financial fields may be unavailable from the free provider.'),link('Open '+selected.symbol+' research on Finology ↗','https://ticker.finology.in/company/'+encodeURIComponent(selected.symbol)),node('p','FinStar ratings, premium tools and full research remain on Finology.'));
  content.append(footer);
 }
 function renderCompare(content){
  content.append(node('h2','Compare companies'),node('p','Compare price performance for up to three companies. Choose from your watchlist and recently viewed stocks.','stocks-copy'));
  const choices=node('div',undefined,'stocks-comparison-choices');
  const available=core.members([...watch,...recent,...core.STARTERS]).filter(r=>r.symbol!==selected.symbol);
  for(const item of available){const b=button(item.symbol,()=>{
   const exists=comparisons.some(r=>r.symbol===item.symbol);
   if(!exists&&comparisons.length===2){status('Compare up to three companies. Remove one first.');return;}
   comparisons=exists?comparisons.filter(r=>r.symbol!==item.symbol):[...comparisons,item];renderDetail();
  });b.setAttribute('aria-pressed',String(comparisons.some(r=>r.symbol===item.symbol)));choices.append(b);}
  content.append(choices,widget('symbol-overview',540,'Company price performance comparison'));
 }
 function widget(kind,height,label){
  const card=node('section',undefined,'stocks-widget');card.style.setProperty('--widget-height',height+'px');card.setAttribute('aria-label',label);
  const frame=node('iframe');frame.title=label;frame.referrerPolicy='strict-origin-when-cross-origin';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups');frame.setAttribute('loading','eager');frame.setAttribute('allowtransparency','true');frame.style.colorScheme='normal';
  frame.src=core.frameUrl(kind,selected,{theme:theme(),range,compare:comparisons});
  const loading=node('div',undefined,'stocks-widget-loading');loading.setAttribute('role','status');loading.append(node('span','','stocks-spinner'),node('span','Loading '+label.toLowerCase()+'…'));
  const recovery=node('div',undefined,'stocks-widget-recovery');recovery.hidden=true;recovery.append(node('span','Panel taking too long?'),button('Reload',()=>{recovery.hidden=true;loading.hidden=false;frame.src=frame.src;}));
  const timer=setTimeout(()=>{if(frame.isConnected){loading.hidden=true;recovery.hidden=false;}},18000);
  frame.onload=()=>{loading.hidden=true;clearTimeout(timer);};frame.onerror=()=>{loading.hidden=true;recovery.hidden=false;clearTimeout(timer);};
  frames.set(frame,{frame,timer,recovery,card,kind});card.append(frame,loading,recovery);return card;
 }
 window.addEventListener('message',event=>{
  if(event.origin!=='https://www.tradingview-widget.com')return;
  const target=[...frames.values()].find(item=>item.frame.contentWindow===event.source);if(!target)return;
  let data=event.data;try{if(typeof data==='string')data=JSON.parse(data);}catch(_){return;}
  if(data?.name==='tv-widget-resize-iframe'&&target.kind==='symbol-info'){const height=Number(data.data?.height);if(Number.isFinite(height)&&height>=160&&height<=500)target.card.style.setProperty('--widget-height',Math.ceil(height)+'px');}
  if(data?.name==='tv-widget-no-data'){target.recovery.hidden=false;status('The free provider does not have this panel for this company. Use its Finology research link below.');}
 });
 document.addEventListener('visibilitychange',()=>{if(!dialog?.open||!selected)return;if(document.hidden){suspended=true;clearFrames();}else if(suspended){suspended=false;renderDetail();}});
 document.addEventListener('orbit-encryption-locked',close);
 window.addEventListener('orbit-android-pause',()=>{if(dialog?.open&&selected){suspended=true;clearFrames();}});
 window.addEventListener('orbit-android-resume',()=>{if(dialog?.open&&selected&&suspended){suspended=false;renderDetail();}});
 window.OrbitMarkets={open,close,back,isOpen:()=>!!dialog?.open};
})();
