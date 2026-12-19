// Layered chat art. Coordinates in portrait viewBox units, no device-pixel dependencies.
const fs=require('node:fs');
const palettes={
 dawn:['12244b','f59389','ffdc92','b36179','673d69','302949','16172e'],
 tide:['0c253e','398a98','ffd39f','32738b','1c556c','10324b','081f36'],
 nova:['070b25','38267b','f894af','965599','542e77','29194f','0e102e'],
 aurora:['030d26','0a4263','92f1cd','3b8096','214369','122e4b','08172b'],
 dunes:['702d51','fe9466','ffe395','ef8853','c85238','8a303b','421b32'],
 voyage:['242249','b1688e','ffd399','a06088','5d4978','30325c','181938']
};
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const path=(d,color,alpha=1)=>`<path d="${d}" fill="#${color}" opacity="${alpha}"/>`;
const dot=(x,y,r,color,alpha=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#${color}" opacity="${alpha}"/>`;
const wrap=content=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 1080" width="1080" height="2160">${content}</svg>`;
const gradient=(id,colors)=>`<linearGradient id="${id}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
for(const [name,[a,b,c,d,e,f,g]] of Object.entries(palettes)){
 let seed=name.charCodeAt(1)*179;
 const rand=n=>Math.floor(n*(seed=seed*16807%2147483647)/2147483647);
 const night=['nova','aurora'].includes(name),water=['tide','aurora','dawn'].includes(name);
 const x=name==='tide'?334:220,y=420;
 let base=`<defs>${gradient('sky',[a,b,c])}${gradient('water',[d,f,g])}
 <radialGradient id="halo"><stop stop-color="#${c}" stop-opacity=".65"/><stop offset="1" stop-color="#${c}" stop-opacity="0"/></radialGradient>
 <g id="pine">${path('M0 -130L-9 -99L-4 -102L-15 -76L-8 -78L-21 -51L-11 -55L-27 -27L-15 -31L-33 -5L-3 -9V6H3V-9L32 -5L16 -30L26 -27L10 -56L22 -52L8 -78L15 -75L5 -101L9 -99Z',g)}</g></defs>
 <path fill="url(#sky)" d="M0 0H540V1080H0Z"/><circle cx="${x}" cy="${y}" r="320" fill="url(#halo)"/>`;
 base+=repeat(night?290:66,i=>dot(rand(540),rand(night?510:242),i%13===0?1.45:0.74,'fffbec',.2+rand(65)/100));
 let motion='';
 if(name==='nova'){
   base+=`<defs>${gradient('planet',['ffdfa2','eb808f','773576','30215a'])}<clipPath id="sphere"><circle r="109"/></clipPath></defs><g transform="translate(267 371) rotate(-24)">
   <ellipse rx="230" ry="43" fill="none" stroke="#fbb5d9" stroke-width="14" opacity=".45"/><circle r="109" fill="url(#planet)"/>
   <g clip-path="url(#sphere)">${repeat(34,i=>path(`M-120 ${i*6-103}q120 33 240 0v${1+rand(6)}q-120 33 -240 0Z`,i%2?g:c,.12))}</g>
   ${repeat(9,i=>`<path d="M-${185+6*i} 0a${185+6*i} ${36+i} 0 0 0 ${370+i*12} 0" fill="none" stroke="#fff2da" stroke-width="${i%3?1:4}" opacity=".74"/>`)}</g>`;
   motion=dot(101,230,16,c)+dot(96,226,16,'995483')+dot(443,512,11,c)+repeat(9,i=>path(`M${rand(540)} ${rand(330)}l2 8 6 2 -6 2 -2 8 -2 -8 -6 -2 6 -2Z`,'fff3cd'));
 }else if(name==='aurora'){
   motion=`<defs><linearGradient id="veil" x2=".1" y2="1"><stop stop-color="#5e6dfb" stop-opacity="0"/><stop offset=".65" stop-color="#56ebed" stop-opacity=".18"/><stop offset="1" stop-color="#88ffc6" stop-opacity=".85"/></linearGradient></defs>`+
   repeat(4,i=>`<path transform="translate(0 ${i*41})" d="M-50 -220H590V70 C320 150 370 394 128 264 S-20 320 -50 340Z" opacity="${.85-i*.16}" fill="url(#veil)"/>`);
   base+=dot(368,353,38,'fffde4')+dot(380,344,35,'27597b');
 }else{
   base+=dot(x,y,name==='voyage'?51:85,'fff0bd');
   base+=repeat(21,i=>path(`M${rand(660)-220} ${270+rand(235)}q42 -5 79 -4t${40+rand(186)} 4Z`,'ffedd1',.23));
   if(name==='voyage'){
     motion=`<g transform="translate(282 295)"><path d="M-28 64L-11 111H11L28 64" fill="none" stroke="#502749" stroke-width="3"/><rect x="-13" y="108" width="26" height="19" rx="4" fill="#642a3c"/>
      ${[93,69,39,14].map((w,i)=>path(`M0 -94C${-w} -94 ${-w} -8 ${-w*.33} 68H${w*.33}C${w} -8 ${w} -94 0 -94`,['b64249','ff9965','ffe0a1','ff7054'][i])).join('')}
      <path d="M-66 8Q0 29 66 8M-55 33Q0 49 55 33" stroke="#fff1bb" fill="none" stroke-width="3"/></g>`;
   }else motion=repeat(7,i=>`<path transform="translate(${113+i*47} ${245+rand(95)}) scale(${.4+rand(80)/100})" d="M-19 -3Q-4 -3 0 5Q5 -9 21 -10Q6 -5 1 10Z" fill="#${f}"/>`);
 }
 if(name==='dunes'){
    base+=repeat(6,i=>{
      const dx=i%2?1:-1;
      return `<g transform="translate(${dx<0?540:0} ${492+85*i})">${path('M-3 37Q125 68 311 0Q382 -22 546 62V650H-3Z',[d,e,d,e,f,g][i])}
      ${path('M311 0Q219 69 546 123V62Q382 -22 311 0',i<3?f:g,.46)}
      ${repeat(11,k=>`<path d="M0 ${38+k*5}Q125 ${69+k*4} 311 ${k}" fill="none" stroke="#ffd399" opacity=".23"/>`)}</g>`.replace('translate('+ (dx<0?540:0)+' '+(492+85*i)+')','translate('+(dx<0?540:0)+' '+(492+85*i)+') scale('+dx+' 1)');
    });
 }else{
   for(let i=0;i<3;i++){
     const ridge=540+i*65;
     const pts=Array.from({length:15},(_,j)=>[j*43-20,ridge-rand(92)+Math.round(Math.sin(j+i*2)*31)]);
     base+=path('M'+pts.join('L')+'V1080H-20Z',[d,e,f][i]);
     for(let j=1;j<14;j++){
       const [u,v]=pts[j];
       if(v<pts[j-1][1]&&v<pts[j+1][1]){
         base+=path(`M${u} ${v}l43 ${pts[j+1][1]-v}l-38 69 6 -52Z`,a,.31);
         base+=path(`M${u-27} ${v+Math.round((pts[j-1][1]-v)*.63)}L${u} ${v}l28 ${Math.round((pts[j+1][1]-v)*.65)}l-22 -9 -6 15 -5 -17Z`,c,night?.65:.33);
       }
     }
   }
   if(water){
     base+='<path d="M0 702H540V1080H0Z" fill="url(#water)"/>';
     base+=repeat(210,i=>{const v=rand(357);return path(`M${i%2?rand(540):x-64+rand(128)} ${705+v}h${6+rand(69)}l-19 2Z`,i%2?b:c,i%2?.21:.37)});
     if(name==='tide')base+=`<g transform="translate(156 689)">${path('M-15 0L-9 -103H9L15 0Z','fff1ca')}${path('M-12 -38H12L11 -58H-11ZM-10 -80H10V-98H-10Z','ce4d46')}<path d="M-17 -100H17M-11 -103V-124H11V-103" stroke="#16253b" stroke-width="5" fill="#fff3a9"/>${path('M-17 -125L0 -141L17 -125Z',g)}<circle cy="-112" r="62" fill="url(#halo)"/>${path('M-168 6Q0 -31 76 12H-168Z',g)}</g>`;
   }
   base+=path('M0 803Q120 939 282 942T540 816V1080H0Z',g);
   if(name!=='nova') base+=repeat(55,i=>{const u=rand(540);return `<use href="#pine" transform="translate(${u} ${935-Math.round(Math.pow((270-u)/270,2)*110)}) scale(${.18+Math.abs(270-u)/300*rand(140)/100})"/>`});
   else base+=repeat(60,i=>dot(rand(540),807+rand(151),rand(4)+1,c,.47));
 }
 for(const [suffix,art] of [['',base],['-motion',motion]])fs.writeFileSync('assets/wallpapers/'+name+suffix+'.svg',wrap(art));
}
