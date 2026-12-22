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
