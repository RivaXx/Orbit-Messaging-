window.OrbitFinance=(()=>{
 const paths={home:'<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 4h2"/>',insights:'<path d="M4 20h16"/><rect x="5" y="11" width="3" height="6" rx="1"/><rect x="11" y="7" width="3" height="10" rx="1"/><rect x="17" y="3" width="3" height="14" rx="1"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',wallet:'<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 8V6a3 3 0 0 1 3-3h11m4 9h-6v5h6m-3-2.5h.01"/>',add:'<path d="M12 5v14M5 12h14"/>',back:'<path d="m14 5-7 7 7 7M7 12h14"/>',export:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',budget:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 8-8"/>',small:'<path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Zm13 1h1a3 3 0 0 1 0 6h-1M8 3v2m5-2v2"/>',major:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-9-2v4"/>'};
 Object.assign(paths,{
  notes:'<rect x="4" y="3" width="16" height="18" rx="4"/><path d="M8 8h8M8 12h8m-8 4h5"/>',
  shared:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/>',
  pin:'<path d="m9 3 6 0-1 6 4 4v2H6v-2l4-4Zm3 12v6"/>',
  archive:'<rect x="3" y="3" width="18" height="5" rx="2"/><path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8m-10 4h6"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 14h12l1-14M10 10v6m4-6v6"/>',
  template:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 9h18M10 9v12m4-8h3m-3 4h3"/>',
  receipt:'<path d="M5 3v18l3-2 4 2 4-2 3 2V3l-3 2-4-2-4 2ZM9 9h6m-6 4h6m-6 4h3"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  filters:'<path d="M3 6h8m4 0h6M3 12h2m4 0h12M3 18h12m4 0h2"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  wallpaper:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  list:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  edit:'<path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14Z"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  undo:'<path d="m8 3-5 5 5 5M3 8h10a7 7 0 0 1 0 14"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>',
  food:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18m11 0V3c-4 2-4 9 0 9"/>',
  transport:'<rect x="3" y="6" width="18" height="13" rx="4"/><path d="m5 6 2-3h10l2 3M3 12h18M6 19v2m12-2v2M7 15h.01M17 15h.01"/>',
  shopping:'<path d="M5 7h14l2 14H3ZM9 8V6a3 3 0 0 1 6 0v2"/>',
  health:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/>',
  bills:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 7h6m-6 4h6m-6 4h3"/>',
  bank:'<path d="m3 8 9-5 9 5ZM3 21h18M5 11v7m7-7v7m7-7v7"/>',
  excel:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M4 9h16M10 9v12m0-6h10"/>',
  csv:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6M8 13h1m3 0h4m-8 4h1m3 0h4"/>',
  pdf:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6M9 18v-6h3a2 2 0 0 1 0 4H9"/>',
  square:'<rect x="4" y="4" width="16" height="16" rx="4"/>',
  selected:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8 12 3 3 5-6"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  grip:'<circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/>'
 });
 const categoryIcon=value=>{const text=String(value||'').toLowerCase();return /food|drink|coffee|meal|grocery/.test(text)?'food':/transport|travel|petrol|fuel|car|auto/.test(text)?'transport':/shop|cloth/.test(text)?'shopping':/health|medical|doctor/.test(text)?'health':/bill|rent|utility/.test(text)?'bills':'receipt'};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.wallet)+'</svg>';
 function sheet(root,title){const d=document.createElement('dialog');d.className='debt-sheet finance-sheet';d.innerHTML='<header><h3>'+esc(title)+'</h3><button type="button" aria-label="Close" title="Close">'+icon('close')+'</button></header><div data-body></div><p role="alert"></p>';root.append(d);d.showModal();d.querySelector('header button').onclick=()=>d.remove();d.oncancel=e=>{e.preventDefault();d.remove()};return d;}
 async function download(blob,name,owner){
  const valid=()=>currentUser?.id===owner;if(!valid())throw Error('Account changed. Reopen the export.');
  if(window.OrbitDevice){if(blob.size>35*1024*1024)throw Error('Export is larger than 35 MB. Choose fewer records.');const id=await OrbitDevice('startFileExport',{size:blob.size});try{for(let offset=0;offset<blob.size;offset+=48*1024){if(!valid())throw Error('Account changed.');const bytes=new Uint8Array(await blob.slice(offset,offset+48*1024).arrayBuffer());await OrbitDevice('writeStickerShare',{id,offset,data:btoa(String.fromCharCode(...bytes))})}if(!valid())throw Error('Account changed.');await OrbitDevice('finishFileExport',{id,name,mime:blob.type});}finally{await OrbitDevice('cancelStickerShare',{id}).catch(()=>{})}}
  else{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 }
 function exportSheet(root,kind,getRows){const owner=currentUser?.id,d=sheet(root,'Export '+(kind==='debts'?'debts':'expenses'));d.querySelector('[data-body]').innerHTML='<p class="finance-muted">Amounts are in INR. Exports contain readable personal records.</p><label>Include<select data-scope><option value="view">Current filtered view</option><option value="all">All active records</option></select></label><div class="finance-export-options"><button type="button" data-format="xlsx">'+icon('excel')+'<span><b>Excel workbook</b><small>Formatted sheets · .xlsx</small></span></button><button type="button" data-format="csv">'+icon('csv')+'<span><b>CSV</b><small>Individual entries · Excel compatible</small></span></button><button type="button" data-format="pdf">'+icon('pdf')+'<span><b>PDF report</b><small>Summary and individual records</small></span></button></div>';let busy=false;d.onclick=async e=>{const format=e.target.closest('[data-format]')?.dataset.format;if(!format||busy)return;busy=true;d.querySelectorAll('button').forEach(b=>b.disabled=true);const status=d.querySelector('[role=alert]');status.textContent='Preparing your export…';try{if(currentUser?.id!==owner)throw Error('Account changed.');const rows=getRows(d.querySelector('[data-scope]').value),exporter=await import('./finance-export.mjs?v=finance-261'),blob=await exporter.create(kind,rows,format);if(!d.isConnected||currentUser?.id!==owner)throw Error('Export closed. Reopen to download.');await download(blob,'Orbit-'+kind+'-'+new Date().toISOString().slice(0,10)+'.'+format,owner);status.textContent=window.OrbitDevice?'Choose where to save in Android.':'Export downloaded.';}catch(e){status.textContent=typeof e?.message==='string'?e.message:'Could not export. Your data is unchanged.'}finally{busy=false;d.querySelectorAll('button').forEach(b=>b.disabled=false)}};return d;}
 return {icon,categoryIcon,esc,sheet,exportSheet,download};
})();
