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
// Converted from lucide-static 0.468.0. The license ships in assets/licenses/lucide.txt.
const icons=require('./widget-icons.json');
const ns='xmlns:android="http://schemas.android.com/apk/res/android"';
const palette={
 surface:['#FFFFFF','#232631'],base:['#F1F4F8','#12141B'],line:['#E1E6EF','#393D49'],
 ink:['#182136','#F4F6FF'],sub:['#52607A','#C3C9DB'],red:['#D62947','#FF6076'],
 accent:['#4858CC','#A7B4FF'],pad:['#E5EAFF','#353D5C']
};
for(const night of [false,true])write('res/values'+(night?'-night':'')+'/widgets.xml','<resources>\n'+Object.entries(palette).map(([name,p])=>'    <color name="ow_'+name+'">'+p[+night]+'</color>').join('\n')+'\n</resources>');
for(const [name,r] of [['panel',25],['pill',96],['red',30],['disc',200],['well',12],['beam',21]]){
 const [a,b,line]=name==='red'?['#F2485C','#BC1232','#FC6476']:name==='beam'?['#363947','#080911','#525464']:name==='well'?['@color/ow_pad','@color/ow_pad','@color/ow_pad']:['@color/ow_surface','@color/ow_base','@color/ow_line'];
 write('res/drawable/ow_'+name+'.xml','<shape '+ns+'>\n    <gradient android:angle="315" android:startColor="'+a+'" android:endColor="'+b+'"/>\n    <stroke android:width="1dp" android:color="'+line+'"/>\n    <corners android:radius="'+r+'dp"/>\n</shape>');
}
const vector=(key,path,size=24,dp=30)=>write('res/drawable/ow_'+key+'.xml','<vector '+ns+' android:width="'+dp+'dp" android:height="'+dp+'dp" android:viewportWidth="'+size+'" android:viewportHeight="'+size+'">\n'+path+'\n</vector>');
const path=(d,color='ink')=>'<path android:fillColor="@color/ow_'+color+'" android:pathData="'+d+'"/>';
for(const [key,paths] of Object.entries(icons)){
 const strokes=paths.map((d,i)=>{
    const ink=key==='torch'?'#FFFFFF':i===paths.length-1&&i>0?'@color/ow_accent':'@color/ow_ink';
    const tint=i===0&&/z$/i.test(d)?' android:fillColor="'+ink+'" android:fillAlpha="0.09"':'';
    return '    <path android:strokeColor="'+ink+'" android:strokeWidth="1.85" android:strokeLineJoin="round" android:strokeLineCap="round"'+tint+' android:pathData="'+d+'"/>';
 });
 vector(key,strokes.join('\n'));
}
const styles={Temperature:'temp',Hotspot:'hotspot',Bedtime:'bed',Mic:'privacy',DataSaver:'data',Glyph:'flash',Bright:'bright',Headset:'earbuds',Record:'wave',Quiet:'quiet',Network:'connect',Saver:'low',Pair:'pair',Capture:'record'};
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
 write('res/xml/'+id+'.xml','<appwidget-provider '+ns+' android:minWidth="'+(w*70-22)+'dp" android:minHeight="'+(h*70-22)+'dp" android:targetCellWidth="'+w+'" android:targetCellHeight="'+h+'" android:resizeMode="horizontal|vertical" android:updatePeriodMillis="'+(live?1800000:0)+'" android:initialLayout="@layout/'+id+'" android:previewLayout="@layout/'+id+'" android:widgetCategory="home_screen"/>');
 const red=['Timer','Record','Mic'].includes(name);
 const square=w===h;
 const glyph=styles[name]||icon;
 const clock=(key,format,size,extra='')=>txt(key,'',size,'ink','TextClock','android:format12Hour="'+format+'" android:format24Hour="'+(format==='h:mm'?'HH:mm':format)+'" '+extra);
 let content='',horizontal=!square,shape=name==='Torch'?'beam':red?'red':square?(name==='Photo'||name==='Digital'||name==='Music'?'panel':'disc'):'pill';
 const stack=s=>'<LinearLayout '+auto+' android:orientation="vertical" android:gravity="center">'+s+'</LinearLayout>';
 if(name==='Analog')content='<AnalogClock '+full+' android:dial="@drawable/ow_dial" android:hand_hour="@drawable/ow_hours" android:hand_minute="@drawable/ow_minutes"/>';
 else if(name==='Digital')content=clock('day','EEE, d MMM',12)+clock('time','h:mm',32)+txt('dot','●  ·  ·  ·  ·',13,'red');
 else if(name==='World')content=txt('caption','UTC  ',12,'red')+clock('time','HH:mm',19,'android:timeZone="UTC"');
 else if(name==='Date')content=clock('day','EEEE',12)+clock('date','dd',41)+clock('month','MMM',14);
 else if(name==='Week')content=Array.from({length:7},(_,i)=>txt('week'+i,'SMTWTFS'[i],12,'ink','TextView','android:layout_weight="1"')).join('');
 else if(name==='Outlook'){horizontal=false;shape='panel';content=txt('main','Forecast · tap to refresh',15)+
  '<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:paddingTop="8dp">'+Array.from({length:5},(_,i)=>txt('forecast'+i,'·',12,'ink','TextView','android:layout_weight="1"').replace('maxLines="1"','maxLines="4"').replace('layout_width="wrap_content"','layout_width="0dp"')).join('')+'</LinearLayout>'}
 else if(name==='Playback')content=['previous','play','skip'].map((i,j)=>image(i,['Previous','Play or pause','Next'][j],44,'android:padding="11dp" android:layout_weight="1" android:id="@+id/ow_media'+j+'"')).join('');
 else if(name==='Tools')content=['calc','note','chat','clock'].map((i,j)=>image(i,['Calculator','Notes','Messages','Clock'][j],36,'android:padding="6dp" android:layout_weight="1" android:id="@+id/ow_tool'+j+'"')).join('');
 else if(name==='Photo')content=image('image','Choose a photo',0,'android:id="@+id/ow_photo" android:scaleType="centerInside"');
 else if(name==='Weather'){horizontal=false;shape='panel';content=image(icon,label,32)+txt('main','Weather',24)+txt('detail','Tap to load',12,'sub')+txt('range','',12,'sub')}
 else if(name==='Timer'||name==='Watch')content=stack(txt('caption',label,10)+txt('time','00:00',17,'ink','Chronometer','')+txt('main','',16)).replaceAll('@color/ow_ink',red?'#FFFFFF':'@color/ow_ink');
 else if(live)content=image(glyph,label,32,'android:padding="5dp" android:background="@drawable/ow_well" android:layout_marginEnd="8dp"')+stack(txt('main',label,14)+txt('detail','',10,'sub'));
 else content=image(glyph,label,square?(w>1?44:28):32,(!square?'android:layout_marginEnd="7dp" android:padding="5dp" ':'')+(!square&&!red?'android:background="@drawable/ow_well" ':'')+(red?'android:tint="#FFFFFF"':''))+(w>1?txt('main',label,12).replace('@color/ow_ink',red?'#FFFFFF':'@color/ow_ink'):'');
 write('res/layout/'+id+'.xml','<LinearLayout '+ns+' '+full+' android:id="@+id/ow_root" android:background="@drawable/ow_'+shape+'" android:contentDescription="'+label+'" android:orientation="'+(horizontal?'horizontal':'vertical')+'" android:padding="'+(name==='Photo'?0:square?6:4)+'dp" android:gravity="center">\n    '+content.replaceAll('/>','/>\n    ').trim()+'\n</LinearLayout>');
}
write('kotlin/com/orbit/messenger/OrbitWidgetTypes.kt','package com.orbit.messenger\n\n// Generated by scripts/generate-widgets.cjs\ninternal val widgetRoutes = mapOf('+routes.join(', ')+')\n'+classes);
const p=root+'AndroidManifest.xml',s=fs.readFileSync(p,'utf8').replace(/        <!-- widget start -->[\s\S]*?<!-- widget end -->\r?\n/,'');
fs.writeFileSync(p,s.replace('    </application>', '        <!-- widget start -->\n'+manifest+'        <!-- widget end -->\n    </application>'));
