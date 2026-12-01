// Preview-only deterministic synthetic data. Never loaded by the application.
(function(){
 const q=id=>document.getElementById(id);q('frequency').value='438.237500';q('hold').checked=false;
 let seed=9019999;function random(){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;}
 const traces=[['D-SETUP','Group call · clear voice',91,10000001],['D-TX-GRANTED','Voice channel granted',91,10000001],['MAC-RESOURCE','SSI · usage marker 4 · TS1 allocation',91,0],['D-SDS-DATA','SDS text: Laboratory test',10000002,10000001],['D-STATUS','Status 32768 · synthetic test',10000003,10000002],['D-TX-CEASED','End of transmission',91,10000001],['D-TX-GRANTED','Next talker',91,10000004],['D-RELEASE','Normal call release',91,10000004],['D-LOCATION-UPDATE','Location area 1 · synthetic cell',10000002,0]];
 let constellation=[];for(let i=0;i<256;i++){const a=(i%8)*Math.PI/4,r=1+(random()-.5)*.065;constellation.push([Math.cos(a)*r+(random()-.5)*.065,Math.sin(a)*r+(random()-.5)*.065]);}
 let state={running:true,state:'PREVIEW · SYNTHETIC DATA',locked:true,sampleRate:250000,centerHz:438237500,channelHz:438237500,fftSize:2048,spectrumValid:true,packets:345120,syncLosses:0,berRecentPct:0,berWindowBits:1440,berWindowErrors:0,crcChannels:[{recentOK:17,recentFail:0,ok:4100,fail:2},{recentOK:1,recentFail:0,ok:118,fail:0}],samples:88125000,merDb:27.8,evmPct:4.08,berPct:.006,peakDbfs:-7.3,channelPowerDbfs:-37.2,mcc:901,mnc:9999,cc:1,la:1,carrierOffsetHz:18.4,symbolPpm:.82,crcOK:4218,crcFail:2,encrypted:false,slotUsage:[4,2,0,0],slots:[4,1,2,3],audioSamples:216000,audioDropped:0,voiceCRCOK:450,voiceCRCFail:0,audioEnabled:true,audioMuted:false,audioSelectedSlot:1,audioRecent:true,audioOutputAvailable:true,audioFocus:true,audioMediaVolume:7,audioMediaMax:15,audioRoute:"Speaker",calls:[{slot:1,address:91,group:91,source:10000001,callId:101,commType:1,privacy:1,e2e:0}],knownCalls:[{address:91,group:91,source:10000001,callId:101,commType:1,e2e:0,active:true}],constellation,traceCount:36,trace:[]};
 for(let i=0;i<36;i++){let t=traces[i%traces.length];state.trace.push({id:i+1,seconds:Math.round((i*.86+318.1)*1000)/1000,sample:Math.round((i*.86+318.1)*250000),tn:1,pdu:t[0],text:t[1],address:t[2],party:t[3],encrypted:0,call:101});}
 for(let frame=0;frame<150;frame++){
  state.spectrum=[];state.samples+=state.sampleRate/10;
  for(let i=0;i<2048;i++){let f=(i-1024)*250000/2048,carrier=Math.abs(f),level=-112+random()*8;
   if(carrier<12800){let edge=Math.max(0,carrier-6500)/6300;level=Math.max(level,-65-24*edge*edge+(random()-.5)*2);}
   let neighbor=Math.abs(f-25000);if(neighbor<12000)level=Math.max(level,-85-22*Math.pow(neighbor/12000,5)+(random()-.5)*3);
   state.spectrum.push(level);
  }
  window.__previewState=state;window.nexusReceive(state);
 }
 const tab=window.__previewTab||'spectrum';if(tab==='about'){q('aboutButton').click();}else if(tab==='settings'){document.querySelector('[data-tab="spectrum"]').click();q('settingsButton').click();q('settings').querySelector('p').textContent='PREVIEW · SYNTHETIC DATA · '+window.__previewPlatform+'. RF settings apply the next time RX starts.';}else {Array.prototype.slice.call(document.querySelectorAll('.tab,.tabs button')).forEach(e=>e.classList.remove('active'));q(tab).classList.add('active');document.querySelector('[data-tab="'+tab+'"]').classList.add('active');if(tab==='tracer')renderTrace();}
 q('calibration').textContent='SYNTHETIC DATA · '+window.__previewPlatform+' · preview';q('mode').textContent=window.__previewPlatform==='iOS'?'Local USB Ethernet':'Local USB';
 if(tab==='tetra'){window.nexusReceive(state);}
 window.scrollTo(0,0);
 document.documentElement.scrollTop=0;document.body.scrollTop=0;document.documentElement.style.opacity='0.99999';
 return {overflow:Array.prototype.slice.call(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(e=>e.id||e.className||e.tagName),headerY:document.querySelector('header').getBoundingClientRect().y,tuningY:document.querySelector('.tuning').getBoundingClientRect().y,scrollY:window.scrollY,width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,tab,synthetic:true};
})();
