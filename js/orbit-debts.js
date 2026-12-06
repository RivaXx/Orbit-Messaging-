window.OrbitDebts=(()=>{
 let core,root,owner,filter='all',query='',generation=0,limit=60,view='home',month='',day='';const parsed=new WeakMap();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const active=()=>owner&&currentUser?.id===owner&&root?.open;
 const allRows=()=>OrbitNotes.state.rows.filter(r=>!r.deleted_at&&!r.archived).map(r=>{if(!parsed.has(r))parsed.set(r,core.parse(r));return parsed.get(r)}).filter(Boolean);
 const rows=()=>allRows().filter(r=>!r.conflict);
 function close(){generation++;root?.remove();root=null;owner=null;}
 const errorText=e=>typeof e?.message==='string'&&e.message.trim()?e.message:typeof e==='string'&&e.trim()?e:'Could not save. Your previous records are retained. Please try again.';
 function error(e){if(active()){root.querySelector('[data-debt-status]').textContent=errorText(e);}}
 async function open(id){
  close();const token=++generation;owner=currentUser?.id;if(!owner)return;
  core=await import('./debts-core.mjs?v=debt-260');await OrbitNotes.load();if(token!==generation||currentUser?.id!==owner)return;
  root=document.createElement('dialog');root.className='orbit-debts';root.setAttribute('aria-label','My debts');
  root.innerHTML='<header><button type="button" data-close aria-label="Back to Notes">←</button><div><small>'+esc(new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'}))+'</small><h2>My Debts</h2></div><button type="button" data-new aria-label="Add debt">＋</button></header><section data-summary class="debt-summary"></section><nav aria-label="Debt direction"><button data-filter="all">All</button><button data-filter="owe">I owe</button><button data-filter="owed">Owed to me</button></nav><label class="debt-search"><span>Search</span><input type="search" aria-label="Search debts" placeholder="Name or category"></label><p role="status" data-debt-status></p><main data-rows></main><footer>Saved in your Orbit Notes · Offline changes sync when connected<br><button type="button" data-alerts>Reminder notifications</button></footer>';
  document.body.append(root);root.showModal();root.addEventListener('cancel',e=>{e.preventDefault();close()});
  root.querySelector('[data-alerts]').onclick=()=>requestNotificationPermission();root.querySelector('[data-close]').onclick=close;root.querySelector('[data-new]').onclick=()=>edit();root.querySelector('input').oninput=e=>{query=e.target.value;limit=60;render()};
  root.querySelector('nav').onclick=e=>{const b=e.target.closest('[data-filter]');if(b){filter=b.dataset.filter;limit=60;render()}};
  const nav=document.createElement('nav');nav.className='debt-bottom-nav';nav.setAttribute('aria-label','Debt sections');nav.innerHTML=['home','calendar','insights','profile'].map(key=>'<button type="button" data-view="'+key+'">'+({home:'⌂',calendar:'▦',insights:'▥',profile:'○'})[key]+'<small>'+key[0].toUpperCase()+key.slice(1)+'</small></button>').join('');root.append(nav);
  nav.onclick=e=>{const key=e.target.closest('[data-view]')?.dataset.view;if(!key)return;if(key==='profile'){close();openProfileScreen();return;}view=key;day='';limit=60;render()};
  root.querySelector('[data-rows]').onclick=e=>{const date=e.target.closest('[data-calendar-day]')?.dataset.calendarDay;if(date){day=day===date?'':date;limit=60;render();return;}if(e.target.closest('[data-debt-more]')){limit+=60;render();return;}const id=e.target.closest('[data-debt]')?.dataset.debt;if(id)detail(id)};
  filter='all';query='';limit=60;view='home';month=localDay().slice(0,7);day='';render();if(id)detail(id);
 }
 function render(){
  if(!active())return;const all=rows().filter(r=>filter==='all'||r.direction===filter),s=core.summary(all),next=all.filter(r=>r.balance&&r.due).sort((a,b)=>a.due.localeCompare(b.due))[0];
  root.querySelector('[data-debt-status]').textContent=allRows().some(r=>r.conflict)?'Concurrent edits were preserved as conflict copies in Notes. Review them there; copies are excluded from these totals.':'';
  root.querySelector('[data-summary]').innerHTML='<small>Total outstanding'+(filter==='all'?' · both directions':'')+'</small><strong>'+core.format(s.balance)+'</strong><progress max="'+(s.total||1)+'" value="'+s.paid+'" aria-label="Total repaid"></progress><div><span>'+Math.round(s.total?s.paid/s.total*100:0)+'% repaid of '+core.format(s.total)+'</span><span>'+(next?'Next due: '+esc(core.dueLabel(next.due,localDay()).replace(/^Due /,'')):'No upcoming due date')+'</span></div>';
  root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
  root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-current',b.dataset.view===view?'page':'false'));
  if(view==='insights'){root.querySelector('[data-rows]').innerHTML=insights(all);return;}
  const list=all.filter(r=>(r.name+' '+r.category).toLocaleLowerCase().includes(query.toLocaleLowerCase())&&(view!=='calendar'||(day?r.due===day:r.due?.startsWith(month)))).sort((a,b)=>Number(!a.balance)-Number(!b.balance)||(a.due||'9999').localeCompare(b.due||'9999'));
  root.querySelector('[data-rows]').innerHTML=list.slice(0,limit).map(r=>'<button type="button" class="debt-card'+(!r.balance?' is-settled':'')+'" data-debt="'+esc(r.row.id)+'"><span class="debt-initial">'+esc(r.name.split(/\s+/).slice(0,2).map(p=>p[0]).join(''))+'</span><span class="debt-description"><b>'+esc(r.name)+'</b><small>'+esc(r.category)+' · '+(r.direction==='owe'?'I owe':'Owed to me')+'</small><progress max="'+r.total+'" value="'+r.paid+'" aria-label="Repaid"></progress></span><span class="debt-amount"><b>'+core.format(r.balance)+'</b><small>of '+core.format(r.total)+'</small><em class="'+(r.balance&&r.due&&r.due<localDay()?'is-overdue':'')+'">'+(!r.balance?'Settled':esc(core.dueLabel(r.due,localDay())))+'</em></span></button>').join('')+(list.length>limit?'<button type="button" data-debt-more>Show more debts</button>':'')||'<div class="debt-empty"><h3>A clear view of what’s owed</h3><p>Add your first debt or money owed to you. Balances update with every repayment.</p><button type="button" data-add-first>Add a debt</button></div>';
  root.querySelector('[data-add-first]')?.addEventListener('click',()=>edit());
  if(view==='calendar'){
   const days=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate(),first=new Date(month+'-01T12:00:00').getDay(),dates=new Map();for(const r of all)if(r.balance&&r.due)dates.set(r.due,(dates.get(r.due)||0)+1);
   root.querySelector('[data-rows]').insertAdjacentHTML('afterbegin','<section class="debt-calendar"><label>Due dates <input data-calendar-month type="month" aria-label="Calendar month" value="'+month+'"></label><div class="debt-calendar-grid">'+['S','M','T','W','T','F','S'].map(d=>'<span aria-hidden="true">'+d+'</span>').join('')+'<span style="grid-column:span '+(first||1)+';'+(!first?'display:none':'')+'"></span>'+Array.from({length:days},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0');return '<button type="button" data-calendar-day="'+date+'" aria-label="'+date+(dates.has(date)?' · '+dates.get(date)+' due':'')+'" aria-pressed="'+(date===day)+'">'+(i+1)+(dates.has(date)?'<i aria-hidden="true">•</i>':'')+'</button>'}).join('')+'</div><p>'+(day?'Due on '+esc(day)+' · tap selected date to clear':'Select a date to see its debts')+'</p></section>');
   root.querySelector('[data-calendar-month]').onchange=e=>{if(/^\d{4}-\d{2}$/.test(e.target.value)){month=e.target.value;day='';limit=60;render()}};
  }
 }
 function insights(all){
  const owe=core.summary(all.filter(r=>r.direction==='owe')),owed=core.summary(all.filter(r=>r.direction==='owed')),categories=new Map();for(const r of all)categories.set(r.category,(categories.get(r.category)||0)+r.balance);const max=Math.max(1,...categories.values());
  return '<section class="debt-insights"><h3>Your overview</h3><div><small>You owe</small><strong>'+core.format(owe.balance)+'</strong></div><div><small>Owed to you</small><strong>'+core.format(owed.balance)+'</strong></div><div><small>Repayments recorded</small><strong>'+core.format(owe.paid+owed.paid)+'</strong></div><h3>Outstanding by category</h3>'+[...categories].sort((a,b)=>b[1]-a[1]).map(([name,value])=>'<label>'+esc(name)+'<b>'+core.format(value)+'</b><progress value="'+value+'" max="'+max+'" aria-label="'+esc(name)+' outstanding"></progress></label>').join('')+'<p>'+all.filter(r=>!r.balance).length+' settled · '+all.filter(r=>r.balance&&r.due&&r.due<localDay()).length+' overdue</p></section>';
 }
 const localDay=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
 function sheet(title){const d=document.createElement('dialog');d.className='debt-sheet';d.innerHTML='<header><h3>'+esc(title)+'</h3><button type="button" aria-label="Close">×</button></header><div data-body></div><p role="alert"></p>';root.append(d);d.showModal();d.querySelector('header button').onclick=()=>d.remove();d.addEventListener('cancel',e=>{e.preventDefault();d.remove()});return d}
 async function save(data,row){
  if(!active())throw Error('Account changed. Reopen My Debts.');
  const values=core.validate(data),record=await OrbitNotes.saveRecord({title:values.name+' · '+(values.direction==='owe'?'I owe':'Owed to me'),content:core.encode(values),tags:['Debts'],folder:'Debts',reminder_at:values.balance&&values.due?new Date(values.due+'T09:00:00').toISOString():null},row,owner);
  if(!active())return;render();if(record.content!==core.encode(values))throw Error('Another edit changed this debt. Your version was preserved in Notes as a conflict copy. Review it before recording another repayment.');return record;
 }
 function edit(existing){
  const d=sheet(existing?'Edit debt':'New debt'),v=existing||{name:'',category:'Personal',total:0,direction:'owe',due:day,payments:[],v:1};
  d.querySelector('[data-body]').innerHTML='<form><label>Name<input name="name" required maxlength="100" value="'+esc(v.name)+'"></label><label>Direction<select name="direction"><option value="owe">I owe</option><option value="owed">Owed to me</option></select></label><label>Original amount (INR)<input name="amount" inputmode="decimal" required value="'+(v.total?v.total/100:'')+'" placeholder="0.00"></label><label>Category<input name="category" maxlength="80" value="'+esc(v.category)+'"></label><label>Due date<input name="due" type="date" value="'+esc(v.due)+'"></label><button class="debt-primary">Save debt</button></form>';
  const f=d.querySelector('form');f.elements.direction.value=v.direction;f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{const a=new FormData(f);await save({...v,name:a.get('name'),direction:a.get('direction'),category:a.get('category'),due:a.get('due'),total:core.money(a.get('amount'))},existing?.row);d.remove()}catch(e){d.querySelector('[role=alert]').textContent=errorText(e)}finally{b.disabled=false}};
 }
 function detail(id){
  const debt=rows().find(r=>r.row.id===id);if(!debt)return;const d=sheet(debt.name);let busy=false;
  d.querySelector('[data-body]').innerHTML='<strong class="debt-detail-balance">'+core.format(debt.balance)+(debt.balance?' outstanding':' · Settled')+'</strong><p>'+esc(debt.category)+' · '+(debt.direction==='owe'?'I owe':'Owed to me')+'</p><button type="button" data-edit>Edit details</button><h4>Repayments</h4><ol>'+debt.payments.map(p=>'<li>'+core.format(p.amount)+' <time>'+esc(new Date(p.at).toLocaleString())+'</time><button type="button" data-remove-payment="'+esc(p.id)+'">Undo repayment</button></li>').join('')+'</ol>'+(debt.balance?'<form><label>Repayment (INR)<input name="amount" inputmode="decimal" required placeholder="0.00"></label><button class="debt-primary">Record repayment</button></form><button type="button" data-payoff class="debt-payoff">'+(debt.direction==='owe'?'Pay off remaining balance':'Mark remaining balance received')+'</button><div data-payoff-confirm hidden><p>Record '+core.format(debt.balance)+' paid now? This clears the balance, even before its due date. You can undo it from Repayments.</p><button type="button" data-confirm-payoff class="debt-primary">Confirm payment</button><button type="button" data-cancel-payoff>Cancel</button></div>':'<p>Fully settled ✓</p>')+'<button type="button" data-note>Open underlying note</button><button type="button" data-trash>Move to Notes trash</button>';
  d.querySelector('[data-edit]').onclick=()=>{d.remove();edit(debt)};
  d.querySelector('[data-note]').onclick=()=>{close();OrbitNotes.open(id,{rawDebt:true})};
  const guard=async(fn)=>{if(busy)return;busy=true;try{d.querySelectorAll('button').forEach(b=>b.disabled=true);await fn();d.remove()}catch(e){d.querySelector('[role=alert]').textContent=errorText(e);d.querySelectorAll('button').forEach(b=>b.disabled=false)}finally{busy=false}};
  d.querySelector('[data-trash]').onclick=()=>guard(async()=>{await OrbitNotes.saveRecord({deleted_at:new Date().toISOString()},debt.row,owner);render()});
  d.querySelectorAll('[data-remove-payment]').forEach(b=>b.onclick=()=>guard(()=>save({...debt,payments:debt.payments.filter(p=>p.id!==b.dataset.removePayment)},debt.row)));
  const confirm=d.querySelector('[data-payoff-confirm]');
  d.querySelector('[data-payoff]')?.addEventListener('click',()=>{confirm.hidden=false;d.querySelector('[data-confirm-payoff]').focus()});
  d.querySelector('[data-cancel-payoff]')?.addEventListener('click',()=>{confirm.hidden=true;d.querySelector('[data-payoff]').focus()});
  d.querySelector('[data-confirm-payoff]')?.addEventListener('click',()=>guard(()=>save(core.payoff(debt),debt.row)));
  const f=d.querySelector('form');if(f)f.onsubmit=e=>{e.preventDefault();guard(()=>save(core.repayment(debt,new FormData(f).get('amount')),debt.row))};
 }
 document.addEventListener('orbit-encryption-locked',close);window.addEventListener('orbit-debts-refresh',render);document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
 function preview(row){
  if(row?.lockbox||!row?.content?.startsWith('ORBIT-DEBT/1\n'))return null;
  try{const d=JSON.parse(row.content.slice(13)),paid=d.payments.reduce((n,p)=>n+p.amount,0);if(d.v!==1||!['owe','owed'].includes(d.direction)||!Number.isSafeInteger(d.total)||!Number.isSafeInteger(paid)||paid<0||paid>d.total)return null;const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});return (d.direction==='owe'?'I owe':'Owed to me')+' · '+money.format((d.total-paid)/100)+(d.total===paid?' · Settled':' outstanding')+'\n'+(d.total===paid?'Fully repaid':d.due?'Due '+d.due:'No due date');}catch(_){return null}
 }
 return {open,close,preview,isOpen:()=>!!root?.open};
})();
