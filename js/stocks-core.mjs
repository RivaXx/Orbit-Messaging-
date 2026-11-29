export const PROVIDER='https://www.tradingview-widget.com';
export const STARTERS=[
 ['RELIANCE','Reliance Industries','500325'],['TCS','Tata Consultancy Services','532540'],['HDFCBANK','HDFC Bank','500180'],
 ['INFY','Infosys','500209'],['ICICIBANK','ICICI Bank','532174'],['BHARTIARTL','Bharti Airtel','532454'],
 ['ITC','ITC','500875'],['SBIN','State Bank of India','500112'],['LT','Larsen & Toubro','500510'],
 ['SUNPHARMA','Sun Pharmaceutical Industries','524715'],['HINDUNILVR','Hindustan Unilever','500696'],['MARUTI','Maruti Suzuki India','532500']
].map(([symbol,name,code])=>({symbol,name,code,exchange:'BSE'}));
export function stock(value){
 if(!value||value.exchange!=='BSE'||!/^[A-Z0-9][A-Z0-9&._-]{0,39}$/.test(value.symbol||''))return null;
 return {symbol:value.symbol,name:String(value.name||value.symbol).slice(0,160),exchange:'BSE',code:/^\d{1,12}$/.test(value.code||'')?value.code:''};
}
export function members(rows,max=50){
 const seen=new Set();
 return (Array.isArray(rows)?rows:[]).map(stock).filter(r=>r&&!seen.has(r.symbol)&&seen.add(r.symbol)).slice(0,max);
}
export function toggle(rows,item){const clean=members(rows),value=stock(item);if(!value)return clean;return clean.some(r=>r.symbol===value.symbol)?clean.filter(r=>r.symbol!==value.symbol):members([value,...clean]);}
export function searchLocal(rows,query){
 const q=String(query).trim().toLowerCase();
 return members(rows,500).filter(r=>(r.name+' '+r.symbol+' '+r.code).toLowerCase().includes(q)).slice(0,24);
}
export function frameUrl(kind,item,{theme='dark',range='12M',compare=[]}={}){
 const value=stock(item);if(!value)throw Error('Invalid BSE symbol');
 const types=new Set(['symbol-info','advanced-chart','financials','technical-analysis','symbol-profile','timeline','symbol-overview','screener']);
 if(!types.has(kind))throw Error('Unsupported research panel');
 const symbol='BSE:'+value.symbol;
 const config={symbol,width:'100%',height:'100%',locale:'en',colorTheme:theme==='light'?'light':'dark',isTransparent:true};
 if(kind==='advanced-chart')Object.assign(config,{autosize:true,theme:config.colorTheme,interval:'D',range:['1M','3M','6M','12M','60M','ALL'].includes(range)?range:'12M',timezone:'Asia/Kolkata',style:'3',allow_symbol_change:false,hide_side_toolbar:false,hide_top_toolbar:false,save_image:false,calendar:false,backgroundColor:theme==='light'?'#ffffff':'#101820',gridColor:'rgba(134,151,170,0.08)',withdateranges:true,details:false,hotlist:false,studies:[]});
 if(kind==='technical-analysis')Object.assign(config,{interval:'1D',displayMode:'single',showIntervalTabs:true});
 if(kind==='financials')Object.assign(config,{displayMode:'regular'});
 if(kind==='timeline')Object.assign(config,{feedMode:'symbol',displayMode:'regular'});
 if(kind==='screener')Object.assign(config,{market:'india',defaultColumn:'overview',defaultScreen:'general',showToolbar:true});
 if(kind==='symbol-overview')Object.assign(config,{symbols:members([value,...compare],3).map(r=>[r.name,'BSE:'+r.symbol+'|1D']),chartType:'area',lineWidth:2,chartOnly:false,showVolume:false,showMA:false,hideDateRanges:false,hideMarketStatus:false,scaleMode:'Percentage',dateRanges:['1m|1D','3m|1D','12m|1D','60m|1W','all|1M']});
 const url=new URL('/embed-widget/'+kind+'/',PROVIDER);url.searchParams.set('locale','en');url.searchParams.set('symbol',symbol);
 if(kind==='screener')url.searchParams.set('market','india');
 config['page-uri']='orbit-messaging.vercel.app';
 url.hash=encodeURIComponent(JSON.stringify(config));return url.href;
}
