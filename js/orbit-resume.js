// Small account-scoped navigation checkpoint. Content remains in the existing protected stores.
window.OrbitResume=(()=>{
    const el=id=>document.getElementById(id);
    const key=id=>'orbit-position-v1:'+id;
    const storage=()=>window.OrbitDevice?localStorage:sessionStorage;
    let pending=null,anchor=null,paused=null,owner=null,interaction=0,timer;
    const tab=()=>document.querySelector('.liquid-tab-btn.active')?.dataset.tab||'main-chats';
    function read(id){
        try{
            const data=JSON.parse(storage().getItem(key(id)));
            if(data&&Date.now()-data.time<86400000&&data.time<=Date.now())return data;
        }catch{}
    }
    function reset(){
        if(owner)try{storage().removeItem(key(owner));}catch{}
        owner=null;pending=anchor=paused=null;clearTimeout(timer);
    }
    function save(){
        if(!owner||owner!==currentUser?.id||pending)return;
        const data={time:Date.now(),tab:tab()};
        if(currentRoom&&el('screen-chat')?.classList.contains('active')){
            if(window.OrbitCrypto&&!OrbitCrypto.isUnlocked())return;
            data.room=currentRoom;
            const feed=el('chat-feed');
            if(feed&&feed.scrollHeight-feed.scrollTop-feed.clientHeight>60){
                const top=feed.getBoundingClientRect().top;
                const row=Array.from(feed.querySelectorAll('.msg-bubble-row[id]')).find(r=>r.getBoundingClientRect().bottom>top);
                if(row){data.row=row.id;data.offset=row.getBoundingClientRect().top-top;}
                data.bottom=feed.scrollHeight-feed.scrollTop;
            }
            paused=data;
        }else if(el('screen-dash')?.classList.contains('active')){
            paused=null;
            if(data.tab==='notes')data.filter=OrbitNotes.state.filter;
            data.scroll=el('tab-'+data.tab)?.scrollTop||0;
            if(data.tab==='notes'){
                data.note=OrbitNotes.resumeId?.();
                data.paper=document.querySelector('#modal-note .note-editor-paper')?.scrollTop||0;
                data.text=el('note-body-inp')?.scrollTop||0;
            }
        }else return;
        try{storage().setItem(key(owner),JSON.stringify(data));}catch{}
    }
    function pause(){
        if(!owner||owner!==currentUser?.id)return;
        save();
        if(currentRoom&&window.OrbitCrypto?.isUnlocked()){
            const text=el('msg-input')?.value;
            if(text)OrbitCrypto.saveDraft(currentRoom,text).catch(()=>{});
        }
    }
    function cancel(){interaction++;pending=null;anchor=null;}
    for(const type of ['pointerdown','keydown','wheel'])document.addEventListener(type,cancel,{capture:true,passive:true});
    window.addEventListener('pagehide',pause);
    window.addEventListener('orbit-android-pause',pause);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    function checkpoint(){
        clearTimeout(timer);timer=setTimeout(save,350);
    }
    function painted(room){
        const saved=anchor;
        if(!saved?.bottom||saved.room!==room)return;
        requestAnimationFrame(()=>{
            if(saved!==anchor||currentRoom!==room||owner!==currentUser?.id)return;
            const feed=el('chat-feed'),row=el(saved.row);
            if(!feed)return;
            if(row&&feed.contains(row))feed.scrollTop+=row.getBoundingClientRect().top-feed.getBoundingClientRect().top-saved.offset;
            else feed.scrollTop=Math.max(0,feed.scrollHeight-saved.bottom);
        });
    }
    function unlock(){
        if(!owner||owner!==currentUser?.id||!window.OrbitCrypto?.isUnlocked())return;
        const saved=pending||paused;
        if(!saved?.room)return;
        const cold=!!pending;
        pending=paused=null;
        if(cold?currentRoom||!el('screen-dash')?.classList.contains('active'):currentRoom!==saved.room)return;
        let item;
        try{
            const list=JSON.parse(localStorage.getItem('orbit_recent_chats_v27_'+owner)||'[]');
            item=list.find(r=>r.roomId===saved.room);
            if(cold&&JSON.parse(localStorage.getItem('orbit_hidden_rooms_'+owner)||'[]').includes(saved.room))return;
        }catch{return;}
        const self=saved.room==='self_'+owner;
        if(cold&&!self&&!item)return;
        anchor=saved;
        if(!cold){
            const input=el('msg-input');
            OrbitCrypto.readDraft(saved.room).then(text=>{
                if(text&&input&&!input.value&&currentRoom===saved.room&&owner===currentUser?.id&&OrbitCrypto.isUnlocked()){
                    input.value=text;handleInputResize(input);updateDynamicActionButtons();
                }
            }).catch(()=>{});
            window.orbitResumeCachedFeed?.(saved.room);
            return;
        }
        openChatRoom(saved.room,self?'Note to Self (You)':item.title,item?.dp_url||null,self,item?.peerUserId||null);
    }
    document.addEventListener('orbit-encryption-unlocked',()=>setTimeout(unlock,0));
    function start(id,interactive){
        owner=id;pending=anchor=paused=null;
        if(interactive){try{storage().removeItem(key(id));}catch{}return;}
        const args=new URLSearchParams(location.search);
        if(window.orbitPendingNote||['openRoom','note','callId','external'].some(k=>args.has(k)))return;
        const data=read(id);
        if(!data)return;
        const ticket=interaction;
        const valid=()=>ticket===interaction&&currentUser?.id===id&&owner===id&&!currentRoom&&!window.orbitPendingNote;
        if(data.room){pending=data;if(window.OrbitCrypto?.isUnlocked())unlock();return;}
        if(!Array.from(document.querySelectorAll('.liquid-tab-btn')).some(b=>b.dataset.tab===data.tab))return;
        requestAnimationFrame(async()=>{
            if(!valid()||!el('screen-dash')?.classList.contains('active'))return;
            if(data.tab!=='main-chats')switchTab(data.tab);
            if(data.tab==='notes'){
                await OrbitNotes.load();
                if(!valid()||tab()!=='notes')return;
                const filter=[...document.querySelectorAll('#notes-toolbar [data-note-filter]')].find(b=>b.dataset.noteFilter===data.filter);
                if(filter&&data.filter!=='all'&&!filter.disabled)filter.click();
                if(data.note&&OrbitNotes.state.rows.some(n=>n.id===data.note&&!n.deleted_at&&!n.lockbox)){
                    await OrbitNotes.open(data.note);
                    if(!valid()||OrbitNotes.resumeId()!==data.note)return;
                    const paper=document.querySelector('#modal-note .note-editor-paper');
                    if(paper)paper.scrollTop=data.paper||0;
                    el('note-body-inp').scrollTop=data.text||0;
                }
            }
            const panel=el('tab-'+data.tab);
            if(panel&&valid())panel.scrollTop=data.scroll||0;
        });
    }
    return {start,reset,checkpoint,painted,pause};
})();
