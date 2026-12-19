(() => {
 const files=window.OrbitEmojiFiles||{};
 const split=text=>typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(x=>x.segment):Array.from(text);
 const emoji=s=>/\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\ufe0f?\u20e3/u.test(s)&&!/[^\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3\d#*]/u.test(s);
 const only=text=>{const parts=split(String(text||'').replace(/\s/gu,''));return parts.length>0&&parts.length<=24&&parts.every(emoji)?parts:[];};
 function art(glyph){const file=files[glyph]||files[glyph.replace(/\ufe0f/g,'')];return file?'<img class="orbit-emoji-art" src="assets/emoji/'+file+'" alt="'+glyph+'" draggable="false" decoding="async">':'<span class="orbit-emoji-glyph">'+String(glyph).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</span>';}

 const types=[
    ['pulse',/[❤💕💓💗💖💘💝💞💟🧡💙💜💛💚🩷🩵🤍🤎🖤🫀😍🥰😘]/u],
    ['wave',/[👋🖐🤚✋🙌👏🤟🤙👍👌🤞✌🙏🎸🎤]/u],
    ['laugh',/[😂🤣😅😆😁😜🤪🤭😹]/u],
    ['float',/[☁🌙🪐🌎🌍🌏🎈🐟🐠🐋🦋🐦💧😴]/u],
    ['spark',/[⭐✨🌟⚡🔥🎉🎊💥🚀🌞☀🌻]/u],
    ['roll',/[⚽🏀🏈⚾🥎🎾🏐🛞🍩🍕🍊]/u]
 ];
 const inlinePattern=/(?:\p{Regional_Indicator}{2}|[#*0-9]\ufe0f?\u20e3|\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?(?:\u200d\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?)*(?:[\u{e0020}-\u{e007e}]+\u{e007f})?)/gu;
 function markup(glyph){
    const type=types.find(pair=>pair[1].test(glyph))?.[0]||'bounce';
    return '<span class="orbit-motion om-'+type+'">'+art(glyph)+'</span>';
 }
 function inline(text){
    let count=0;
    return text.replace(inlinePattern,g=>++count>64||/^[©®™]$/.test(g)?g:markup(g));
 }
 window.OrbitEmoji={only,markup,files,inline};
 if(typeof document==='undefined'||!window.IntersectionObserver)return;
 const active=new Set();
 function stop(el){el.classList.remove('om-play');active.delete(el)}
 function play(el,replay=false){
    if(document.hidden||document.body.classList.contains('orbit-document-hidden')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const cap=document.body.classList.contains('orbit-device-low')?4:12;
    if(replay&&active.has(el)){stop(el);void el.offsetWidth}
    if(active.size>=cap){if(!replay)return;stop(active.values().next().value)}
    active.add(el);el.classList.add('om-play');
 }
 const view=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
        if(!isIntersecting)stop(target);
        else if(target.isConnected)play(target);
    }
 },{threshold:.35});
 function visit(node,attach){
    if(node.nodeType!==1)return;
    const update=el=>{if(attach)view.observe(el);else{view.unobserve(el);stop(el)}};
    if(node.matches('.orbit-motion'))update(node);
    node.querySelectorAll('.orbit-motion').forEach(update);
 }
 const changes=new MutationObserver(rows=>rows.forEach(r=>{
    r.removedNodes.forEach(n=>visit(n,false));
    r.addedNodes.forEach(n=>visit(n,true));
 }));
 for(const root of document.querySelectorAll('#chat-feed,#orbit-unified-picker')){
    visit(root,true);changes.observe(root,{childList:true,subtree:true});
 }
 for(const event of ['animationend','animationcancel'])document.addEventListener(event,e=>{
    if(active.has(e.target)&&e.animationName.startsWith('om-'))stop(e.target);
 });
 document.addEventListener('click',e=>{
    const el=e.target.closest?.('#chat-feed .orbit-motion');
    if(el)play(el,true);
 },true);
 window.addEventListener('orbit-android-pause',()=>active.forEach(stop));

})();
