const {test}=require('node:test'),assert=require('node:assert/strict');
const core=import('../js/debts-core.mjs');

test('early payoff records only the exact remaining balance and survives Notes storage',async()=>{
 const c=await core,at='2026-12-06T10:00:00Z';
 for(const direction of ['owe','owed']){
  const d=c.validate({v:1,name:'Early payment',direction,total:10010,payments:[{id:'partial',amount:10,at}],due:'2099-12-10'});
  const next=c.payoff(d,at,'payoff');assert.equal(next.balance,0);assert.equal(next.paid,10010);assert.equal(next.payments[1].amount,10000);assert.equal(next.payments[1].at,at);assert.equal(next.due,d.due);assert.equal(d.payments.length,1);
  const restored=c.parse({content:c.encode(next)});assert.equal(restored.balance,0);assert.equal(restored.payments.length,2);assert.throws(()=>c.payoff(restored),/already settled/);
  assert.equal(c.validate({...restored,payments:restored.payments.filter(p=>p.id!=='payoff')}).balance,10000);
 }
 const large=c.payoff({v:1,name:'Exact paise',direction:'owe',total:999999999999,payments:[]},at,'large');assert.equal(large.payments[0].amount,999999999999);assert.equal(large.balance,0);
});
test('debt balances stay exact in minor units and reject excess repayments',async()=>{const c=await core,d=c.validate({v:1,name:'Bank',direction:'owe',total:c.money('100.10'),payments:[],due:'2026-12-10'});let next=c.repayment(d,'0.10','2026-12-06T10:00:00Z','one');next=c.repayment(next,'100','2026-12-06T10:01:00Z','two');assert.equal(next.balance,0);assert.equal(next.paid,10010);assert.throws(()=>c.repayment(next,'0.01'),/exceed/);assert.throws(()=>c.money('1e5'));assert.throws(()=>c.money('-1'));assert.throws(()=>c.money('1.001'));assert.throws(()=>c.validate({...d,due:'2026-02-31'}));});
test('debt Notes round-trip repayments, directions and due date without leaking nested records',async()=>{const c=await core,d={v:1,name:'A < B',direction:'owed',total:15000,payments:[{id:'p',amount:500,at:'2026-12-06T10:00:00Z'}],due:'2027-01-01',row:{private:'not part of data'}};const content=c.encode(d),parsed=c.parse({id:'note',content});assert.equal(parsed.balance,14500);assert.equal(parsed.direction,'owed');assert.equal(content.includes('private'),false);assert.equal(c.parse({lockbox:{},content}),null);assert.equal(c.parse({content:c.marker+'bad json'}),null);assert.equal(c.summary([parsed]).paid,500);});
