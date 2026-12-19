// Speech input is limited to navigation. Never pass transcripts to an evaluator.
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
    window.OrbitVoice={parse};
    if(typeof document==='undefined')return;
    const el=id=>document.getElementById(id);
    const mic=el('orbit-voice'),sheet=el('voice-options'),auto=el('voice-auto'),status=el('voice-hint');
    if(!mic||!sheet)return;
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
    const key=()=> 'orbit.voice.onopen.'+currentUser?.id;
    const enabled=()=>localStorage.getItem(key())==='yes';
    const available=()=>currentUser?.id&&!document.hidden&&!window.OrbitAndroidBackground&&el('screen-dash')?.classList.contains('active')
        && !document.querySelector('dialog[open],.glass-modal-overlay.active,#screen-chat.active,#modal-voice-call.active,#orbit-call-mini:not(.hide),#modal-note.active,.finance-screen:not(.hide),#user-dropdown.open')
        && !window.OrbitIntroduction?.isActive()&&!document.activeElement?.matches('input,textarea,[contenteditable=true]');
    let listening=false,serial=0,web=null,pending=0;
    function paint(value){
        listening=value;
        mic.classList.toggle('is-listening',value);
        mic.setAttribute('aria-label',value?'Stop listening':'Voice commands');
        mic.setAttribute('aria-pressed',String(value));
        status.hidden=!value;
    }
    function stop(){
        clearTimeout(pending);
        if(!listening)return;
        serial++;
        paint(false);
        web?.abort();web=null;
        if(window.OrbitDevice)OrbitDevice('voiceStop').catch(()=>{});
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
    async function listen(automatic){
        if(listening||!available())return;
        const token=++serial,owner=currentUser.id;
        paint(true);
        try{
            const heard=await (window.OrbitDevice?OrbitDevice('voiceListen',{prompt:!automatic}):recognize());
            if(token!==serial||currentUser?.id!==owner||!available())return;
            const target=parse(heard,automatic);
            paint(false);
            if(target)await go(target);
            else if(!automatic||heard)showToast('Try “Orbit, open calculator”.','info');
        }catch(err){
            if(token===serial&&(!automatic||!/No command heard/.test(err.message)))showToast(err.message||'Tap the microphone to retry.','error');
        }finally{if(token===serial){paint(false);web=null}}
    }
    function onOpen(owner){
        clearTimeout(pending);
        if(!window.OrbitDevice||!owner||owner!==currentUser?.id||!enabled())return;
        let tries=0;
        const attempt=()=>{
            if(currentUser?.id!==owner||document.hidden||!enabled()||listening)return;
            if(available())void listen(true);
            else if(++tries<12)pending=setTimeout(attempt,600);
        };
        pending=setTimeout(attempt,1450);
    }
    window.OrbitVoice.onOpen=onOpen;
    mic.onclick=()=>{
        stop();
        auto.checked=!!window.OrbitDevice&&enabled();
        auto.parentElement.hidden=!window.OrbitDevice;
        el('voice-start').disabled=!window.OrbitDevice&&!Speech;
        el('voice-info').textContent=window.OrbitDevice||Speech?
            'Listens for one command. Your speech service may process audio online. Orbit does not save audio or transcripts.':
            'Speech recognition is unavailable in this browser.';
        sheet.showModal();
    };
    auto.onchange=()=>localStorage.setItem(key(),auto.checked?'yes':'no');
    el('voice-start').onclick=()=>{sheet.close();void listen(false)};
    el('voice-close').onclick=()=>sheet.close();
    status.onclick=stop;
    window.addEventListener('orbit-android-resume',()=>onOpen(currentUser?.id));
    window.addEventListener('orbit-android-pause',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    document.addEventListener('pointerdown',e=>{if(!mic.contains(e.target)&&!status.contains(e.target))stop()},true);
    document.addEventListener('focusin',e=>{if(e.target.matches('input,textarea,[contenteditable=true]'))stop()});
    const guard=new MutationObserver(()=>{if(listening&&!available())stop()});
    for(const node of document.querySelectorAll('#screen-dash,#modal-voice-call,#orbit-call-mini,#screen-chat'))
        guard.observe(node,{attributes:true,attributeFilter:['class']});
    document.addEventListener('click',async e=>{
        if(!e.target.closest('#orbit-test-music'))return;
        const url=orbitMusicUrl(el('orbit-alarm-music').value);
        if(!url)return showToast('Paste a YouTube song or playlist link first.','error');
        if(!window.OrbitDevice)return window.open(url,'_blank','noopener,noreferrer');
        try{if(await OrbitDevice('playMusic',{url}))return}catch{}
        showToast('Install YouTube Music or a browser to open this link.','error');
    });
})();
