(() => {
 const root=document.getElementById('orbit-planner');
 if(!root)return;
 const date=s=>new Date(s+'T12:00:00');
 const plus=(s,n)=>{const d=date(s);d.setDate(d.getDate()+n);return studioDate(d)};
 function month(s,n){
    const d=date(s),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);
    d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return studioDate(d);
 }
 const fmt=(s,options)=>date(s).toLocaleDateString(undefined,options);
 const today=()=>studioDate(new Date());
 const escape=s=>escapeHtml(String(s??''));
 const icon=name=>'<i aria-hidden="true" class="fa-solid fa-'+name+'"></i>';
 const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 const shades=['#577aff','#139f82','#ed8052','#c462a0','#9371df','#358ea9'];
 let selected,mode,filter,query,remote,loading,owner,seq=0,editing=false;
 const googleId=()=>localStorage.getItem('orbit.google.calendar.'+owner);
 function range(){
   if(mode==='day')return [selected];
   const start=mode==='week'?plus(selected,-date(selected).getDay()):selected.slice(0,8)+'01';
   const n=mode==='week'?7:date(plus(month(start,1),-1)).getDate();
   return Array.from({length:n},(_,i)=>plus(start,i));
 }
 function items(day){
    const list=userCalendarEvents.filter(e=>e.date===day).map(e=>({...e,source:e.noteId?'Notes':e.countdownId?'Scheduled':'Events'}));
    const holiday=getIndianHoliday(day);
    if(holiday)list.push({...holiday,date:day,source:'Holidays',color:shades[2]});
    for(const g of remote)if(OrbitStudio.overlaps(g,day)){
      const t=new Date(g.start);
      list.push({source:'Google',google:g,title:g.title||'Busy',color:shades[1],date:day,time:g.allDay?'':studioDate(t)===day?t.toTimeString().slice(0,5):'00:00'});
    }
    return list.filter(e=>(!filter||filter===e.source)&&(!query||[e.title,e.desc,e.place].join(' ').toLowerCase().includes(query))).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 }
 async function refresh(){
    const ticket=++seq,id=googleId();remote=[];loading='';
    if(!id||!window.OrbitDevice){render();return}
    loading='Loading Google Calendar…';render();
    try{
      const keys=[...new Set(range().map(s=>s.slice(0,7)))];
      const results=await Promise.all(keys.map(k=>OrbitDevice('googleMonth',{calendar:id,year:+k.slice(0,4),month:+k.slice(5)-1})));
      if(!root.open||ticket!==seq||owner!==currentUser?.id)return;
      remote=[...new Map(results.flatMap(r=>r.events||[]).map(e=>[e.id+'-'+e.start,e])).values()];
      loading=results.some(r=>!r.events)?'Reconnect Google in the compact view.':results.some(r=>r.limited)?'Showing up to 500 Google events per month.':'';
    }catch{if(ticket!==seq)return;loading='Google events unavailable · Retry'}
    if(!editing)render();
 }
 function render(){
    if(!root.open||editing)return;
    const days=range(),first=days[0],last=days.at(-1),grid=['month','week'].includes(mode);
    const label=mode==='week'?fmt(first,{month:'short',day:'numeric'})+' – '+fmt(last,{month:'short',day:'numeric',year:'numeric'}):fmt(selected,{month:'long',year:'numeric',day:mode==='day'?'numeric':undefined});
    root.querySelector('#pl-date').textContent=label;
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    const calendar=root.querySelector('#pl-days');
    calendar.hidden=!grid;
    const grouped=new Map(days.map(day=>[day,items(day)]));
    calendar.innerHTML=grid?weekdays.map(x=>'<small>'+x+'</small>').join('')+
       '<span></span>'.repeat(date(first).getDay())+days.map(d=>{
        const entries=grouped.get(d);
        return '<button data-day="'+d+'" aria-label="'+d+', '+entries.length+' events" aria-pressed="'+(d===selected)+'" class="'+(d===today()?'pl-now':'')+'">'+date(d).getDate()+'<span>'+entries.slice(0,3).map(e=>'<i style="background:'+shade(e)+'"></i>').join('')+'</span></button>';
       }).join(''):'';
    const agenda=root.querySelector('#pl-agenda');
    agenda.replaceChildren();
    if(loading){
        const b=document.createElement('button');b.textContent=loading;b.onclick=refresh;agenda.append(b);
    }
    let count=0;
    for(const d of days){
        if(mode==='month'&&!query&&selected!==d)continue;
        const rows=grouped.get(d);
        if(!rows.length&&d!==selected)continue;
        const heading=document.createElement('h3');
        heading.textContent=(d===today()?'Today · ':'')+fmt(d,{weekday:'long',day:'numeric',month:'short'});
        agenda.append(heading);
        for(const e of rows){
            count++;
            const card=document.createElement('button');
            card.className='pl-card';card.style.setProperty('--event',shade(e));
            card.innerHTML='<time>'+escape(e.time||'All day')+(e.end?'<small>'+escape(e.end)+'</small>':'')+'</time><div><strong>'+escape(e.title)+'</strong><small>'+escape([e.source,e.place||e.desc].filter(Boolean).join(' · '))+'</small></div>'+icon('chevron-right');
            card.onclick=()=>{
                selected=d;
                if(e.google)return OrbitStudio.openEvent({event:e.google.id,start:e.google.start,end:e.google.end});
                if(e.noteId||e.countdownId){root.close();deleteCalendarEvent(e.id);return}
                if(e.source==='Holidays'){card.querySelector('div small').textContent=e.desc||e.title;card.classList.toggle('pl-detail');return}
                editor(e);
            };
            agenda.append(card);
        }
    }
    if(!count){
        const empty=document.createElement('div');empty.className='pl-empty';
        empty.innerHTML=icon('calendar-check')+'<strong>'+(query||filter?'No matching events':'Nothing planned')+'</strong><small>'+(query||filter?'Try another date or filter.':'Add a plan with the + button.')+'</small>';
        agenda.append(empty);
    }
 }
 const shade=e=>/^#[\da-f]{6}$/i.test(e.color)?e.color:shades[0];
 function persist(next){
    try{localStorage.setItem('orbit_cal_events',JSON.stringify(next.filter(e=>!e.noteId&&!e.countdownId)))}
    catch{return false}
    userCalendarEvents=next;return true;
 }
 function editor(e={}){
    editing=true;
    const form=root.querySelector('form');
    form.hidden=false;root.querySelector('main').hidden=true;
    form.innerHTML='<header><button type="button" data-back aria-label="Cancel">'+icon('xmark')+'</button><strong>'+(e.id?'Edit event':'New event')+'</strong><button class="pl-primary">Save</button></header>'+
       '<label>Title<input name="title" required maxlength="180" placeholder="What’s happening?"></label>'+
       '<label>Date<input type="date" required name="date" min="1900-01-01" max="2200-12-31"></label>'+
       '<label class="pl-check"><input type="checkbox" name="all">All day</label>'+
       '<section><label>Starts<input type="time" name="time"></label><label>Ends<input type="time" name="end"></label></section>'+
       '<label>Location<input name="place" maxlength="250" placeholder="Add a place or meeting link"></label>'+
       '<label>Details<textarea name="desc" rows="3" maxlength="5000"></textarea></label>'+
       '<label>Event colour<input type="color" name="color"></label>'+
       (e.id?'<section><button type="button" data-export>Export .ics</button><button type="button" data-del>Delete</button></section>':
        '<section><label>Repeat<select name="repeat"><option value="">Once</option><option>Daily</option><option>Weekly</option><option>Monthly</option></select></label><label>Occurrences<input type="number" name="count" min="2" max="52" value="4" disabled></label></section><small>Repeats create individually editable events.</small>')+
       '<p role="alert"></p><small>Saved on this device · '+escape(Intl.DateTimeFormat().resolvedOptions().timeZone)+'</small>';
    const fields=form.elements;
    for(const k of ['title','desc','place'])fields[k].value=e[k]||'';
    fields.date.value=e.date||selected;fields.time.value=e.time||'09:00';fields.end.value=e.end||'';
    fields.all.checked=Boolean(e.id&&!e.time);
    fields.all.onchange=()=>{fields.time.disabled=fields.end.disabled=fields.all.checked;fields.time.required=!fields.all.checked};
    fields.all.onchange();fields.color.value=shade(e);
    const alert=msg=>form.querySelector('p').textContent=msg;
    const back=()=>{editing=false;form.hidden=true;root.querySelector('main').hidden=false;refresh()};
    form.querySelector('[data-back]').onclick=back;
    if(e.id){
        form.querySelector('[data-export]').onclick=()=>exportOrbitCalendarEvent(e.id);
        form.querySelector('[data-del]').onclick=()=>{
            if(confirm('Delete this event?'))persist(userCalendarEvents.filter(row=>row.id!==e.id))?back():alert('Storage unavailable.');
        };
    }else fields.repeat.onchange=()=>fields.count.disabled=!fields.repeat.value;
    form.onsubmit=ev=>{
        ev.preventDefault();
        if(owner!==currentUser?.id)return root.close();
        const row={title:fields.title.value.trim(),date:fields.date.value,time:fields.all.checked?'':fields.time.value,end:fields.all.checked?'':fields.end.value,desc:fields.desc.value,place:fields.place.value,color:fields.color.value};
        if(!row.title)return alert('Enter a title.');
        if(row.end&&row.end<=row.time)return alert('Choose an end after the start on the same day.');
        const repeat=fields.repeat?.value,n=repeat?Number(fields.count.value):1;
        const rows=Array.from({length:n},(_,i)=>({...row,id:e.id||'ev_'+crypto.randomUUID(),date:repeat==='Monthly'?month(row.date,i):plus(row.date,i*(repeat==='Weekly'?7:1))}));
        if(rows.at(-1).date>'2200-12-31')return alert('Choose a shorter series.');
        if(!persist(userCalendarEvents.filter(r=>r.id!==e.id).concat(rows)))return alert('Could not save. Check storage.');
        selected=row.date;filter=query='';root.querySelector('main input').value=root.querySelector('main select').value='';back();
    };
 }
 function open(){
    if(root.open)return;
    owner=currentUser.id;selected=calSelectedDateStr;mode='month';filter=query='';editing=false;
    root.innerHTML='<main><header><button aria-label="Minimize calendar" data-min>'+icon('down-left-and-up-right-to-center')+'</button><strong>Calendar</strong><button data-today>Today</button><button aria-label="New event" class="pl-primary" data-new>'+icon('plus')+'</button></header>'+
       '<div class="pl-period"><button aria-label="Previous" data-dir="-1">'+icon('chevron-left')+'</button><h2 id="pl-date"></h2><button aria-label="Next" data-dir="1">'+icon('chevron-right')+'</button></div>'+
       '<nav>'+['month','week','day','agenda'].map(v=>'<button data-mode="'+v+'">'+v+'</button>').join('')+'</nav>'+
       '<section><input type="search" aria-label="Search visible dates" placeholder="Search this view"><select aria-label="Filter events"><option value="">All sources</option>'+['Events','Notes','Scheduled','Google','Holidays'].map(x=>'<option>'+x+'</option>').join('')+'</select></section>'+
       '<div id="pl-days"></div><div id="pl-agenda"></div></main><form hidden></form>';
    root.querySelector('main').onclick=ev=>{
        const b=ev.target.closest('button');if(!b)return;
        if(b.hasAttribute('data-min'))return root.close();
        if(b.hasAttribute('data-new'))return editor();
        if(b.dataset.day){selected=b.dataset.day;render();return}
        if(b.dataset.mode)mode=b.dataset.mode;
        else if(b.hasAttribute('data-today'))selected=today();
        else if(b.dataset.dir){
            const n=Number(b.dataset.dir);
            selected=mode==='week'||mode==='day'?plus(selected,mode==='week'?n*7:n):month(selected,n);
        }else return;
        refresh();
    };
    root.querySelector('input').oninput=e=>{query=e.target.value.trim().toLowerCase();render()};
    root.querySelector('select').onchange=e=>{filter=e.target.value;render()};
    root.showModal();refresh();
 }
 root.oncancel=ev=>{if(editing){ev.preventDefault();root.querySelector('[data-back]').click()}};
 root.onclose=()=>{
    seq++;remote=[];root.replaceChildren();
    if(owner!==currentUser?.id)return;
    calSelectedDateStr=selected;calCurrentMonth=date(selected).getMonth();calCurrentYear=date(selected).getFullYear();initCalendar();
 };
 window.addEventListener('orbit-android-resume',()=>{if(root.open&&!editing)refresh()});
 window.OrbitPlanner={open};
})();
