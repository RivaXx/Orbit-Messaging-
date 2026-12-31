// Speech input is limited to known commands. Never pass transcripts to an evaluator.
(() => {
    const routes = {
        torch:['torch','flashlight','torch light'],voiceprefs:['voice settings'],planner:['full calendar','full screen calendar','planner'],weather:['weather','forecast'],newalarm:['new alarm','add alarm','set alarm'],newnote:['new note','create note','take a note'],history:['calculator history'],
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
    // Validate the entire utterance before touching the calculator.
    function spokenMath(raw){
        const m=raw.toLowerCase().match(/^(?:calculate|what is|what's)\s+(.+?)\??$/);
        if(!m)return '';
        const words='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
        const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
        const number=s=>{
            if(/^\d{1,12}(?:\.\d{1,8})?$/.test(s))return s;
            if(words.includes(s))return String(words.indexOf(s));
            const [a,b,c]=s.split(' '),n=tens.indexOf(a);
            if(n<0||c||b&&!(words.indexOf(b)>0&&words.indexOf(b)<10))return '';
            return String((n+2)*10+(b?words.indexOf(b):0));
        };
        const parts=m[1].replace(/\bplus\b/g,'+').replace(/\bminus\b/g,'-').replace(/\b(?:times?|multiplied by)\b/g,'*').replace(/\b(?:over|divided by)\b/g,'/').split(/([+*/-])/);
        if(parts.length<3||parts.length>15)return '';
        const mapped=parts.map((s,i)=>i%2?s:number(s.trim()));
        return mapped.every(Boolean)?mapped.join(''):'';
    }
    function alarmTime(text){
        const m=text.toLowerCase().match(/^(?:set |add |create )?(?:an? )?alarm (?:at |for )?(.+?)\s*([ap])\.?\s*m\.?$/);
        if(!m)return '';
        const words='zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
        const a=m[1].split(/[: ]/);
        const hours=Number(a[0])||words.indexOf(a[0]);
        const min=a.slice(1).join(' ');
        const mins=({fifteen:'15',thirty:'30','forty five':'45'})[min]||min||'00';
        if(hours<1||hours>12||!/^[0-5]?\d$/.test(mins))return '';
        return String(hours%12+(m[2]==='p'?12:0)).padStart(2,'0')+':'+mins.padStart(2,'0');
    }
    function task(raw){
        const text=raw.trim().replace(/^(?:please |can you |could you |would you )+/i,'').replace(/[?!.]+$/,'');
        const duration=text.match(/^(?:start|set)(?: a)? (?:timer (?:for )?)?(\d{1,4}|[a-z]+(?: [a-z]+)?) (second|minute|hour)s?(?: timer)?$/i);
        if(duration&&/\btimer\b/i.test(text)){
            const n=Number(spokenMath('calculate '+duration[1].toLowerCase()+' plus zero').split('+')[0]);
            const seconds=n*({second:1,minute:60,hour:3600})[duration[2].toLowerCase()];
            if(seconds>=1&&seconds<=86400)return {kind:'timer',seconds};
        }
        if(/^(?:what(?:'s| is) (?:the )?|tell me (?:the )?|how(?:'s| is) (?:the )?)weather(?: today| like| right now)?$/i.test(text))return {kind:'weather'};
        if(/^(?:what time is it|tell me the time|what is the time)$/i.test(text))return {kind:'time'};
        if(/^(?:what is today(?:'s)? date|what day is it|today's date)$/i.test(text))return {kind:'date'};
        const list=text.match(/^(?:make|create|new|start)(?: a)? checklist (?:for |with )?(.+)/i);
        if(list)return {kind:'list',items:list[1].split(/,|\band\b|\bnext item\b/i).map(x=>x.trim()).filter(Boolean)};
        const editor=text.match(/^(preview html|run html|find in code|search code for|wrap code|unwrap code|zoom in|zoom out|next match|previous match)(?: (.+))?$/i);
        if(editor)return {kind:'editor',action:editor[1].toLowerCase(),text:editor[2]||''};
        return null;
    }
    function understand(raw){
        let q=raw.normalize('NFC').trim().replace(/\s+/g,' ').replace(/^(?:hey |hi )?(?:nova|नोवा|orbit|ऑर्बिट)[ ,.!]+/i,'').replace(/[।.!?]+$/,'').trim();
        q=q.replace(/^(?:(?:can|could|would) you |please |kindly |मुझे |मेरे लिए |mujhe |mere liye |zara |ज़रा )+/i,'');
        q=q.replace(/^(?:hey|hello|हेलो|हे|हाय)\s+(?:नोवा|nova|ऑर्बिट|orbit)[, ]+/i,'')
           .replace(/^(?:(?:please|plz|ज़रा|जरा|मुझे|मेरा|मेरी|मेरे|mere|mera|meri|mujhe|kindly|कृपया|प्लीज|प्लीज़|क्या तुम|क्या आप)\s+)+/i,'');
        const msg=q.match(/^(.+?) (?:ko|को) (?:message|msg|मैसेज|संदेश) (?:bhej do |bhejo |karo |भेज दो |भेजो |करो )?(.+)$/i);
        if(msg)return 'message '+msg[1]+' saying '+msg[2];
        const note=q.match(/^(?:ek |एक )?(?:note|नोट) (?:likho|likh do|banao|bana do|लिखो|लिख दो|बनाओ|बना दो)\s+(.+)$/i);
        if(note)return 'new note '+note[1];
        const search=q.match(/^(?:notes|नोट्स) (?:mein|me|में) (.+?) (?:dhundo|khojo|ढूंढो|खोजो)$/i);
        if(search)return 'find notes for '+search[1];
        if(/^(?:message|new note|take a note|write |append |replace |create |text |send |find |search )/i.test(q))return q;
        q=q.toLowerCase().replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406));
        if(/^(?:abhi |अभी )?(?:kitne baje(?: hain)?|time kya hai|कितने बजे हैं|समय क्या है)$/.test(q))return 'what time is it';
        if(/^(?:aaj |आज )?(?:ka |का )?(?:mausam|मौसम|weather) (?:kaisa hai|कैसा है|batao|बताओ)$/.test(q))return 'what is the weather';
        const words={'चार':4,'छह':6,'सात':7,'आठ':8,'नौ':9,'पंद्रह':15,'तीस':30,char:4,chaar:4,saat:7,aath:8,pandrah:15,tees:30,'पांच':5,'पाँच':5,'एक':1,'दो':2,'तीन':3,'दस':10,'बीस':20,ek:1,do:2,teen:3,paanch:5,panch:5,das:10,bees:20};
        const timer=q.match(/^(\S+) (मिनट|सेकंड|घंटे|घंटा|minutes?|seconds?|ghante|minute|hours?) (?:ka |का )?(?:timer|टाइमर)(?: (?:laga do|लगाओ|लगा दो|lagao|start karo))?$/);
        if(timer)return 'start a timer for '+(words[timer[1]]||timer[1])+' '+(/^(?:मिनट|min)/.test(timer[2])?'minutes':/^(?:सेकंड|sec)/.test(timer[2])?'seconds':'hours');
        q=q.replace(/ (?:please|प्लीज|प्लीज़|na|ना)$/,'')
           .replace(/ (?:खोल कर दिखाओ|ओपन कर दो|ओपन करो|खोल दीजिए|खोल दो|खोल देना|dikha do|open kar do|khol dena|kholna|khol dijiye|खोलना|चालू करो|दिखा दो)$/,'')
           .replace(/^(?:ओपन करो |ओपन |open up |go to |launch |show me |show |could i see |can i see )/,'');
        q=q.replace(/^(?:i (?:want|need) (?:to (?:open|see) )?|bring up |pull up |take me (?:to|into) |show me |open |खोलो )/,'').replace(/ (?:khol do|kholo|open karo|dikhao|खोल दो|खोलो|दिखाओ|please)$/,'').replace(/^(?:my |the |mera |mere |मेरा |मेरे )/,'').replace(/ (?:app|ऐप)$/,'');
        return ({'कैल्कुलेटर':'calculator','कॅल्क्युलेटर':'calculator','कैलक्युलेटर':'calculator','कैलकुलेटर ऐप':'calculator','नोटस':'notes','नोट्स ऐप':'notes','न्यूज़':'news','न्यूज':'news','खर्चों':'expenses','एक्सपेंस':'expenses','एक्सपेंसेस':'expenses','खाते':'debts','कर्ज':'debts','कैलेंडर खोलें':'calendar','कैलैण्डर':'calendar','कैलेंडर दिखाओ':'calendar','कैलेंडर खोलो':'calendar','सेटिंग':'settings','प्रोफाइल':'profile','घड़ी':'clock','घड़ी':'clock','टॉर्च':'torch','स्टॉपवॉच':'stopwatch','दोस्त':'friends','दोस्तों':'friends','कॉन्टैक्ट्स':'friends','चैट्स':'chats','वेदर':'weather','मौसम दिखाओ':'weather','हिसाब':'expenses','खर्च':'expenses','खर्चे':'expenses','खर्चा':'expenses',kharche:'expenses',kharcha:'expenses','नोट':'notes','कैलकुलेटर':'calculator','कैलकुलेटर खोलना':'calculator','मैसेज':'chats','चैट':'chats','अलार्म':'alarms','समाचार':'news','टाइमर':'timer','कैलेंडर':'calendar','कैलेंडर ऐप':'calendar','मौसम':'weather'})[q]||q;
    }
    // Only use lower-ranked hypotheses for navigation. Never substitute dictated text.
    function bestTranscript(input){
        const list=Array.isArray(input)?input:[input];
        const first=String(list[0]||'').trim();
        if(!first)return '';
        const phrase=understand(first);
        if(parse(phrase)||task(phrase)||spokenMath(phrase)||/(?:message|send|note |write|text |call |ko |को |भेज|लिख)/i.test(phrase))return first;
        const alternatives=list.slice(1).filter(t=>typeof t==='string'&&t.length<80)
          .map(t=>[t,parse(understand(t))]).filter(([,id])=>id&&!['newalarm','newnote','torch'].includes(id));
        return new Set(alternatives.map(([,id])=>id)).size===1?alternatives[0][0]:first;
    }
    window.OrbitVoice={parse,match,spokenMath,alarmTime,task,understand,bestTranscript};
    if(typeof document==='undefined')return;
    const el=id=>document.getElementById(id);
    const mic=el('orbit-voice'),sheet=el('voice-options'),auto=el('voice-auto'),status=el('voice-hint');
    if(!mic||!sheet)return;
    const review=el('voice-message'),settings=el('voice-persistent'),body=el('voice-body'),send=el('voice-send');
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
    const key=()=> 'orbit.handsFree.v1.'+currentUser?.id;
    const background=el('voice-background');
    const bgKey=()=>key()+'.minimized';
    const enabled=()=>Boolean(window.OrbitDevice&&currentUser?.id&&localStorage.getItem(key())==='yes');
    let running=false,serial=0,web=null,owner='',paused=false,pending=0,failed=false,working=false,recipient=null;
    let suspendedUntil=0;
    window.OrbitVoice.yieldMic=()=>{suspendedUntil=Date.now()+2200;stop()};
    const available=()=>Date.now()>suspendedUntil&&currentUser?.id===owner&&!paused&&!document.hidden&&!window.OrbitAndroidBackground&&
        !document.querySelector('#screen-auth.active,#modal-voice-call.active,#orbit-call-mini:not(.hide),#voice-rec-panel:not(.hide),#modal-live-camera.active,#orbit-ringing-alarm[open]')&&
        !(typeof voiceMediaRecorder!=='undefined'&&voiceMediaRecorder?.state==='recording')&&
        !window.OrbitIntroduction?.isActive();
    let quietTimer,signalTimer;
    function show(text){
        status.hidden=!text||enabled();
        mic.title=text?text+' · Tap to stop':'Hands-free · 38 MB on first use';
        status.querySelector('span').textContent=text;
        mic.classList.toggle('is-listening',running&&!failed);
        mic.classList.toggle('voice-error',failed);
        mic.setAttribute('aria-label',failed?'Retry voice recognition':mic.title);
        mic.setAttribute('aria-pressed',String(!!text||enabled()));
        el('voice-state').textContent=text|| (enabled()?'Paused':'Off');
    }
    function stop(release=false){
        clearTimeout(quietTimer);clearTimeout(pending);serial++;
        if(web){web.abort();web=null}
        if(window.OrbitDevice&&(running||release))OrbitDevice('voiceStop',{release}).catch(()=>{});
        running=false;show('');
    }
    function toggle(value){
        if(!currentUser?.id)return;
        localStorage.setItem(key(),value?'yes':'no');
        settings.checked=auto.checked=value;
        failed=false;
        if(!value&&review.open)review.close();
        if(value){stop();start(true,true)}else stop(true);
    }
    function sync(){
        clearTimeout(pending);
        if(!available()){if(running&&!(background.checked&&(document.hidden||paused)))stop();return}
        if(enabled()&&!running&&!failed)pending=setTimeout(()=>start(true,false),500);
    }
    function error(message){
        failed=true;stop(true);showToast(message,'error');
        el('voice-state').textContent=message+' Tap the Home mic to retry.';
    }
    async function start(always,prompt){
        if(running||!available())return;
        const session=++serial;
        running=true;
        show(always?'Preparing offline voice…':'Listening…');
        try{
            if(always){
                let names=[];
                try{
                    const rows=JSON.parse(localStorage.getItem('orbit_friends_cache_'+owner)||'[]');
                    const full=rows.filter(p=>!isUserBlocked(p.user_id)).map(p=>norm(p.display_name)).filter(Boolean);
                    names=[...new Set([...full.map(n=>n.split(' ')[0]),...full])].slice(0,100);
                }catch{}
                await OrbitDevice('voiceListen',{handsFree:true,session,prompt,background:background.checked,names});
                return;
            }
            const text=await(window.OrbitDevice?OrbitDevice('voiceListen',{prompt:true,language:el('nova-language')?.value||'mix'}):recognize());
            if(session!==serial)return;
            running=false;show('');
            await command(bestTranscript(text),false);
        }catch(e){if(session===serial)error(e.message||'Voice commands unavailable.')}
    }
    function receive({session,kind,value}){
        if(session!==serial||!running||!enabled()||!available())return;
        if(kind==='progress'){mic.style.setProperty('--pack',Number(value)+'%');show('Voice pack '+value+'%')}
        if(kind==='loading')show('Loading voice pack…');
        if(kind==='ready'){mic.style.setProperty('--pack','100%');show('Listening · “Orbit”')}
        if(kind==='signal'){
            mic.classList.add('hearing');clearTimeout(signalTimer);
            signalTimer=setTimeout(()=>mic.classList.remove('hearing'),480);
            if(el('voice-state').textContent.startsWith('No sound'))show('Listening · “Orbit”');
        }
        if(kind==='silent'){
            show('No sound · check Android microphone privacy and close other audio apps');
            showToast('No mic audio. Check Android microphone privacy.','info');
        }
        if(kind==='wake'){
            show('Ready for a command');showToast('Listening for your command…','info');
            clearTimeout(quietTimer);quietTimer=setTimeout(()=>{if(session===serial&&running)show('Listening · “Orbit”')},5500);
        }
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
    async function compose(query,uid,chatOnly=false){
        const generation=serial;
        const people=await directory(uid);
        if(!available()||uid!==owner||generation!==serial)return;
        const result=match(query,people);
        if(!result)return showToast('No matching friend. Try their full name or username.','info');
        if(chatOnly){
            if(result.friends.length!==1||result.text)return showToast('Say the full name or username.','info');
            const p=result.friends[0];
            return openDirectChat(p.id,p.name,p.dp);
        }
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
        const generation=serial,p=recipient,uid=owner,text=body.value.trim();
        if(!text)return;
        send.disabled=true;
        try{
            const friends=await directory(uid);
            if(generation!==serial||!available()||owner!==uid||!review.open||recipient!==p||body.value.trim()!==text)return;
            if(!friends.some(f=>f.id===p.id))throw Error('This friend is no longer available.');
            review.close();
            if(!home())throw Error('Finish your current action first.');
            await openDirectChat(p.id,p.name,p.dp);
            const input=el('msg-input');
            if(generation!==serial||!available()||currentUser.id!==uid||activeChatPeerId!==p.id||!el('screen-chat').classList.contains('active')||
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
    const talk=el('nova-talk'),roam=el('nova-roam');
    let speechWatch,utterance=0;
    function speaking(active){
        clearTimeout(speechWatch);
        document.querySelector('.nova-float')?.classList.toggle('talking',active);
        if(active)speechWatch=setTimeout(()=>speaking(false),22000);
    }
    window.OrbitVoice.speaking=speaking;
    function silence(){
        utterance++;speaking(false);
        window.speechSynthesis?.cancel();
        if(window.OrbitDevice)void OrbitDevice('novaSpeak',{text:''}).catch(()=>{});
    }
    function reply(text,greeting=false){
        if(!greeting)showToast(text,'info');
        if(!talk?.checked||!available())return;
        if(window.OrbitDevice)void OrbitDevice('novaSpeak',{text}).catch(()=>speaking(false));
        else if(window.speechSynthesis){
            const line=new SpeechSynthesisUtterance(text);
            const id=++utterance;
            line.lang=/[ऀ-ॿ]/.test(text)?'hi-IN':'en-IN';
            line.onstart=()=>{if(id===utterance)speaking(true)};
            line.onend=line.onerror=()=>{if(id===utterance)speaking(false)};
            speechSynthesis.cancel();speechSynthesis.speak(line);
        }
    }
    const language=el('nova-language');
    if(language)language.onchange=()=>localStorage.setItem(key()+'.lang',language.value);
    window.OrbitVoice.greet=text=>{
        if(!talk?.checked||!available()||working||review.open||running&&!enabled())return;
        const hindi={'Good morning!':'सुप्रभात!','Good afternoon!':'नमस्ते! दोपहर कैसी चल रही है?','Good evening!':'शुभ संध्या!','Good night!':'शुभ रात्रि!','Still awake?':'अभी तक जाग रहे हो?'};
        reply(language?.value==='hi-IN'?hindi[text]||text:text,true);
    };
    window.OrbitVoice.talkNow=async()=>{
        if(!available()||working||(!window.OrbitDevice&&!Speech))return;
        if(running&&!enabled()){stop();return;}
        const restore=enabled();
        if(running)stop();
        silence();
        try{await start(false,true);}
        finally{if(restore&&enabled()&&available()){failed=false;sync();}}
    };
    const display=[['size',62,' px'],['opacity',100,'%']];
    function applyDisplay(){
        const floating=document.querySelector('.nova-float');
        for(const [name,fallback,unit] of display){
            const slider=el('nova-'+name);
            if(!slider)continue;
            const value=Number(slider.value)||fallback;
            el('nova-'+name+'-value').textContent=value+unit;
            floating?.style.setProperty('--nova-'+name,name==='size'?value+'px':String(value/100));
        }
    }
    for(const [name] of display){
        const slider=el('nova-'+name);
        if(slider)slider.oninput=()=>{
            applyDisplay();
            localStorage.setItem(key()+'.'+name,slider.value);
        };
    }
    const restoreNova=el('nova-restore');
    if(restoreNova)restoreNova.onclick=()=>{
        if(!roam.checked)roam.click();
        window.dispatchEvent(new Event('nova-reset-position'));
        showToast('Nova restored','info');
    };
    function preferences(){
        for(const [name,fallback] of display){
            const slider=el('nova-'+name);
            if(slider)slider.value=localStorage.getItem(key()+'.'+name)||String(fallback);
        }
        applyDisplay();
        if(language)language.value=localStorage.getItem(key()+'.lang')||'mix';
        if(talk)talk.checked=localStorage.getItem(key()+'.speech')==='yes';
        if(roam)roam.checked=localStorage.getItem(key()+'.float')!=='no';
        document.body.classList.toggle('nova-enabled',!!roam?.checked);
    }
    for(const [field,suffix] of [[talk,'.speech'],[roam,'.float']])if(field)field.onchange=()=>{
        localStorage.setItem(key()+suffix,field.checked?'yes':'no');preferences();
        if(field===talk){
            if(!field.checked)silence();
            else if(window.OrbitWeatherCompanion)window.OrbitVoice.greet(OrbitWeatherCompanion.clockTime(new Date()).greeting);
        }
    };
    async function command(raw,automatic){
        if(!available()||!raw||(automatic&&!wake.test(raw)))return;
        const phrase=understand(raw.replace(wake,''));
        if(/^(?:stop listening|turn off voice|microphone off)[.!]?$/i.test(phrase))return toggle(false);
        if(working)return;
        const generation=serial;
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
            const action=task(phrase);
            if(action?.kind==='time')return reply(new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}));
            if(action?.kind==='date')return reply(new Date().toLocaleDateString([],{dateStyle:'full'}));
            if(action?.kind==='weather')return reply(el('orbit-weather-label')?.textContent||'Open Weather for your local forecast.');
            if(action?.kind==='editor'){
                const tools=document.querySelector('#modal-note.active[data-code-editor=true] .note-code-tools');
                if(!tools)return reply('Open a code note first.');
                const btn=tools.querySelector('[data-wrap]');
                if(action.action.endsWith('html')){
                    if(!/^\s*(?:<|\x60{3}html)/i.test(el('note-body-inp').value))return reply('Open an HTML note first.');
                    tools.querySelector('[data-code-run]').click();
                    const runner=document.querySelector('.orbit-code-runner[open]');
                    if(runner?.querySelector('[data-language]')?.value==='html')runner.querySelector('[data-run]').click();
                }else if(action.action.includes('wrap')){
                    if((btn.getAttribute('aria-pressed')==='true')!==action.action.startsWith('wrap'))btn.click();
                }else if(action.action.startsWith('zoom'))tools.querySelector(action.action==='zoom in'?'[data-plus]':'[data-minus]').click();
                else{
                    const panel=tools.querySelector('.code-find');if(panel.hidden)tools.querySelector('[data-find]').click();
                    if(action.text){const q=panel.querySelector('input');q.value=action.text;q.dispatchEvent(new Event('input'));}
                    else panel.querySelector(action.action==='previous match'?'[aria-label="Previous match"]':'[aria-label="Next match"]').click();
                }
                return;
            }
            const to=phrase.match(/^(?:please )?(?:message|text|send (?:a )?message to) (.+)$/i);
            const chat=phrase.match(/^(?:open )?chat (?:with )?(.+)$/i);
            const search=phrase.match(/^(?:search|find) notes? (?:for )?(.+)$/i);
            const note=phrase.match(/^(?:take a note|create (?:a )?note|new note) (?:saying )?(.+)$/i);
            const alarm=alarmTime(phrase);
            const math=spokenMath(phrase);
            const target=parse(phrase);
            if(!action&&!target&&!to&&!chat&&!search&&!math&&!alarm&&!note){reply('I could not match that request. Try opening a tool or dictating a note.');return}
            if(el('modal-note')?.classList.contains('active')){
                if(!await OrbitNotes.close())return showToast('Save this note before switching.','info');
                document.activeElement?.blur();
            }
            if(generation!==serial||!available())return;
            if(el('modal-settings')?.classList.contains('active'))closeSettingsModal();
            if(!home())return showToast('Close the editor or finish your draft first.','info');
            if(action?.kind==='timer'){
                await go('timer');
                const min=el('timer-inp-min'),sec=el('timer-inp-sec');
                if(!min||!sec||min.disabled||sec.disabled||el('timer-btn-toggle')?.disabled)return reply('Check the current timer first.');
                min.value=Math.floor(action.seconds/60);sec.value=action.seconds%60;
                await window.toggleTimer();
                if(el('timer-btn-toggle').textContent==='Pause')reply('Timer started.');
            }else if(action?.kind==='list'&&action.items.length){
                await go('newnote');
                const field=el('note-body-inp');
                if(generation===serial&&field&&!field.value&&el('modal-note')?.classList.contains('active')){
                    field.value=action.items.map(x=>'- [ ] '+x).join('\n');field.dispatchEvent(new Event('input',{bubbles:true}));
                    if(el('note-preview')?.hidden)el('note-preview-toggle')?.click();
                    reply('Checklist created with '+action.items.length+' items.');
                }
            }else if(chat||to)await compose((chat||to)[1],owner,!!chat);
            else if(alarm){
                await go('newalarm');
                const field=el('alarm-time-inp');field.value=alarm;field.dispatchEvent(new Event('input',{bubbles:true}));
            }else if(note){
                await go('newnote');
                const field=el('note-body-inp');
                if(generation===serial&&field&&!field.value&&el('modal-note')?.classList.contains('active')){
                    field.value=note[1];field.dispatchEvent(new Event('input',{bubbles:true}));
                }
            }else if(search){
                switchTab('notes');await loadPersonalNotes();
                const input=el('notes-search');
                if(input&&generation===serial){input.value=search[1];input.dispatchEvent(new Event('input'))}
            }else if(math){
                switchTab('calculator');calcInput('AC');for(const digit of math)calcInput(digit);calcInput('=');if(talk?.checked)reply(el('calc-val-display').textContent);
            }
            else {await go(target);if(talk?.checked&&target&&routes[target])reply('Opened '+routes[target][0]);}
        }catch{showToast('Could not open that tool or verify your friend. Try again.','error')}
        finally{working=false}
    }
    async function go(target){
        if(target==='torch'){
            if(window.OrbitDevice)return OrbitDevice('openTorch');
            return showToast('The flashlight requires Orbit for Android.','info');
        }
        if(target==='weather')return openOrbitWeatherConsent();
        if(target==='planner'){switchTab('calendar');return el('planner-expand')?.click()}
        if(target==='newalarm'){switchTab('clock');switchClockView('alarm');return openAddAlarmModal()}
        if(target==='newnote'){switchTab('notes');await loadPersonalNotes();return OrbitNotes.create()}
        if(target==='history'){switchTab('calculator');return toggleCalcHistory()}
        if(target==='voiceprefs'){openSettingsModal();el('settings-voice').closest('details').open=true;return}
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
            instance.lang=el('nova-language')?.value==='hi-IN'?'hi-IN':'en-IN';
            instance.continuous=false;
            instance.interimResults=false;
            instance.maxAlternatives=5;
            instance.onresult=e=>resolve(Array.from(e.results[0],item=>item.transcript));
            instance.onend=()=>resolve('');
            instance.onerror=()=>reject(Error('Check microphone access and try again.'));
            instance.start();
        });
    }
    function onOpen(id){
        if(!id)return;
        if(owner!==id){if(owner)stop(true);owner=id;failed=false}
        preferences();background.checked=localStorage.getItem(bgKey())==='yes';
        settings.checked=auto.checked=enabled();
        if(window.OrbitDevice)setTimeout(takeRequest,350);
        settings.closest('details').hidden=auto.parentElement.hidden=!window.OrbitDevice;
        sync();
    }
    async function takeRequest(){
        if(!window.OrbitDevice||!currentUser?.id||document.hidden||paused||!available())return;
        const action=await OrbitDevice('takeWidget').catch(()=>null);
        if(action==='disabled')return toggle(false);
        if(typeof action==='string'&&action)await command(action,true);
    }
    window.addEventListener('orbit-mic-permission',()=>{if(enabled()){stop();sync()}});
    window.addEventListener('orbit-widget',takeRequest);
    window.addEventListener('orbit-stop-mic',()=>toggle(false));
    background.onchange=async()=>{
        if(background.checked&&!await OrbitDevice('requestNotifications').catch(()=>false)){
            background.checked=false;showToast('Allow notifications to use the background microphone.','info');
        }
        localStorage.setItem(bgKey(),background.checked?'yes':'no');
        if(enabled()||background.checked)toggle(true);
    };
    Object.assign(window.OrbitVoice,{onOpen,receive});
    settings.onchange=()=>toggle(settings.checked);
    auto.onchange=()=>toggle(auto.checked);
    mic.onclick=()=>{
        if(owner!==currentUser?.id)onOpen(currentUser?.id);
        if(window.OrbitDevice){
            if(!enabled()&&!localStorage.getItem(key()))showToast('Hands-free on · English pack 38 MB on first use. Tap again to stop.','info');
            toggle(failed||!enabled());return;
        }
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
    const pause=()=>{paused=true;silence();
        if(enabled()&&background.checked){clearTimeout(pending);serial++;running=false;show('')}
        else stop(true);if(review.open)review.close()};
    const resume=()=>{paused=false;sync();if(window.OrbitDevice)setTimeout(takeRequest,200)};
    window.addEventListener('orbit-android-resume',resume);
    window.addEventListener('orbit-android-pause',pause);
    window.addEventListener('orbit-voice-paused',pause);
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
