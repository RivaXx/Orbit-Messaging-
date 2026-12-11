import {test} from 'node:test';import assert from 'node:assert/strict';
import {clock,progress,pending,calendarEvent,shortTime,suggestedName,displayPreferences} from '../js/countdown-core.mjs';
test('countdown uses absolute deadlines, clamps past and invalid times, survives a suspended clock',()=>{
 const end='2026-12-11T14:00:00Z',now=Date.parse(end)-8078000;
 assert.deepEqual(clock(end,now),{seconds:8078,hours:'02',minutes:'14',secs:'38'});
 assert.equal(clock(end,now+8078001).seconds,0);assert.equal(clock('bad',now).seconds,0);
 assert.equal(shortTime(end,now),'Sends in 2h 14m');assert.equal(shortTime(end,Date.parse(end)),'Sending…');
 assert.equal(progress(new Date(now).toISOString(),end,now+4039000),.5);
 assert.equal(progress(end,end,now),1);assert.equal(progress(end,'bad',now),1);
});
test('display controls validate modes, clamp sizes and never contain delivery state',()=>{
 assert.deepEqual(displayPreferences(null),{mode:'full',size:'medium',align:'left',width:100,animation:true,bubbles:true,expiry:'full'});
 assert.equal(displayPreferences({mode:'hidden',width:20}).width,60);
 assert.equal(displayPreferences({width:1000}).width,100);
 assert.equal(displayPreferences({mode:'injected',size:'bad',align:'bad',expiry:'bad'}).mode,'full');
 assert.deepEqual(displayPreferences({mode:'icon',size:'small',align:'right',width:75,animation:false,bubbles:false,expiry:'hidden',status:'cancelled'}),{mode:'icon',size:'small',align:'right',width:75,animation:false,bubbles:false,expiry:'hidden'});
});
test('soonest pending/failed jobs survive sorting; cancelled/sent jobs disappear in every projection',()=>{
 const rows=[{id:'a',scheduled_at:'2026-12-11T14:00Z',status:'pending'},{id:'b',scheduled_at:'2026-12-11T12:00Z',status:'failed'},{id:'c',status:'cancelled'},{id:'d',status:'sent'}];
 assert.deepEqual(pending(rows).map(r=>r.id),['b','a']);
 const event=calendarEvent({...rows[0],text:'Hello',metadata:{orbit_schedule_title:'Project sync'}});
 assert.equal(event.countdownId,'a');assert.equal(event.title,'Project sync');assert.equal(event.id,'countdown_a');
 assert.equal(suggestedName(' Hello\n there '),'Hello there');assert.equal(suggestedName('x'.repeat(100)).length,60);
});
