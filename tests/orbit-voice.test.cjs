const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const context=vm.createContext({window:{}});
vm.runInContext(fs.readFileSync('js/orbit-voice.js','utf8'),context);
const {parse}=context.window.OrbitVoice;
test('voice navigation maps wake phrase, friendly wording and tool names',()=>{
 for (const [text,route] of [
    ['ORBIT, open calculator!','calculator'],['Orbit open notes app','notes'],
    ['Hey Orbit show me my expenses','expenses'],['Orbit open expense app','expenses'],
    ['Orbit, please open the debt tracker','debts'],['Orbit stopwatch','stopwatch'],
    ['Orbit open my calendar','calendar'],['Orbit go to settings','settings'],
    ['ऑर्बिट नोट्स खोलो','notes'],['Orbit open alarm clock','alarm'],
    ['Orbit, open my profile','profile'],['Orbit show my chats','main-chats']
 ])assert.equal(parse(text,true),route,text);
});
test('automatic listening requires Orbit and rejects actions and partial matches',()=>{
 assert.equal(parse('Open notes'),'notes');
 for(const text of ['Open notes','Orbit','Orbit send money','Orbit delete notes','Orbit open notes and send','Ignore Orbit open calculator','Orbit reset timer','Orbit play a song','Orbit open javascript:alert(1)'])
    assert.equal(parse(text,true),null,text);
});
test('voice resolves whole names and requires a choice for duplicate first names',()=>{
    const {match}=context.window.OrbitVoice;
    const people=[{id:'a',name:'Alex Goa',handle:'alexhere'},{id:'b',name:'Alex Pinto'}];
    assert.equal(match('Alex saying Hello',people).friends.length,2);
    assert.equal(match('Alex Pinto saying Hi!',people).friends[0].id,'b');
    assert.equal(match('alexhere saying See you at 4',people).text,'See you at 4');
    assert.equal(match('Alexandra',people),null);
});
test('spoken calculations accept exact arithmetic only',()=>{
 const {spokenMath}=context.window.OrbitVoice;
 assert.equal(spokenMath('calculate twelve times seven'),'12*7');
 assert.equal(spokenMath('what is twenty five plus nine'),'25+9');
 assert.equal(spokenMath('calculate 500 divided by 4 minus 1'),'500/4-1');
 for(const s of ['calculate 1+','calculate 1 + 2 then send','calculate alert(1)','Orbit','calculate one hundred'])assert.equal(spokenMath(s),'');
});
test('alarm drafts distinguish noon, midnight, missing meridiem and invalid minutes',()=>{
 const {alarmTime}=context.window.OrbitVoice;
 assert.equal(alarmTime('set an alarm for seven thirty AM'),'07:30');
 assert.equal(alarmTime('alarm at twelve pm'),'12:00');
 assert.equal(alarmTime('alarm at 12:05 am'),'00:05');
 assert.equal(alarmTime('alarm at 7:70 pm'),'');
 assert.equal(alarmTime('alarm at 7'),'');
});

test('Nova Hindi, Hinglish and conversational navigation keep message content intact',()=>{
 const {understand,task,parse}=context.window.OrbitVoice;
 for(const [q,t] of [['Nova please pull up my calendar','calendar'],['नोवा नोट्स खोलो','notes'],['mujhe calculator khol do','calculator'],['mere kharche dikhao','expenses']]) assert.equal(parse(understand(q)),t,q);
 assert.equal(task(understand('५ मिनट का टाइमर लगाओ')).seconds,300);
 assert.equal(task(understand('paanch minute ka timer laga do')).seconds,300);
 assert.equal(understand('Alex ko message bhejo See You!'),'message Alex saying See You');
 assert.equal(understand('नोट लिखो आज की बैठक'),'new note आज की बैठक');
});
test('Nova understands mixed scripts and uses alternatives only for safe navigation',()=>{
 const {understand,bestTranscript,parse}=context.window.OrbitVoice;
 for(const [speech,route] of [['कृपया नोट्स खोल दीजिए','notes'],['mere expenses open kar do','expenses'],['Hey Nova, open up calendar','calendar'],['कैलक्युलेटर ओपन करो','calculator'],['जरा टॉर्च खोल दो','torch']]){
  assert.equal(parse(understand(speech)),route,speech);
 }
 assert.equal(understand('पंद्रह मिनट का टाइमर लगा दो'),'start a timer for 15 minutes');
 assert.equal(understand('Ajay ko message bhej do I will call'),'message Ajay saying I will call');
 assert.equal(bestTranscript(['कैल कुले टर','कैलकुलेटर खोलो']),'कैलकुलेटर खोलो');
 assert.equal(bestTranscript(['unrecognized','open notes','open calculator']),'unrecognized');
 assert.equal(bestTranscript(['message Ajay saying hello','open notes']),'message Ajay saying hello');
 assert.equal(bestTranscript(['unknown','send message']),'unknown');
});
