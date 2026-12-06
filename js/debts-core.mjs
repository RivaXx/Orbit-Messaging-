// Amounts are integer minor units. No floating-point balance arithmetic.
export const marker='ORBIT-DEBT/1\n';
export function money(value){
 const s=String(value).trim();if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(s))throw Error('Enter a positive amount with at most two decimal places.');
 const [whole,part='']=s.split('.'),n=Number(whole)*100+Number(part.padEnd(2,'0'));
 if(!Number.isSafeInteger(n)||n<=0)throw Error('Amount must be greater than zero.');return n;
}
export function validate(data){
 if(!data||data.v!==1||!['owe','owed'].includes(data.direction)||!String(data.name||'').trim()||String(data.name).length>100)throw Error('A name and debt direction are required.');
 if(!Number.isSafeInteger(data.total)||data.total<=0||data.total>999999999999)throw Error('Invalid original amount.');
 if(!Array.isArray(data.payments)||data.payments.length>1000)throw Error('Invalid repayment history.');
 const seen=new Set();let paid=0;
 for(const p of data.payments){if(typeof p.id!=='string'||seen.has(p.id)||!Number.isSafeInteger(p.amount)||p.amount<=0||!Number.isFinite(Date.parse(p.at)))throw Error('Invalid repayment.');seen.add(p.id);paid+=p.amount;}
 if(paid>data.total)throw Error('Repayments cannot exceed the original amount.');
 if(data.due&&!/^\d{4}-\d{2}-\d{2}$/.test(data.due)||data.due&&new Date(data.due+'T12:00:00').toISOString().slice(0,10)!==data.due)throw Error('Choose a valid due date.');
 return {...data,name:String(data.name).trim(),category:String(data.category||'Personal').slice(0,80),currency:'INR',paid,balance:data.total-paid};
}
export function parse(row){if(row?.lockbox||!row?.content?.startsWith(marker))return null;try{return {row,...validate(JSON.parse(row.content.slice(marker.length))),conflict:String(row.title||'').endsWith(' (conflict copy)')}}catch(_){return null}}
export function encode(data){const {paid,balance,row,conflict,...value}=validate(data);return marker+JSON.stringify(value);}
export function repayment(debt,amount,at=new Date().toISOString(),id=crypto.randomUUID()) {return validate({...debt,payments:[...debt.payments,{id,amount:money(amount),at}]});}
export function payoff(debt,at=new Date().toISOString(),id=crypto.randomUUID()) {
 const current=validate(debt);if(!current.balance)throw Error('This debt is already settled.');
 return validate({...current,payments:[...current.payments,{id,amount:current.balance,at}]});
}
export function summary(rows){return rows.reduce((s,r)=>{s.total+=r.total;s.paid+=r.paid;s.balance+=r.balance;return s},{total:0,paid:0,balance:0});}
export const format=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n/100);
export function dueLabel(due,today){if(!due)return 'No due date';const late=Math.round((Date.parse(today+'T00:00:00Z')-Date.parse(due+'T00:00:00Z'))/86400000);return late>0?'Overdue '+late+(late===1?' day':' days'):'Due '+new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',...(due.slice(0,4)!==today.slice(0,4)?{year:'numeric'}:{})}).format(new Date(due+'T12:00:00'));}
