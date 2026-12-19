(()=>{
    const byId=id=>document.getElementById(id);
    let version=0,cache=null;
    function leave(){
        ++version;
        cache=null;
        byId('studio-google')?.replaceChildren();
        document.querySelectorAll('.studio-mark').forEach(n=>n.classList.remove('studio-mark'));
    }
    function add(parent,tag,label,action){
        const el=document.createElement(tag);
        el.textContent=label;
        if(action){el.type='button';el.onclick=action}
        parent.append(el);
        return el;
    }
    function overlaps(e,date){
        const start=new Date(date+(e.allDay?'T00:00:00Z':'T00:00:00'));
        const next=new Date(start);
        if(e.allDay)next.setUTCDate(next.getUTCDate()+1);
        else next.setDate(next.getDate()+1);
        return e.start<+next&&Math.max(e.end,e.start+1)>+start;
    }
    function openEvent(args){
        OrbitDevice('calendarOpen',args).catch(()=>showToast('Open a calendar app on this phone first.','error'));
    }
    async function calendar(prompt=false,refresh=false){
        const box=byId('studio-google'),owner=currentUser?.id;
        if(!box||!owner||!byId('screen-dash').classList.contains('active')||byId('tab-calendar').classList.contains('hide'))return;
        const run=++version,key='orbit.google.calendar.'+owner;
        const calendarId=localStorage.getItem(key)||'';
        box.replaceChildren();
        document.querySelectorAll('.studio-mark').forEach(n=>n.classList.remove('studio-mark'));
        const row=add(box,'div','');
        add(row,'strong','Google Calendar');
        if(!window.OrbitDevice){
            const link=add(row,'a','Open ↗');
            link.href='https://calendar.google.com/calendar/u/0/r';
            link.target='_blank';link.rel='noopener noreferrer';
            return;
        }
        function disconnect(){
            localStorage.removeItem(key);
            leave();calendar();
        }
        if(!calendarId&&!prompt){
            add(row,'button','Connect',()=>calendar(true));
            add(box,'small','Choose a synced Google calendar. Orbit reads events on this phone only.');
            return;
        }
        if(calendarId)add(row,'button','Disconnect',disconnect);
        const status=add(box,'small','Reading calendars…');
        const year=calCurrentYear,month=calCurrentMonth;
        const token=[owner,calendarId,year,month].join('/');
        try{
            const data=!refresh&&calendarId&&cache?.token===token?cache.data:
                await OrbitDevice('googleMonth',{calendar:calendarId,year,month,prompt});
            if(run!==version||currentUser?.id!==owner)return;
            if(!data.calendars.length){
                status.textContent='Enable Google Calendar sync on your phone, then try again.';
                add(box,'button','Retry',()=>calendar(true,true));
                return;
            }
            const select=add(box,'select','');
            select.setAttribute('aria-label','Google account and calendar');
            select.add(new Option('Choose a calendar…',''));
            for(const c of data.calendars)select.add(new Option(c.name===c.account?c.account:c.name+' · '+c.account,c.id));
            select.value=calendarId;
            select.onchange=()=>{
                if(!select.value)return disconnect();
                localStorage.setItem(key,select.value);
                calendar(false,true);
            };
            if(!data.events||!calendarId){
                status.textContent='Select the account and calendar to show in Orbit.';
                return;
            }
            cache={token,data};
            const agenda=calViewMode==='agenda';
            const items=data.events.filter(e=>agenda||overlaps(e,calSelectedDateStr));
            const day=new Date(calSelectedDateStr+'T09:00:00');
            status.textContent=(agenda?'This month':day.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))+' · '+(items.length||'No')+' event'+(items.length===1?'':'s')+(data.limited?' · First 500 shown':'');
            for(const cell of document.querySelectorAll('.cal-day[data-day]')){
                if(data.events.some(e=>overlaps(e,cell.dataset.day)))cell.classList.add('studio-mark');
            }
            const list=add(box,'section','');
            for(const e of items){
                const d=new Date(e.start);
                const date=agenda?d.toLocaleDateString(undefined,{day:'numeric',month:'short',timeZone:e.allDay?'UTC':undefined})+' · ':'';
                const time=e.allDay?'All day':d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
                add(list,'button',date+time+' · '+(e.title||'Busy'),()=>openEvent({event:e.id,start:e.start,end:e.end}));
            }
            add(box,'button','＋ Add in calendar app',()=>openEvent({start:+day}));
        }catch(err){
            if(run!==version)return;
            cache=null;
            status.textContent=err.message||'Calendar unavailable';
            add(box,'button','Retry',()=>calendar(true,true));
        }
    }
    function profile(owner){
        const box=byId('studio-profile');
        if(!box||owner!==currentUser?.id)return;
        box.hidden=true;
        const prefix=currentUser.email?.split('@')[0]||'';
        const key='orbit.profile.tip.281.'+owner;
        if(!userProfile||Date.now()-Number(localStorage.getItem(key))<604800000)return;
        if(userProfile.first_name?.trim()&&userProfile.first_name!==prefix&&userProfile.username?.trim()&&userProfile.username!==prefix.replace(/[^a-zA-Z0-9_]/g,'_'))return;
        box.replaceChildren();
        const review=add(box,'button','',()=>{openProfileScreen();});
        add(review,'span','@').setAttribute('aria-hidden','true');
        add(review,'strong','Make your profile yours');
        add(review,'small','Check your real name and @username →');
        add(box,'button','×',()=>{localStorage.setItem(key,Date.now());box.hidden=true}).setAttribute('aria-label','Dismiss profile reminder');
        box.hidden=false;
    }
    window.OrbitStudio={leave,calendar,profile,overlaps,openEvent};
    function resume(){
        if(currentUser?.id && localStorage.getItem('orbit.google.calendar.'+currentUser.id))calendar(false,true);
    }
    window.addEventListener('orbit-android-resume',resume);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
})();
