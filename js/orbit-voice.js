// Speech input is limited to known commands. Never pass transcripts to an evaluator.
(() => {
    const routes = {
        calculator:['calculator','calculate','calc','कैलकुलेटर'],
        notes:['notes','note','my notes','notepad','नोट्स'],
        expenses:['expense','expenses','my expenses','expense tracker','expense calculator','spending','खर्चे'],
        debts:['debt','debts','my debts','debt tracker','debt calculator','loans'],
        'main-chats':['chats','chat','home','inbox','messages'],
        friends:['friends','contacts'],groups:['groups'],global:['global','global chat'],
        news:['news'],trending:['trending','trending news'],compass:['compass'],
        calendar:['calendar','calender','कैलेंडर'],settings:['settings','setting','सेटिंग्स'],
        profile:['profile','my profile'],clock:['clock','world clock'],
        alarm:['alarm','alarms','alarm clock','अलार्म'],timer:['timer'],stopwatch:['stopwatch','stop watch']
    };
    const aliases=new Map(Object.entries(routes).flatMap(([id,variants])=>variants.map(name=>[name,id])));
    function parse(text,automatic=false){
        let phrase=String(text||'').normalize('NFKC').toLowerCase().replace(/[.,!?।:]/g,' ').trim().replace(/\s+/g,' ');
        const wake=/^(?:(?:hey|hi|hello|ok|okay) )?(?:orbit|ऑर्बिट|ओरबिट) /;
        if(automatic&&!wake.test(phrase))return null;
        phrase=phrase.replace(wake,'').replace(/^(?:please )?(?:(?:open|launch|show me|show|go to|take me to|switch to|start) )?(?:the |my )?/,'')
            .replace(/ (?:please|for me)$/,'').replace(/ (?:खोलो|खोलें|खोल दो)$/,'').replace(/ (?:app|tab|section)$/,'');
        return aliases.get(phrase)||null;
    }
    const wake=/^(?:(?:hey|hi|hello|ok|okay) )?(?:orbit|ऑर्बिट|ओरबिट)[,.:!? ]+ */i;
    const norm=s=>String(s||'').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    function match(phrase,people){
        const query=norm(phrase);
        const hits=[];
        for(const p of people){
            for(const value of [p.name,p.handle,p.name?.split(' ')[0]]){
                const n=norm(value);
                if(n&&(query===n||query.startsWith(n+' ')))hits.push({p,n});
            }
        }
        hits.sort((a,b)=>b.n.length-a.n.length);
        if(!hits.length)return null;
        const best=hits[0].n;
        const friends=[...new Map(hits.filter(h=>h.n===best).map(h=>[h.p.id,h.p])).values()];
        let end=0;
        for(const word of phrase.matchAll(/[\p{L}\p{N}]+/gu)){
            end=word.index+word[0].length;
            if(norm(phrase.slice(0,end))===best)break;
        }
        return {friends,text:phrase.slice(end).replace(/^[,.:!? ]*(?:(?:saying|that says|say|message)\s+)?/i,'')};
    }
    window.OrbitVoice={parse,match};
    if(typeof document==='undefined')return;
    const el=id=>document.getElementById(id);
    const mic=el('orbit-voice'),sheet=el('voice-options'),auto=el('voice-auto'),status=el('voice-hint');
    if(!mic||!sheet)return;
    const review=el('voice-message'),settings=el('voice-persistent'),body=el('voice-body'),send=el('voice-send');
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
    const key=()=> 'orbit.handsFree.v1.'+currentUser?.id;
    const enabled=()=>Boolean(window.OrbitDevice&&currentUser?.id&&localStorage.getItem(key())==='yes');
    let running=false,serial=0,web=null,owner='',paused=false,pending=0,failed=false,working=false,recipient=null;
    let suspendedUntil=0;
    window.OrbitVoice.yieldMic=()=>{suspendedUntil=Date.now()+2200;stop()};
    const available=()=>Date.now()>suspendedUntil&&currentUser?.id===owner&&!paused&&!document.hidden&&!window.OrbitAndroidBackground&&
        !document.querySelector('#screen-auth.active,#modal-voice-call.active,#orbit-call-mini:not(.hide),#voice-rec-panel:not(.hide),#modal-live-camera.active,#orbit-ringing-alarm[open]')&&
        !(typeof voiceMediaRecorder!=='undefined'&&voiceMediaRecorder?.state==='recording')&&
        !window.OrbitIntroduction?.isActive();
    function show(text){
        status.hidden=!text;
        status.querySelector('span').textContent=text;
        mic.classList.toggle('is-listening',!!text);
        mic.setAttribute('aria-pressed',String(!!text));
        el('voice-state').textContent=text|| (enabled()?'Paused':'Off');
    }
    function stop(release=false){
        clearTimeout(pending);serial++;
        if(web){web.abort();web=null}
        if(window.OrbitDevice&&(running||release))OrbitDevice('voiceStop',{release}).catch(()=>{});
        running=false;show('');
    }
    function toggle(value){
        if(!currentUser?.id)return;
        localStorage.setItem(key(),value?'yes':'no');
        settings.checked=auto.checked=value;
        failed=false;
        if(value){stop();start(true,true)}else stop(true);
    }
    function sync(){
        clearTimeout(pending);
        if(!available()){if(running)stop();return}
        if(enabled()&&!running&&!failed)pending=setTimeout(()=>start(true,false),500);
    }
    function error(message){
        failed=true;stop(true);showToast(message,'error');
        el('voice-state').textContent='Unavailable · switch off and on to retry';
    }
    async function start(always,prompt){
        if(running||!available())return;
        const session=++serial;
        running=true;
        show(always?'Preparing offline voice…':'Listening…');
        try{
            if(always){
                await OrbitDevice('voiceListen',{handsFree:true,session,prompt});
                return;
            }
            const text=await(window.OrbitDevice?OrbitDevice('voiceListen',{prompt:true}):recognize());
            if(session!==serial)return;
            running=false;show('');
            await command(text,false);
        }catch(e){if(session===serial)error(e.message||'Voice commands unavailable.')}
    }
    function receive({session,kind,value}){
        if(session!==serial||!running||!enabled()||!available())return;
        if(kind==='progress')show('Voice pack '+value+'%');
        if(kind==='loading')show('Loading voice pack…');
        if(kind==='ready')show('Listening · “Orbit”');
        if(kind==='error')error(value);
        if(kind==='speech')void command(value,true);
    }
    function home(){
        if(review.open||document.querySelector('#orbit-planner[open] form:not([hidden]),#modal-note.active,.glass-modal-overlay.active,dialog[open]:not(.finance-screen):not(#orbit-planner)')||
            el('screen-chat')?.classList.contains('active')&&(el('msg-input').value||pendingAttachments.length||replyTargetMessage))return false;
        if(el('orbit-planner')?.open)el('orbit-planner').close();
        if(window.OrbitExpenses?.isOpen())OrbitExpenses.close();
        if(window.OrbitDebts?.isOpen())OrbitDebts.close();
        if(el('screen-chat')?.classList.contains('active'))navBackFromChat();
        return el('screen-dash')?.classList.contains('active');
    }
    async function directory(uid){
        const db=await ensureSupabase();
        const {data,error}=await db.from('friends').select('user_id,friend_id').or('user_id.eq.'+uid+',friend_id.eq.'+uid).eq('status','accepted');
        if(error)throw error;
        const ids=[...new Set(data.map(row=>row.user_id===uid?row.friend_id:row.user_id))].filter(id=>!isUserBlocked(id));
        const people=[];
        const saved=JSON.parse(localStorage.getItem('orbit_friends_cache_'+uid)||'[]');
        for(let i=0;i<ids.length;i+=80){
            const page=ids.slice(i,i+80);
            const profiles=await db.from('user_profiles').select('user_id,first_name,last_name,username,dp_url').in('user_id',page);
            for(const id of page){
                const p=profiles.data?.find(v=>v.user_id===id)||{};
                const cached=saved.find(v=>v.user_id===id)||globalUsersMap.get(id)||{};
                const name=[p.first_name,p.last_name].filter(Boolean).join(' ')||cached.display_name||p.username;
                if(name)people.push({id,name,handle:p.username||cached.username,dp:p.dp_url||cached.dp_url});
            }
        }
        return people;
    }
    function select(p){
        recipient=p;
        el('voice-peer').textContent=p.name+(p.handle?' · @'+p.handle:'');
        el('voice-friends').replaceChildren();
        body.hidden=false;
        send.disabled=!body.value.trim();
        el('voice-advice').textContent=body.value?'Review, then say “Orbit send message” or tap Send.':'Say “Orbit write” followed by your message, or type it here.';
    }
    async function compose(query,uid){
        const people=await directory(uid);
        if(!available()||uid!==owner)return;
        const result=match(query,people);
        if(!result)return showToast('No matching friend. Try their full name or username.','info');
        recipient=null;
        body.value=result.text;
        send.disabled=true;
        body.hidden=true;
        el('voice-peer').textContent='Choose a friend';
        el('voice-advice').textContent='More than one person matches. Tap the right name.';
        const list=el('voice-friends');list.replaceChildren();
        if(result.friends.length===1)select(result.friends[0]);
        else for(const p of result.friends){
            const button=document.createElement('button');
            button.textContent=p.name+(p.handle?' · @'+p.handle:' · '+p.id.slice(0,6));
            button.onclick=()=>select(p);list.append(button);
        }
        review.showModal();
    }
    async function deliver(){
        if(!recipient||send.disabled||!review.open||!available())return;
        const p=recipient,uid=owner,text=body.value.trim();
        if(!text)return;
        send.disabled=true;
        try{
            const friends=await directory(uid);
            if(!available()||owner!==uid||!review.open||recipient!==p||body.value.trim()!==text)return;
            if(!friends.some(f=>f.id===p.id))throw Error('This friend is no longer available.');
            review.close();
            if(!home())throw Error('Finish your current action first.');
            await openDirectChat(p.id,p.name,p.dp);
            const input=el('msg-input');
            if(!available()||currentUser.id!==uid||activeChatPeerId!==p.id||!el('screen-chat').classList.contains('active')||
               !currentRoom||input.value.trim()||pendingAttachments.length||replyTargetMessage||
               (typeof orbitEditingMessage!=='undefined'&&orbitEditingMessage)){
                throw Error('Chat changed or has a draft. Nothing sent.');
            }
            input.value=text;
            input.dispatchEvent(new Event('input',{bubbles:true}));
            await sendMessage();
        }catch(err){
            showToast(err.message||'Could not send. Check your connection.','error');
        }finally{if(review.open)send.disabled=!body.value.trim()}
    }
    async function command(raw,automatic){
        if(!available()||working||!raw||(automatic&&!wake.test(raw)))return;
        const phrase=raw.replace(wake,'').trim();
        working=true;
        try{
            if(review.open){
                if(/^(cancel|discard)$/i.test(phrase))review.close();
                else if(/^send message[.!]?$/i.test(phrase))await deliver();
                else if(recipient&&/^(write|replace|append) /i.test(phrase)){
                    body.value=(/^append /i.test(phrase)?body.value+' ':'')+phrase.replace(/^\w+ /,'');
                    select(recipient);
                }
                return;
            }
            const to=phrase.match(/^(?:please )?(?:message|text|send (?:a )?message to) (.+)$/i);
            const target=parse(phrase);
            if(!target&&!to){if(!automatic)showToast('Try “Orbit, open calculator”.','info');return}
            if(!home())return showToast('Close the editor or finish your draft first.','info');
            if(to)await compose(to[1],owner);
            else await go(target);
        }catch{showToast('Could not open that tool or verify your friend. Try again.','error')}
        finally{working=false}
    }
    async function go(target){
        if(target==='settings')return openSettingsModal();
        if(target==='profile')return openProfileScreen();
        if(target==='expenses'||target==='debts'){
            switchTab('notes');
            return target==='expenses'?OrbitExpenses.open():OrbitDebts.open();
        }
        if(['alarm','timer','stopwatch','clock'].includes(target)){
            switchTab('clock');
            return switchClockView(target==='clock'?'world':target);
        }
        switchTab(target);
    }
    function recognize(){
        return new Promise((resolve,reject)=>{
            const instance=web=new Speech();
            instance.lang=navigator.language||'en-IN';
            instance.continuous=false;
            instance.interimResults=false;
            instance.onresult=e=>resolve(e.results[0][0].transcript);
            instance.onend=()=>resolve('');
            instance.onerror=()=>reject(Error('Check microphone access and try again.'));
            instance.start();
        });
    }
    function onOpen(id){
        if(!id)return;
        if(owner!==id){if(owner)stop(true);owner=id;failed=false}
        settings.checked=auto.checked=enabled();
        settings.closest('details').hidden=auto.parentElement.hidden=!window.OrbitDevice;
        sync();
    }
    Object.assign(window.OrbitVoice,{onOpen,receive});
    settings.onchange=()=>toggle(settings.checked);
    auto.onchange=()=>toggle(auto.checked);
    mic.onclick=()=>{
        if(owner!==currentUser?.id)onOpen(currentUser?.id);
        auto.checked=enabled();
        auto.parentElement.hidden=!window.OrbitDevice;
        el('voice-start').disabled=!window.OrbitDevice&&!Speech;
        el('voice-info').textContent=window.OrbitDevice||Speech?
            'One command uses your speech service and may process audio online. Hands-free uses a one-time 38 MB English pack and listens locally while Orbit is open. Say “Orbit” before each command.':
            'Speech recognition is unavailable in this browser.';
        sheet.showModal();
    };
    el('voice-start').onclick=()=>{sheet.close();if(!enabled())void start(false,true);else sync()};
    el('voice-close').onclick=()=>sheet.close();
    status.onclick=()=>toggle(false);
    send.onclick=deliver;
    body.oninput=()=>send.disabled=!recipient||!body.value.trim();
    el('voice-cancel').onclick=()=>review.close();
    review.onclose=()=>{recipient=null;body.value='';el('voice-peer').textContent='';el('voice-friends').replaceChildren()};
    const pause=()=>{paused=true;stop(true);if(review.open)review.close()};
    const resume=()=>{paused=false;sync()};
    window.addEventListener('orbit-android-resume',resume);
    window.addEventListener('orbit-android-pause',pause);
    window.addEventListener('orbit-voice-paused',()=>{paused=true;stop()});
    window.addEventListener('orbit-voice-resumed',resume);
    document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
    const guard=new MutationObserver(sync);
    for(const node of document.querySelectorAll('#screen-auth,#modal-voice-call,#orbit-call-mini,#voice-rec-panel,#modal-live-camera'))
        guard.observe(node,{attributes:true,attributeFilter:['class']});
    document.addEventListener('toggle',sync,true);
    setInterval(()=>{if(enabled()&&!failed&&(!running||!available()))sync()},3000);
    document.addEventListener('click',async e=>{
        if(!e.target.closest('#orbit-test-music'))return;
        const url=orbitMusicUrl(el('orbit-alarm-music').value);
        if(!url)return showToast('Paste a YouTube song or playlist link first.','error');
        if(!window.OrbitDevice)return window.open(url,'_blank','noopener,noreferrer');
        try{if(await OrbitDevice('playMusic',{url}))return}catch{}
        showToast('Install YouTube Music or a browser to open this link.','error');
    });
})();
