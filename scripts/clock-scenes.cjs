// Render individual transparent layers so Android and web can animate them offline.
// Run with Playwright installed, optionally setting CHROME_PATH.
const {chromium}=require('playwright');
const sky=(a,b,c)=>`<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".7" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#fff5bb" stop-opacity=".7"/><stop offset="1" stop-color="#ffe9a3" stop-opacity="0"/></radialGradient></defs>
<path fill="url(#sky)" d="M0 0h400v240H0z"/>`;
const stars=Array.from({length:68},(_,i)=>`<circle opacity="${.32+i%5/7}" fill="#fff8d1" cx="${(i*117+i*i*13)%399}" cy="${(i*83+i*i)%148}" r="${.5+i%4*.25}"/>`).join('');
const trees=Array.from({length:46},(_,i)=>`<path fill="#162446" transform="translate(${i*9} ${214-36*Math.cos(i/9)}) scale(${.4+i%4*.17})" d="M0 0l-7 22h4l-9 14h5l-8 19h30l-8-19h5L3 22h4Z"/>`).join('');
const scenes={
  aurora:[sky('#081738','#185178','#6bdfc0')+stars+'<path fill="#427aa1" d="M0 190L78 116 160 180 225 134 300 168 344 125 400 158V240H0Z"/><path fill="#a3e0ec" d="M40 151L78 116 119 148 82 136 73 150 70 132Z M187 161L225 134 260 150 233 146 220 154 222 145Z"/><path fill="#122d52" d="M0 150Q170 243 400 147V240H0Z"/><path fill="#315878" d="M205 188Q91 204 210 210T133 240H310Q335 218 228 208T205 188Z"/>',
'<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#9776ff" stop-opacity="0"/><stop offset="1" stop-color="#64ffd7"/></linearGradient></defs><path fill="url(#a)" opacity=".76" d="M-40 -30H442V65C260 8 147 193 -40 71Z"/><path fill="url(#a)" opacity=".54" d="M21 -25H404C230 22 231 164 21 80Z"/>'],
  dunes:[sky('#973866','#ff8669','#ffd991')+'<circle cx="206" cy="125" r="46" fill="#fff4b0"/><path fill="#de6941" d="M0 151Q87 104 177 155T400 119V240H0Z"/><path fill="#ffac56" d="M0 171Q114 204 258 145Q310 124 400 173V240H0Z"/><path fill="#b43b37" d="M258 145Q180 192 302 240H400V173Q310 124 258 145"/><path fill="#55213f" d="M0 163Q125 165 173 198T400 203V240H0Z"/>',
'<g stroke="#562542" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="M132 66q9 -2 14 6q3 -10 13 -11M161 81q6 -1 10 4q2 -8 9 -9M186 56q6 -1 9 4q1 -7 8 -8"/></g>'],
  voyage:[sky('#344986','#e9948e','#ffe4af')+'<path fill="#746995" d="M0 135L78 89 164 168 322 95 400 130V240H0Z"/><path fill="#414775" d="M0 146Q228 243 400 129V240H0Z"/><path fill="#252b51" d="M0 200Q128 154 215 212L400 166V240H0Z"/>',
'<g transform="translate(200,82)"><path stroke="#fff1cf" stroke-width="2" d="M-14 29L-6 52H6L14 29" fill="none"/><rect x="-8" y="48" width="16" height="12" rx="3" fill="#763850"/><path fill="#ff6558" d="M-12 39C-78 -34 -23 -47 0 -47S78 -34 12 39Z"/><path fill="#ffde9d" d="M-6 39C-42 -32 -15 -47 0 -47S42 -32 6 39Z"/><path fill="#fb844a" d="M-2 39Q-13 -28 0 -47Q13 -28 2 39Z"/></g>'],
  dawn:[sky('#5268b3','#ffae79','#ffdc92')+`
    <circle cx="119" cy="120" r="108" fill="url(#glow)"/><circle cx="119" cy="120" r="39" fill="#fff1bb"/>
    <path fill="#ffe5c8" opacity=".65" d="M0 74h123Q105 60 81 64Q61 37 30 54Q13 51 0 57ZM280 105H400V77Q358 62 339 91Q305 85 280 105"/>
    <path fill="#bf7390" d="M0 135L51 111 84 133 115 128 171 157 220 121 240 130 302 90 335 115 368 99 400 109V240H0Z"/>
    <path fill="#ffbc95" d="M302 90l33 25-31-11-19 13 6-12-25 8Z"/>
    <path fill="#714f81" d="M0 100L90 152 127 146 200 177 248 165 328 126 400 155V240H0Z"/>
    <path fill="#49406c" d="M0 132Q80 146 140 192Q280 191 400 123V240H0Z"/>
    <path fill="#26345c" d="M0 150Q120 196 195 206Q300 178 400 167V240H0Z"/>
    ${trees}<path fill="#162446" d="M0 193Q84 218 181 235T400 193V240H0Z"/>
    <path stroke="#613e5b" stroke-width="2" fill="none" d="M43 89q6-2 11 3q2-6 10-7M80 104q5 0 8 4q3-6 9-6M153 50q9 0 12 6q4-9 15-10"/>
  `,`<g transform="translate(248 65)">
    <path d="M-9 49L-6 65H6L9 49" stroke="#522442" fill="none" stroke-width="2"/>
    <path fill="#64304c" d="M-9 62H9L6 74H-6Z"/>
    <path fill="#ca4055" d="M-10 52C-86 -36 6 -59 32 -21Q53 8 10 52Z"/>
    <path fill="#ffdd9e" d="M-9 52C-54 -45 26 -76 25 -2Q24 24 9 52Z"/>
    <path fill="#fe794b" d="M-3 52Q-23 -37 1 -36Q20 -34 3 52Z"/>
    <path fill="#943047" d="M-12 47H12L9 54H-9Z"/></g>`],
  tide:[sky('#102654','#478ba9','#f7baa5')+stars+`
    <circle cx="278" cy="72" r="82" fill="url(#glow)"/><path d="M287 43A30 30 0 1 0 306 88Q263 86 287 43" fill="#fff3cc"/>
    <path fill="#366484" d="M0 97L55 123 97 117 161 149 249 156 350 113 400 97V240H0Z"/>
    <path fill="#1c4163" d="M0 130L71 150 120 141 226 176 342 151 400 114V240H0Z"/>
    <path fill="#32869b" d="M0 161H400V240H0Z"/>
    ${Array.from({length:54},(_,i)=>`<path stroke="${i%3?'#a4ebe3':'#e8ebcc'}" opacity=".5" stroke-width="1.5" d="M${i*157%400} ${164+i*17%73}h${6+i%25}"/>`).join('')}
    <path fill="#fff3c9" opacity=".27" d="M90 93L292 115 90 99Z"/>
    <path fill="#fff3cf" d="M74 89h16l7 67H68Z"/><path fill="#d45245" d="M68 87l14-13 14 13v4H68ZM73 105h19l1 12H72ZM71 132h23l1 10H70Z"/>
    <path fill="#102944" d="M0 126L44 149 92 144 144 183H0ZM400 150L330 177 295 186H400Z"/>
    <path fill="#143858" d="M0 211Q70 196 186 220T400 203V240H0Z"/><path fill="#0c203e" d="M0 209Q140 245 400 216V240H0Z"/>
  `,`<g transform="translate(226 176)"><path fill="#ffbb72" d="M0 -79V-9H-48Q-24 -35 0 -79"/><path fill="#fff4d5" d="M4 -67L37 -9H4Z"/><path fill="#ec6861" d="M0 -86V-74L-22 -80Z"/><path fill="#122443" d="M-45 -5H44L31 8H-31Z"/><path fill="#fdc09b" d="M-34 12H21L-16 16Z"/></g>`],
  nova:[sky('#0e1637','#493c90','#ff89a5')+stars+`
    <defs><linearGradient id="orb" x2=".4" y2="1"><stop stop-color="#ffe9ac"/><stop offset=".5" stop-color="#f2868d"/><stop offset="1" stop-color="#993f90"/></linearGradient><clipPath id="cut"><circle r="61"/></clipPath></defs>
    <g transform="translate(164 108) rotate(-20)">
      <circle fill="url(#glow)" r="110" opacity=".6"/><circle fill="url(#orb)" r="61"/>
      <path clip-path="url(#cut)" fill="none" stroke="#ffe6ae" stroke-width="7" opacity=".27" d="M-64 -28Q-5 -3 70 -29M-68 -14Q2 10 64 -16M-70 23Q0 52 78 20"/>
      <path d="M-61 -13C-170 1 -106 17 0 17S170 1 61 -13" fill="none" stroke="#ffceae" stroke-width="8"/>
      <path d="M-63 -18C-188 1 -112 26 0 26S188 1 63 -18" fill="none" stroke="#e7b3ff" stroke-width="2"/>
    </g>
    <circle fill="#b8bbff" cx="314" cy="119" r="12"/>
    <path fill="#473980" d="M0 150L126 220 200 196 235 209 346 155 400 167V240H0Z"/>
    <path fill="#1c2147" d="M0 173L57 189 125 223 256 213 311 205 400 173V240H0Z"/>
    <path fill="#101932" d="M0 183Q157 282 400 194V240H0Z"/>
  `,`<g transform="translate(292 61) rotate(34)"><path d="M-47 0H47M0 -20V10" stroke="#fff" stroke-width="3"/><path fill="#80bdff" stroke="#e9fcff" d="M-45 -10h28v20h-28ZM17 -10h28v20H17Z"/><path stroke="#31569c" d="M-36 -10V10M-26 -10V10M26 -10V10M36 -10V10M-45 0H45"/><rect fill="#ffe3b0" x="-10" y="-12" width="20" height="24" rx="4"/><path fill="#fca574" d="M-14 -23H14Q0 0 -14 -23"/></g>`]
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const p=await browser.newPage({viewport:{width:400,height:240},deviceScaleFactor:2});
  for(const [scene,layers] of Object.entries(scenes).filter(([key])=>!process.env.NEW_ONLY||['voyage','aurora','dunes'].includes(key)))for(const [i,layer] of layers.entries()){
   await p.setContent('<style>body{margin:0}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240">'+layer+'</svg>');
   await p.screenshot({path:'assets/clock/'+scene+(i?'-motion':'')+'.png',omitBackground:true});
  }
 }finally{await browser.close()}
})();
