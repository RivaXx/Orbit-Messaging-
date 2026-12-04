(() => {
 const files=window.OrbitEmojiFiles||{};
 const split=text=>typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(x=>x.segment):Array.from(text);
 const emoji=s=>/\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\ufe0f?\u20e3/u.test(s)&&!/[^\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3\d#*]/u.test(s);
 const only=text=>{const parts=split(String(text||'').replace(/\s/gu,''));return parts.length>0&&parts.length<=24&&parts.every(emoji)?parts:[];};
 function markup(glyph){const file=files[glyph]||files[glyph.replace(/\ufe0f/g,'')];return file?'<img class="orbit-emoji-art" src="assets/emoji/'+file+'" alt="'+glyph+'" draggable="false" decoding="async">':'<span class="orbit-emoji-glyph">'+String(glyph).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</span>';}
 window.OrbitEmoji={only,markup,files};
})();
