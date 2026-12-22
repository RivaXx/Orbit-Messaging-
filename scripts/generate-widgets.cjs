const fs=require('node:fs'),root='apk/android/app/src/main/',write=(p,s)=>{fs.mkdirSync(require('node:path').dirname(root+p),{recursive:true});fs.writeFileSync(root+p,s.trim()+'\n')};
const rows="Analog|Dial|analog|2|2\nDigital|Local time|clock|2|2|clock\nWorld|World clock · UTC|clock|2|1|world clock\nDate|Today|date|2|2|full calendar\nWeek|Week strip|week|4|1|full calendar\nAlarm|Next alarm|alarm|2|1|alarms\nTimer|Countdown|timer|2|1|timer\nWatch|Stopwatch|timer|2|1|stopwatch\nWeather|Forecast|sun|3|2|weather\nRange|High and low|sun|2|1|weather\nBattery|Battery|bolt|2|1\nStorage|Phone storage|storage|2|1\nPhoto|Photo frame|image|2|2\nMusic|Music|music|2|2\nSteps|Activity|steps|2|1\nScreen|Screen time|chart|2|1\nRecord|Recorder|mic|1|1\nCamera|Camera|camera|1|1\nVideo|Video|video|1|1\nTorch|Flashlight|torch|1|1\nBluetooth|Bluetooth|bt|2|1\nPair|Pair a device|headphones|2|2\nWifi|Wi-Fi|wifi|1|1\nData|Mobile data|signal|2|1\nHotspot|Hotspot|wifi|2|1\nFlight|Airplane mode|plane|1|1\nRotate|Auto-rotate|rotate|2|2\nDisplay|Light and dark|moon|2|1\nBright|Brightness|sun|1|1\nSaver|Battery saver|bolt|2|1\nLocation|Location|pin|1|1\nNfc|NFC|nfc|1|1\nCast|Cast|cast|1|1\nSound|Sound|sound|1|1\nQuiet|Do not disturb|moon|2|1\nMic|Mic privacy|mic|2|1\nSharing|Nearby share|share|2|1\nControls|Home controls|home|2|1\nScan|Scan QR|scan|1|1\nRemote|TV remote|remote|2|1\nCalculator|Calculator|calc|2|1|calculator\nNotes|Notes|note|2|1|notes\nChats|Messages|chat|2|1|chats\nExpenses|Expenses|card|2|1|expenses\nVoice|Voice settings|mic|2|1|voice settings\nCompass|Compass|compass|1|1|compass\nTools|Orbit shortcuts|dots|4|1\nSettings|Settings|settings|2|1|settings".split('\n').map(s=>s.split('|'));
rows.push(...[
 ['Outlook','Five day forecast','sun','4','2','weather'],
 ['Playback','Media controls','music','3','1'],
 ['DataSaver','Data saver','signal','2','1'],
 ['PowerShare','Battery share','bolt','2','1'],
 ['Bedtime','Bedtime','moon','2','1'],
 ['Glyph','Flash alerts','bolt','2','2'],
 ['Headset','Earbuds','headphones','2','1'],
 ['Network','Connection','wifi','2','1'],
 ['Temperature','Battery temp','bolt','2','1'],
 ['Capture','Screen recorder','video','2','1']
]);
const icons=Object.fromEntries("clock M12,2a10,10 0,1 0,0.01 0M12,6v6l4,2\nalarm M12,5a8,8 0,1 0,0.01 0M12,9v4l3,2M3,5l3,-3M21,5l-3,-3M6,19l-1,2M18,19l1,2\ntimer M12,5a8,8 0,1 0,0.01 0M12,9v4l3,-2M10,2h4M18,7l2,-2\nsun M12,7a5,5 0,1 0,0.01 0M12,2v2M12,20v2M2,12h2M20,12h2M5,5l1.5,1.5M19,5l-1.5,1.5M5,19l1.5,-1.5M19,19l-1.5,-1.5\nbolt M14,2L4,14h7l-1,8L20,10h-7Z\nstorage M4,4h16v7H4zM4,13h16v7H4zM7,7h1M7,16h1\nimage M3,3h18v18H3zM3,17l6,-6 4,4 3,-3 5,5M15,6a1,1 0,1 0,0.01 0\nmusic M8,17V6l12,-3v12M8,17a3,3 0,1 0,0.01 0M20,15a3,3 0,1 0,0.01 0\nsteps M7,4c-4,0 -4,8 -2,9h5c0,-4 1,-9 -3,-9M6,16h3v2H6zM17,8c-4,0 -4,8 -2,9h5c0,-4 1,-9 -3,-9M16,20h3v1h-3z\nchart M4,20V14M9,20V4M14,20V9M19,20V6\nmic M9,6a3,3 0,0 1,6 0v6a3,3 0,0 1,-6 0zM5,11a7,7 0,0 0,14 0M12,18v4\ncamera M3,7h4l2,-3h6l2,3h4v13H3zM12,9a4,4 0,1 0,0.01 0\nvideo M3,6h12v12H3zM15,10l6,-3v10l-6,-3\ntorch M6,3h12v5l-3,4v9H9v-9L6,8zM6,7h12M12,14v1\nbt M6,6l11,11 -5,5V2l5,5 -11,11\nheadphones M4,16V11a8,8 0,0 1,16 0v5M4,13h4v7H4zM20,13h-4v7h4z\nwifi M2,8q10,-9 20,0M5,12q7,-7 14,0M8,16q4,-4 8,0M12,19v1\nsignal M4,19v-2M9,19v-6M14,19V8M19,19V3\nplane M11,3h2l1,7 8,4v2l-8,-2 -1,5 2,2H9l2,-2 -1,-5 -8,2v-2l8,-4z\nrotate M4,10a8,8 0,0 1,15,-2l1,1M20,5v4h-4M20,14a8,8 0,0 1,-15,2l-1,-1M4,19v-4h4\nmoon M20,15A9,9 0,0 1,9 3A10,10 0,1 0,20 15Z\npin M12,22Q-3,7 12,2Q27,7 12,22M12,8a2,2 0,1 0,0.01 0\nnfc M4,19V5h3l10,12V9M20,5v14h-3L7,9v6\ncast M3,11V4h18v15h-8M3,15a5,5 0,0 1,5 5M3,11a9,9 0,0 1,9 9M3,19v1\nsound M3,9h4l5,-5v16l-5,-5H3zM16,9q3,3 0,6M19,6q6,6 0,12\nshare M6,10l11,-5M6,14l11,5M5,10a2,2 0,1 0,0.01 0M18,2a2,2 0,1 0,0.01 0M18,17a2,2 0,1 0,0.01 0\nhome M3,11l9,-8 9,8v10h-6v-7H9v7H3z\nscan M3,8V3h5M16,3h5v5M21,16v5h-5M8,21H3v-5M8,8h3v3H8zM15,8v3M8,15h2M14,14h2v2\nremote M8,2h8v20H8zM12,6v1M12,12v5M10,14h4\ncalc M5,3h14v18H5zM9,7h6M9,12h1M14,12h1M9,16h1M14,16h1\nnote M4,3h16v12l-6,6H4zM14,21v-6h6M8,8h8M8,12h4\nchat M3,4h18v13H9l-6,4zM7,9h10M7,13h5\ncard M2,5h20v14H2zM2,10h20M6,15h3\ncompass M12,2a10,10 0,1 0,0.01 0M16,8l-2,6 -6,2 2,-6z\nsettings M4,7h3M11,7h9M7,5h4v4H7zM4,17h9M17,17h3M13,15h4v4h-4z".split('\n').map(l=>[l.split(' ')[0],l.slice(l.indexOf(' ')+1)]));
Object.assign(icons,{skip:'M5,5l10,7 -10,7zM19,5v14',previous:'M19,5L9,12l10,7zM5,5v14',play:'M4,5l9,7 -9,7zM17,5v14M21,5v14'});
const ns='xmlns:android="http://schemas.android.com/apk/res/android"';
for(const night of [false,true])write('res/values'+(night?'-night':'')+'/widgets.xml','<resources><color name="ow_surface">'+(night?'#181B1B':'#FAFAFC')+'</color><color name="ow_ink">'+(night?'#F7F8FA':'#15191A')+'</color><color name="ow_sub">'+(night?'#B4BDBC':'#485156')+'</color><color name="ow_red">'+(night?'#FF5052':'#DA1821')+'</color></resources>');
for(const [name,bg,r] of [['card','surface',25],['pill','surface',96],['red','red',30],['disc','surface',200]]){
 write('res/drawable/ow_'+name+'.xml','<shape '+ns+'><solid android:color="@color/ow_'+bg+'"/><corners android:radius="'+r+'dp"/></shape>');
}
const vector=(key,path,size=24,dp=30)=>write('res/drawable/ow_'+key+'.xml','<vector '+ns+' android:width="'+dp+'dp" android:height="'+dp+'dp" android:viewportWidth="'+size+'" android:viewportHeight="'+size+'">'+path+'</vector>');
for(const [k,d] of Object.entries(icons))vector(k,'<path android:strokeColor="@color/ow_ink" android:strokeWidth="1.75" android:strokeLineJoin="round" android:strokeLineCap="round" android:pathData="'+d+'"/>');
const path=(d,color='ink')=>'<path android:fillColor="@color/ow_'+color+'" android:pathData="'+d+'"/>';
for(const [key,pixels] of Object.entries({music:['000111110','000100010','000100010','000100010','011101110','111011100','010001000'],bolt:['0000100','0001100','0011000','0111110','0001100','0011000','0010000']})){
 const dots=pixels.map((line,y)=>[...line].map((v,x)=>v==='1'?'M'+(x*3+1.5)+','+(y*3+1)+'a1.1,1.1 0,1 0,0.01 0':'').join('')).join('');
 vector(key,path(dots),pixels[0].length*3);
}
const dial=Array.from({length:60},(_,i)=>'<group android:pivotX="60" android:pivotY="60" android:rotation="'+6*i+'">'+path(i%5?'M59.5,6h1v3h-1z':'M59,5h2v8h-2z',i===0?'red':'ink')+'</group>').join('');
vector('dial',dial,120,160);vector('hours',path('M58,32h4v34h-4Z'),120,160);vector('minutes',path('M59,16h2v51h-2Z','red')+path('M60,57a3,3 0,1 0,0.01 0','red'),120,160);
const full='android:layout_width="match_parent" android:layout_height="match_parent"',auto='android:layout_width="wrap_content" android:layout_height="wrap_content"';
const image=(icon,label,size,extra='')=>'<ImageView '+(size?'android:layout_width="'+size+'dp" android:layout_height="'+size+'dp"':full)+' android:src="@drawable/ow_'+icon+'" android:contentDescription="'+label+'" '+extra+'/>';
const txt=(id,label,size=13,ink='ink',tag='TextView',extra='')=>'<'+tag+' android:id="@+id/ow_'+id+'" '+auto+' android:text="'+label+'" android:textSize="'+size+'sp" android:textColor="@color/ow_'+ink+'" android:gravity="center" android:maxLines="'+(id.startsWith("week")?2:1)+'" android:ellipsize="end" android:fontFamily="sans-serif-medium" '+extra+'/>';
let manifest='',classes='',routes=[];
for(const [name,label,icon,w,h,route] of rows){
 const id='ow_'+name.toLowerCase(),cls='Orbit'+name+'Widget';
 if(route||name==='Analog')routes.push('"'+name+'" to "'+(route||'clock')+'"');
 classes+='class '+cls+' : OrbitWidgets("'+name+'", R.layout.'+id+')\n';
 manifest+='        <receiver android:name=".'+cls+'" android:exported="false" android:label="'+label+'">\n            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE"/></intent-filter>\n            <meta-data android:name="android.appwidget.provider" android:resource="@xml/'+id+'"/>\n        </receiver>\n';
 const live=['Network','Temperature','Outlook','Alarm','Timer','Watch','Weather','Range','Battery','Storage','Week'].includes(name);
 write('res/xml/'+id+'.xml','<appwidget-provider '+ns+' android:minWidth="'+(w*70-30)+'dp" android:minHeight="'+(h*70-30)+'dp" android:targetCellWidth="'+w+'" android:targetCellHeight="'+h+'" android:resizeMode="horizontal|vertical" android:updatePeriodMillis="'+(live?1800000:0)+'" android:initialLayout="@layout/'+id+'" android:previewLayout="@layout/'+id+'" android:widgetCategory="home_screen"/>');
 const red=['Timer','Record','Mic'].includes(name);
 const square=w===h;
 const clock=(key,format,size,extra='')=>txt(key,'',size,'ink','TextClock','android:format12Hour="'+format+'" android:format24Hour="'+(format==='h:mm'?'HH:mm':format)+'" '+extra);
 let content='',horizontal=!square,shape=red?'red':square?(name==='Photo'||name==='Digital'||name==='Music'?'card':'disc'):'pill';
 const stack=s=>'<LinearLayout '+auto+' android:orientation="vertical" android:gravity="center">'+s+'</LinearLayout>';
 if(name==='Analog')content='<AnalogClock '+full+' android:dial="@drawable/ow_dial" android:hand_hour="@drawable/ow_hours" android:hand_minute="@drawable/ow_minutes"/>';
 else if(name==='Digital')content=clock('day','EEE, d MMM',12)+clock('time','h:mm',32)+txt('dot','●  ·  ·  ·  ·',13,'red');
 else if(name==='World')content=txt('caption','UTC  ',12,'red')+clock('time','HH:mm',19,'android:timeZone="UTC"');
 else if(name==='Date')content=clock('day','EEEE',12)+clock('date','dd',41)+clock('month','MMM',14);
 else if(name==='Week')content=Array.from({length:7},(_,i)=>txt('week'+i,'SMTWTFS'[i],12,'ink','TextView','android:layout_weight="1"')).join('');
 else if(name==='Outlook'){horizontal=false;shape='card';content=txt('main','Forecast · tap to refresh',15)+
  '<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:paddingTop="8dp">'+Array.from({length:5},(_,i)=>txt('forecast'+i,'·',12,'ink','TextView','android:layout_weight="1"').replace('maxLines="1"','maxLines="4"').replace('layout_width="wrap_content"','layout_width="0dp"')).join('')+'</LinearLayout>'}
 else if(name==='Playback')content=['previous','play','skip'].map((i,j)=>image(i,['Previous','Play or pause','Next'][j],44,'android:padding="11dp" android:layout_weight="1" android:id="@+id/ow_media'+j+'"')).join('');
 else if(name==='Tools')content=['calc','note','chat','clock'].map((i,j)=>image(i,['Calculator','Notes','Messages','Clock'][j],36,'android:padding="6dp" android:layout_weight="1" android:id="@+id/ow_tool'+j+'"')).join('');
 else if(name==='Photo')content=image('image','Choose a photo',0,'android:id="@+id/ow_photo" android:scaleType="centerInside"');
 else if(name==='Weather'){horizontal=false;shape='card';content=image(icon,label,32)+txt('main','Weather',24)+txt('detail','Tap to load',12,'sub')+txt('range','',12,'sub')}
 else if(name==='Timer'||name==='Watch')content=stack(txt('caption',label,10)+txt('time','00:00',17,'ink','Chronometer','')+txt('main','',16)).replaceAll('@color/ow_ink',red?'#FFFFFF':'@color/ow_ink');
 else if(live)content=image(icon,label,20,'android:layout_marginEnd="7dp"')+stack(txt('main',label,14)+txt('detail','',10,'sub'));
 else content=image(icon,label,square&&w>1?42:22,(!square?'android:layout_marginEnd="7dp" ':'')+(red?'android:tint="#FFFFFF"':''))+(w>1?txt('main',label,12):'');
 write('res/layout/'+id+'.xml','<LinearLayout '+ns+' '+full+' android:id="@+id/ow_root" android:background="@drawable/ow_'+shape+'" android:contentDescription="'+label+'" android:orientation="'+(horizontal?'horizontal':'vertical')+'" android:padding="'+(name==='Photo'?0:6)+'dp" android:gravity="center">\n    '+content.replaceAll('/>','/>\n    ').trim()+'\n</LinearLayout>');
}
write('kotlin/com/orbit/messenger/OrbitWidgetTypes.kt','package com.orbit.messenger\n\n// Generated by scripts/generate-widgets.cjs\ninternal val widgetRoutes = mapOf('+routes.join(', ')+')\n'+classes);
const p=root+'AndroidManifest.xml',s=fs.readFileSync(p,'utf8').replace(/        <!-- widget start -->[\s\S]*?<!-- widget end -->\r?\n/,'');
fs.writeFileSync(p,s.replace('    </application>', '        <!-- widget start -->\n'+manifest+'        <!-- widget end -->\n    </application>'));
