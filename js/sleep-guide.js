// Android setup is per permission, not per build. Manual checks always remain available.
(() => {
    if (!window.OrbitDevice) return;
    const key = 'orbit_sleep_guide_build';
    let active, pending, opening = false;
    const shown = new Set();
    const background = () => document.hidden || window.OrbitAndroidBackground;
    const interrupted = () => document.querySelector('#modal-voice-call.active, #orbit-call-mini:not(.hide), #screen-auth.active');
    const busy = () => background() || interrupted() || window.OrbitIntroduction?.isActive()
        || document.querySelector('dialog[open], .glass-modal-overlay.active, .orbit-data-overlay, #user-dropdown.open, input:focus, textarea:focus, [contenteditable=true]:focus');

    const stages = {
        app: ['Notifications', 'Turn on Orbit alerts', 'Allow Orbit to notify you about messages and calls, even while your phone is asleep.', 'Allow notifications', 'Turn on alerts'],
        channel: ['Message alerts', 'Allow message alerts', 'In Android settings, open Orbit’s notification categories and turn on Messages.', 'Messages', 'Open notification settings'],
        full: ['Calls & alarms', 'When your phone sleeps', 'Let incoming calls and alarms appear full screen. In Android settings, switch on “Allow full-screen notifications” for Orbit.', 'Full-screen notifications', 'Open full-screen settings'],
        ready: ['Calls & alarms', 'While your phone sleeps', 'Full-screen access is on. Test an alarm, then lock your phone. The alarm should light up your screen without unlocking it.', 'Full-screen alerts on', 'Done'],
        error: ['Try again', 'Check Android settings', 'We couldn’t read your permissions. Open Android Settings, select Orbit under Apps and check Notifications and Full-screen notifications.', 'Orbit settings', 'Check again']
    };
    function stageOf(s) {
        if (typeof s?.notifications !== 'boolean' || typeof s.fullScreenCalls !== 'boolean') return 'error';
        if (!s.notifications) return 'app';
        if (!s.fullScreenCalls) return 'full';
        return s.messageChannel === false ? 'channel' : 'ready';
    }
    function paint(state,stage) {
        const [label,heading,body,example,action]=stages[stage];
        const changed=state.stage!==stage;
        state.stage=stage;
        const d=state.dialog;
        d.dataset.step=stage;
        d.querySelector('.sg-label').textContent=label;
        d.querySelector('h2').textContent=heading;
        d.querySelector('p').textContent=body;
        d.querySelector('.sg-example').textContent=example;
        d.querySelector('.sg-main').textContent=action;
        const target=d.querySelector('.sg-target');
        target.hidden=stage==='ready'||stage==='error';
        target.setAttribute('aria-label',action);
        if(changed && d.open) {
            d.querySelector('output').textContent='';
            d.querySelector('h2').focus({preventScroll:true});
            d.scrollTop=0;
        }
        d.querySelector('.sg-later').hidden=stage==='ready';
        d.querySelector('.sg-motion').hidden=stage==='error';
        d.querySelector('.sg-test').hidden=stage!=='ready'||!state.status?.lockTest;
        d.querySelector('.sg-help').hidden=stage!=='ready'||!state.status?.lockTest;
        if(stage==='ready' && state.status?.exactAlarms===false)d.querySelector('.sg-test').textContent='Allow exact alarms';
        else if(!state.testing)d.querySelector('.sg-test').textContent='Test alarm in 15 seconds';
    }
    async function check(state) {
        if (active!==state || state.working || background()) return;
        const ticket=++state.ticket;
        try {
            const status=await OrbitDevice('notificationDiagnostics');
            if(active!==state || ticket!==state.ticket) return;
            state.status=status;
            const next=stageOf(status);
            paint(state,next);
            if(status.notifications && notificationPreference('orbit_device_notifications',true)){
                window.updateNotificationSettingsUI?.();
                if(state.requested) {
                    state.requested=false;
                    void window.enableOrbitBackgroundPush?.(true);
                }
            }
        } catch {
            if(active===state && ticket===state.ticket) paint(state,'error');
        }
    }
    async function proceed(state) {
        if(active!==state || state.working) return;
        if(state.stage==='ready') return state.dialog.close();
        const button=state.dialog.querySelector('.sg-main');
        const hint=state.dialog.querySelector('output');
        hint.textContent='';
        state.ticket++;
        state.working=button.disabled=true;
        try {
            if(state.stage==='app'){
                state.requested=true;
                try{localStorage.setItem('orbit_device_notifications','true')}catch{}
                await OrbitDevice('requestNotifications');
            } else if(state.stage==='full') {
                const latest=await OrbitDevice('notificationDiagnostics');
                if(latest.fullScreenCalls===false)await OrbitDevice('fullScreenCallSettings');
            } else if(state.stage==='channel') {
                await OrbitDevice('notificationAppSettings');
            }
        } catch {
            hint.textContent='Open Android Settings → Apps → Orbit and check the permission there.';
        } finally {
            state.working=button.disabled=false;
            await check(state);
        }
    }
    async function show(manual=false){
        if(active || opening || (!manual && busy()))return;
        opening=true;
        try {
            // Continue checking actual system status even when the guide is dismissed.
            const status=await OrbitDevice('notificationDiagnostics');
            const stage=stageOf(status);
            if(!manual && (busy() || stage==='ready' || stage==='error' || !notificationPreference('orbit_device_notifications',true)))return;
            const remember='orbit.guide.seen.'+stage;
            if(!manual){
                if(shown.has(stage))return;
                try{
                    if(localStorage.getItem(remember)||localStorage.getItem(key)){
                        localStorage.setItem(remember,'yes');
                        localStorage.removeItem(key);
                        return;
                    }
                }catch{}
            }
            const dialog=document.createElement('dialog');
            dialog.id='orbit-sleep-guide';
            dialog.setAttribute('aria-labelledby','sg-heading');
            dialog.setAttribute('aria-describedby','sg-copy');
            dialog.innerHTML=document.getElementById('sleep-guide-template').innerHTML;
            document.body.append(dialog);
            const state={dialog,working:false,ticket:0,status};
            const observer=new MutationObserver(()=>{if(interrupted() || currentUser?.id!==state.owner)dialog.close()});
            state.owner=currentUser?.id;
            dialog.onclose=()=>{
                observer.disconnect();
                dialog.remove();
                if(active===state)active=null;
            };
            dialog.querySelector('.sg-target').onclick=dialog.querySelector('.sg-main').onclick=()=>proceed(state);
            dialog.querySelector('.sg-later').onclick=()=>dialog.close();
            dialog.querySelector('.sg-help').onclick=()=>{
                dialog.close();
                void window.orbitShowNotificationDiagnostics?.();
            };
            dialog.querySelector('.sg-test').onclick=async e=>{
                const b=e.currentTarget, hint=dialog.querySelector('output');
                if(state.testing)return;
                if(state.status?.exactAlarms===false){await OrbitDevice('clockSettings');return;}
                b.disabled=true;
                try{
                    if(!await OrbitDevice('testLockScreen'))throw Error();
                    state.testing=true;
                    hint.textContent='Lock your phone now. The test stops by itself after 20 seconds.';
                    b.textContent='Test scheduled';
                    setTimeout(()=>{if(dialog.open){state.testing=false;b.disabled=false;b.textContent='Test again in 15 seconds';hint.textContent='';}},35000);
                }catch{hint.textContent='Check exact alarm access and notification settings.';b.disabled=false;}
            };
            dialog.querySelector('.sg-motion').onclick=e=>{
                const paused=dialog.classList.toggle('sg-paused');
                e.currentTarget.textContent=paused?'Play animation':'Pause animation';
            };
            paint(state,stage);
            dialog.showModal();
            active=state;
            for(const el of document.querySelectorAll('#modal-voice-call,#orbit-call-mini,#screen-auth'))observer.observe(el,{attributes:true,attributeFilter:['class']});
            shown.add(stage);
            try{localStorage.setItem(remember,'yes');localStorage.removeItem(key)}catch{}
        } catch {
            if(manual)window.showToast?.('Could not check alerts. Try Check notification delivery.','error');
        } finally {opening=false}
    }
    function start(owner){
        clearTimeout(pending);
        let tries=0;
        const attempt=()=>{
            if(!owner || owner!==currentUser?.id || active)return;
            if(busy()){
                if(++tries<24)pending=setTimeout(attempt,850);
                return;
            }
            void show();
        };
        pending=setTimeout(attempt,1250);
    }
    function resume(){
        if(active)void check(active);
    }
    window.addEventListener('orbit-android-resume',resume);
    window.addEventListener('focus',resume);
    document.addEventListener('visibilitychange',resume);
    window.OrbitSleepGuide={start,open:()=>show(true)};
})();
