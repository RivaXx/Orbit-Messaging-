import {money,format} from './debts-core.mjs?v=finance-261';
export {money,format};
export const marker='ORBIT-EXPENSE/1\n',budgetMarker='ORBIT-BUDGET/1\n';
export function validDay(value){return typeof value==='string'&&value.slice(0,4)!=='0000'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
export function validate(data){
 if(!data||data.v!==1||!String(data.name||'').trim()||String(data.name).length>100)throw Error('Add a description (up to 100 characters).');
 if(!Number.isSafeInteger(data.amount)||data.amount<=0||data.amount>999999999999)throw Error('Enter a positive expense amount.');
 if(!validDay(data.date))throw Error('Choose a valid expense date.');
 if(!['small','major'].includes(data.scale))throw Error('Choose small or major expense.');
 return {v:1,name:String(data.name).trim(),amount:data.amount,date:data.date,scale:data.scale,category:String(data.category||'Other').trim().slice(0,80)||'Other',method:String(data.method||'Other').slice(0,40),memo:String(data.memo||'').slice(0,2000)};
}
export function encode(data){return marker+JSON.stringify(validate(data));}
export function parse(row){if(row?.lockbox||!row?.content?.startsWith(marker))return null;try{return {...validate(JSON.parse(row.content.slice(marker.length))),id:row.id,row,conflict:String(row.title||'').endsWith(' (conflict copy)')}}catch(_){return null}}
export function budget(row){if(row?.lockbox||!row?.content?.startsWith(budgetMarker))return null;try{const b=JSON.parse(row.content.slice(budgetMarker.length));if(b.v!==1||!/^\d{4}-\d{2}$/.test(b.month)||!validDay(b.month+'-01')||!Number.isSafeInteger(b.amount)||b.amount<=0||b.amount>999999999999)return null;return {...b,row,conflict:String(row.title||'').endsWith(' (conflict copy)')}}catch(_){return null}}
