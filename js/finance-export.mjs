const enc=new TextEncoder();
export const mime={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',csv:'text/csv',pdf:'application/pdf'};
export const units=n=>String(Math.trunc(n/100))+'.'+String(n%100).padStart(2,'0');
const xml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
const cash=n=>({money:n});
export function dataset(kind,rows){
 if(!['debts','expenses'].includes(kind)||!rows.length)throw Error('No records in this view. Change the filters or choose all records.');
 if(rows.length>5000)throw Error('Export up to 5,000 records at a time. Narrow the date or search filter.');
 const sum=key=>rows.reduce((n,r)=>n+r[key],0);
 if(kind==='expenses')return [
  {name:'Summary',rows:[['Orbit Expenses','INR'],['Entries',rows.length],['Total spent',cash(sum('amount'))],['Small expenses',cash(rows.filter(r=>r.scale==='small').reduce((n,r)=>n+r.amount,0))],['Major expenses',cash(rows.filter(r=>r.scale==='major').reduce((n,r)=>n+r.amount,0))]]},
  {name:'Expenses',rows:[['Date','Description','Category','Size','Payment method','Amount (INR)','Notes','Record ID'],...rows.map(r=>[r.date,r.name,r.category,r.scale,r.method,cash(r.amount),r.memo,r.id||r.row?.id])]}];
 const payments=rows.flatMap(r=>r.payments.map(p=>[r.row?.id||r.id,r.name,p.id,p.at,cash(p.amount)]));if(payments.length>50000)throw Error('Too many repayments for one export. Select fewer debts.');
 return [{name:'Summary',rows:[['Orbit Debts','INR'],['Debts',rows.length],['Original amount',cash(sum('total'))],['Repaid',cash(sum('paid'))],['Outstanding',cash(sum('balance'))],['Settled debts',rows.filter(r=>!r.balance).length]]},
 {name:'Debts',rows:[['Name','Direction','Category','Original (INR)','Repaid (INR)','Outstanding (INR)','Due date','Status','Record ID','Repayment history (JSON)'],...rows.map(r=>[r.name,r.direction==='owe'?'I owe':'Owed to me',r.category,cash(r.total),cash(r.paid),cash(r.balance),r.due||'',r.balance?'Outstanding':'Settled',r.row?.id||r.id,JSON.stringify(r.payments.map(p=>({id:p.id,date:p.at,amountINR:units(p.amount)})))])]},
 {name:'Repayments',rows:[['Debt ID','Debt name','Payment ID','Recorded at','Amount (INR)'],...payments]}];
}
export function csv(table){
 const cell=value=>{if(value&&typeof value==='object')return units(value.money);if(typeof value==='number')return String(value);let s=String(value??'');if(/^[\s]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 return '\ufeff'+table.rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
const col=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
export function workbookFiles(sheets){
 const files={};const add=(path,body)=>files[path]=enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+body);
 add('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
 add('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 add('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 add('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
 add('xl/styles.xml','<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;INR &quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6753D8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"><alignment wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 sheets.forEach((s,i)=>{const max=Math.max(...s.rows.map(r=>r.length));add('xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+Array.from({length:max},(_,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+(j===0?24:22)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+s.rows.map((row,r)=>'<row r="'+(r+1)+'"'+(!r?' ht="28" customHeight="1"':'')+'>'+row.map((v,c)=>{const ref=col(c)+(r+1),money=v&&typeof v==='object';if(money||typeof v==='number')return '<c r="'+ref+'" s="'+(!r?1:money?2:3)+'"><v>'+(money?units(v.money):v)+'</v></c>';const text=String(v??'');if(text.length>32767)throw Error('A cell exceeds Excel’s text limit. Export this selection as CSV or PDF.');return '<c r="'+ref+'" s="'+(!r?1:0)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(text)+'</t></is></c>'}).join('')+'</row>').join('')+'</sheetData>'+(i>0?'<autoFilter ref="A1:'+col(max-1)+s.rows.length+'"/>':'')+'</worksheet>')});return files;
}
let zipReady;
async function zip(){if(globalThis.fflate)return globalThis.fflate;if(!zipReady)zipReady=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='assets/vendor/notes-fflate.js';s.onload=()=>resolve(globalThis.fflate);s.onerror=()=>{zipReady=null;reject(Error('Excel export module could not load. Retry.'))};document.head.append(s)});return zipReady;}
export async function create(kind,rows,format){
 const sheets=dataset(kind,rows);
 if(format==='csv')return new Blob([csv(sheets[1])],{type:mime.csv});
 if(format==='xlsx'){const f=await zip();return new Blob([f.zipSync(workbookFiles(sheets),{level:3})],{type:mime.xlsx});}
 if(format==='pdf'){
  const readable=v=>v&&typeof v==='object'?'INR '+units(v.money):String(v??'');
  const notes=[{title:'Orbit '+(kind==='debts'?'Debts':'Expenses')+' report',content:'Exported '+new Date().toLocaleString()+'\n'+sheets[0].rows.slice(1).map(row=>row.map(readable).join(': ')).join('\n')}];
  for(const row of sheets[1].rows.slice(1)){notes.push({title:String(row[0])+' · '+String(row[1]),content:sheets[1].rows[0].map((h,i)=>h+': '+readable(row[i])).join('\n')});}
  return OrbitNotePortability.exportFile('pdf',notes);
 }
 throw Error('Choose Excel, CSV or PDF.');
}
