export function clock(deadline, now=Date.now()) {
 const seconds=Math.max(0,Math.ceil((Date.parse(deadline)-now)/1000)||0);
 return {seconds,hours:String(Math.floor(seconds/3600)).padStart(2,'0'),minutes:String(Math.floor(seconds/60)%60).padStart(2,'0'),secs:String(seconds%60).padStart(2,'0')};
}
export function progress(start,end,now=Date.now()) {
 const a=Date.parse(start),b=Date.parse(end);
 return Number.isFinite(a)&&Number.isFinite(b)&&b>a?Math.min(1,Math.max(0,(now-a)/(b-a))):1;
}
export function suggestedName(text) {return String(text||'Scheduled message').replace(/\s+/g,' ').trim().slice(0,60)||'Scheduled message';}
export function pending(rows) {return rows.filter(r=>['pending','failed'].includes(r.status)).sort((a,b)=>Date.parse(a.scheduled_at)-Date.parse(b.scheduled_at)||a.id.localeCompare(b.id));}
export function shortTime(deadline,now=Date.now()){const c=clock(deadline,now);return !c.seconds?'Sending…':c.seconds>=3600?`Sends in ${Number(c.hours)}h ${Number(c.minutes)}m`:c.seconds>=60?`Sends in ${Math.ceil(c.seconds/60)}m`:`Sends in ${c.seconds}s`;}
export function calendarEvent(row){const date=new Date(row.scheduled_at),pad=n=>String(n).padStart(2,'0');return {id:'countdown_'+row.id,countdownId:row.id,title:row.metadata?.orbit_schedule_title||suggestedName(row.text),date:`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`,time:`${pad(date.getHours())}:${pad(date.getMinutes())}`,color:'#3B8CFF',desc:'Scheduled chat message · '+row.status};}
export function displayPreferences(value) {
 const v=value&&typeof value==='object'?value:{};
 return {mode:['full','compact','icon','hidden'].includes(v.mode)?v.mode:'full',size:['small','medium','large'].includes(v.size)?v.size:'medium',align:['left','center','right'].includes(v.align)?v.align:'left',width:Number.isFinite(v.width)?Math.max(60,Math.min(100,Math.round(v.width))):100,animation:v.animation!==false,bubbles:v.bubbles!==false,expiry:['full','icon','hidden'].includes(v.expiry)?v.expiry:'full'};
}
