const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const {parseHTML}=require('linkedom');
const root=path.resolve(__dirname,'..'),{window}=parseHTML(fs.readFileSync(path.join(root,'ui/index.html'),'utf8'));
const document=window.document,commands=[];
for(const canvas of document.querySelectorAll('canvas')){Object.defineProperty(canvas,'clientWidth',{value:0});Object.defineProperty(canvas,'clientHeight',{value:0});}
for(const select of document.querySelectorAll('select')){const option=select.querySelector('[selected]')||select.querySelector('option');Object.defineProperty(select,'value',{value:option.getAttribute('value')||option.textContent,writable:true});}
for(const input of document.querySelectorAll('input[type="checkbox"]'))input.checked=input.hasAttribute('checked');
const storage=new Map();
const bridge={settings:()=> '{}',audio:c=>commands.push(['audio',JSON.parse(c)]),saveSettings:c=>commands.push(['save',JSON.parse(c)]),start:c=>commands.push(['start',JSON.parse(c)]),stop:()=>commands.push(['stop']),exportTrace:c=>commands.push(['export',JSON.parse(c)]),snapshot:()=> '{}'};
window.Nexus=bridge;window.devicePixelRatio=1;
let testNow=Date.now();class TestDate extends Date{static now(){return testNow;}}
const context=vm.createContext({window,document,Nexus:bridge,innerWidth:390,innerHeight:844,console,Number,Date:TestDate,Math,JSON,Object,Array,String,isFinite,setInterval:()=>0,setTimeout:()=>0,clearTimeout:()=>{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});
vm.runInContext(fs.readFileSync(path.join(root,'ui/i18n.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(root,'ui/app.js'),'utf8'),context);
const $=id=>document.getElementById(id);
window.nexusReceive({running:false,state:'USB absent'});assert.equal($('start').disabled,false);assert.equal($('mer').textContent,'—');assert.equal($('state').textContent,'USB absent');
$('settingsButton').onclick();assert.equal($('settings').hidden,false);$('closeSettings').onclick();assert.equal($('settings').hidden,true);assert.equal(commands.at(-1)[0],'save');
$('start').onclick();assert.equal(commands.at(-1)[0],'start');assert.equal(commands.at(-1)[1].slot,0);assert.equal(commands.at(-1)[1].audio,true);assert.equal(commands.at(-1)[1].averaging,4);
const event={id:1,sample:250000,seconds:1,tn:1,pdu:'D-SETUP',address:91,party:10000001,text:'<img src=x onerror=alert(1)>',encrypted:0,call:12};
const live={state:'QA synthetic snapshot',running:true,locked:true,sampleRate:250000,centerHz:435050000,channelHz:435000000,fftSize:2048,spectrumValid:false,samples:250000,merDb:25.4,evmPct:5.1,berPct:0.1,mcc:901,mnc:9999,cc:1,la:1,crcOK:12,crcFail:0,audioEnabled:true,audioSelectedSlot:2,audioRecent:true,audioSamples:480,calls:[{slot:2,address:91,group:91,source:10000001,callId:12,commType:1,privacy:1,e2e:0}],knownCalls:[{address:91,group:91,source:10000001,callId:12,commType:1,active:true}],slots:[4,1,2,3],trace:[event],traceCount:1,channelPowerDbfs:-42,peakDbfs:-12,ppm:0};
window.nexusReceive(live);const beforeAveraging=commands.length;$('averaging').value='8';$('averaging').onchange();assert.equal(commands.length,beforeAveraging,'display averaging must not restart RF');assert.equal($('averaging').disabled,false);assert.equal($('start').disabled,true);assert.equal($('frequency').disabled,true);assert.equal($('mer').textContent,'25.4');assert.equal($('network').textContent,'901 / 9999');assert.equal($('slots').children[0].querySelector('strong').textContent,'UNKNOWN');
assert.equal($('decodedTG').textContent,'91');assert.equal($('decodedID').textContent,'10000001');assert.equal($('decodedDest').textContent,'91');
const rfStarts=commands.filter(c=>c[0]==='start').length;
$('audioMute').onclick();assert.equal(commands.at(-1)[0],'audio');assert.equal(commands.at(-1)[1].muted,true);assert.equal($('audioMute').textContent,'Unmute audio');
$('audioMute').onclick();assert.equal(commands.at(-1)[1].muted,false);
$('talkgroup').value='91';$('talkgroup').onchange();assert.equal(commands.at(-1)[1].talkgroup,91);
$('listenId').value='10000001';$('listenId').onchange();assert.equal(commands.at(-1)[1].listenId,10000001);
assert.equal(commands.filter(c=>c[0]==='start').length,rfStarts,'mute/filter changes restarted RF');
document.querySelector('[data-tab="tracer"]').onclick();assert.equal($('traceRows').children.length,1);assert.equal($('traceRows').querySelector('img'),null);assert.match($('traceRows').textContent,/<img/);
window.nexusReceive(live);$('traceFilter').value='D-SETUP';$('traceFilter').oninput();assert.equal($('traceRows').children.length,1);
$('traceExport').onclick();assert.equal(commands.at(-1)[0],'export');assert.equal(commands.at(-1)[1].events.length,1);
$('traceFilter').value='not present';$('traceFilter').oninput();assert.equal($('traceRows').children.length,0);
$('stop').onclick();assert.equal(commands.at(-1)[0],'stop');window.nexusReceive({running:false,state:'N2IQ fault',fault:true});assert.equal($('sync').textContent,'NOT SYNCHRONIZED');assert.equal($('mer').textContent,'—');assert.equal($('frequency').disabled,false);
console.log('PASS UI: settings, native commands, live/stopped validity, TETRA fields, Tracer dedup/filter/export, safe text rendering. Rendering and device WebViews are not simulated by this test.');

assert.equal(document.documentElement.lang,'en');assert.equal($('start').textContent,'Start RX');
$('language').value='ro';$('language').onchange();assert.equal(document.documentElement.lang,'ro');assert.equal($('start').textContent,'Pornește RX');
$('language').value='en';$('language').onchange();assert.equal(document.documentElement.lang,'en');assert.equal($('start').textContent,'Start RX');assert.equal(commands.at(-1)[1].language,'en');
console.log('PASS locale: English default, Romanian option, live switching and persisted preference.');

$('aboutButton').onclick();assert.equal($('about').hidden,false);assert.match($('about').textContent,/Chris YO3TCO/);assert.equal($('about').querySelector('a').textContent,'Dennis DB2OE');assert.equal($('about').querySelector('a').getAttribute('href'),'https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer');$('closeAbout').onclick();assert.equal($('about').hidden,true);console.log('PASS About: author, credits and exact upstream hyperlink.');

window.nexusReceive({...live,slotUsage:[2,0,4,1],voiceCandidates:[0,0,20,0],voiceEligible:[0,0,18,0]});
assert.equal($('slots').children[0].querySelector('strong').textContent,'BUSY');assert.equal($('slots').children[0].querySelector('small').textContent,'MCCH');assert.equal($('slots').children[0].className,'control');
assert.equal($('slots').children[1].querySelector('strong').textContent,'FREE');assert.equal($('slots').children[1].className,'free');
assert.equal($('slots').children[2].querySelector('strong').textContent,'BUSY');assert.equal($('slots').children[2].querySelector('small').textContent,'TCH 4');assert.equal($('slots').children[2].className,'busy');
assert.equal($('slots').children[3].querySelector('small').textContent,'CCH');assert.match($('audioStatus').textContent,/TCH 20 \/ 18/);
window.nexusReceive({...live,slotUsage:[null,3,NaN,64]});for(const cell of $('slots').children)assert.equal(cell.querySelector('strong').textContent,'UNKNOWN');
window.nexusReceive({...live,locked:false,slotUsage:[0,0,4,2]});for(const cell of $('slots').children)assert.equal(cell.querySelector('strong').textContent,'UNKNOWN');
window.nexusReceive({running:false,slotUsage:[0,0,4,2]});for(const cell of $('slots').children)assert.equal(cell.querySelector('strong').textContent,'UNKNOWN');
assert.equal($('slots').closest('.cell'),null);assert.equal($('slots').closest('.tab'),null);
console.log('PASS AACH occupancy labels and explicit traffic/eligible counters.');

window.nexusReceive({...live,samples:500000,slotUsage:[2,0,4,1]});testNow+=501;window.nexusReceive({...live,samples:500000,slotUsage:[2,0,4,1]});for(const cell of $('slots').children){assert.equal(cell.querySelector('strong').textContent,'UNKNOWN');assert.equal(cell.querySelector('small').textContent,'STALE');}
window.nexusReceive({...live,samples:500256,slotUsage:[2,0,4,1]});assert.equal($('slots').children[1].querySelector('strong').textContent,'FREE');
console.log('PASS repeated frozen IQ snapshots expire TS state; fresh IQ restores occupancy.');

window.nexusReceive({...live,berRecentPct:0,berWindowErrors:0,berWindowBits:20000,berPct:.0123});
assert.equal($('ber').textContent,'0.000');assert.match($('berDetail').textContent,/0\/20000 errors · 1 s · session 0.0123%/);
window.nexusReceive({...live,berRecentPct:null,berWindowErrors:null,berWindowBits:null});assert.equal($('ber').textContent,'—');assert.match($('berDetail').textContent,/Waiting/);
const priorStarts=commands.filter(c=>c[0]==='start').length;
$('spectrumExpand').onclick();assert.equal(document.body.classList.contains('plotExpanded'),true);assert.equal($('spectrumExpand').getAttribute('aria-pressed'),'true');
$('spectrumExpand').onclick();assert.equal(document.body.classList.contains('plotExpanded'),false);
$('autoReference').onchange();assert.equal(commands.filter(c=>c[0]==='start').length,priorStarts);
console.log('PASS recent/session BER distinction and expand/reference actions without RF restart.');

window.nexusReceive(live);const beforeRbwStarts=commands.filter(c=>c[0]==='start').length;$('rbw').value='1000';$('rbw').onchange();assert.equal(commands.filter(c=>c[0]==='start').length,beforeRbwStarts);assert.equal(commands.at(-1)[1].rbw,1000);console.log('PASS RBW control persists measurement bandwidth without RF restart.');

window.nexusSettings({rate:500000});assert.equal(Number($('rate').value),250000);
window.nexusSettings({rate:1000000});assert.equal(Number($('rate').value),250000);
assert.equal($('rate').querySelectorAll('option').length,1);assert.equal($('rate1m'),null);
console.log('PASS removed wide-rate choices and migrated stored 500k/1M settings to250k.');

window.nexusReceive({...live,crcChannels:[{ok:99,fail:1,recentOK:8,recentFail:1}],syncLosses:2});
assert.equal($('crcChannels').children[0].children[1].textContent,'1 / 9');
assert.equal($('crcChannels').children[0].children[2].textContent,'1 / 100');
assert.equal($('crcChannels').children[1].children[1].textContent,'—');
assert.equal($('syncLosses').textContent,'2');
