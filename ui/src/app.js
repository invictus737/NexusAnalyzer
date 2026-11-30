if(!Number.isFinite)Number.isFinite=function(v){return typeof v==="number"&&isFinite(v);};
"use strict";
const tr=s=>window.NexusI18n.translate(s);
const $=id=>document.getElementById(id), ids=['frequency','rate','gain','fft','fps','ppm','top','bottom','dc','invert','audio','slot','reference','referenceDbm','language'];
let traceDirty=false;
let trace=[],traceId=0,traceMissed=0,tracePaused=false,traceSession=0;
let last={},profile={},maxHold=[],previousSamples=-1,active=false,lastReceived=0;
const isIOS=!!(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.nexus);
function send(action,config){if(isIOS)window.webkit.messageHandlers.nexus.postMessage({action,config:config||{}});else if(window.Nexus){if(action==='start')Nexus.start(JSON.stringify(config));if(action==='stop')Nexus.stop();if(action==='export')Nexus.exportTrace(JSON.stringify(config));if(action==='save')Nexus.saveSettings(JSON.stringify(config));}}
function settings(){let c={};for(const id of ids)c[id]=id==='language'?$(id).value:$(id).type==='checkbox'?$(id).checked:$(id).type==='number'||$(id).tagName==='SELECT'?Number($(id).value):$(id).value;c.profile=profile;return c;}
function restore(c){window.NexusI18n.apply(c.language==='ro'?'ro':'en');for(const id of ids)if(c[id]!==undefined){if($(id).type==='checkbox')$(id).checked=!!c[id];else $(id).value=c[id];}$('language').value=window.NexusI18n.language;profile=c.profile||{};showProfile();}
window.nexusSettings=c=>restore(c);
function toast(s){$('toast').textContent=tr(s);$('toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').style.display='none',5000);}
function showProfile(){let p=profile.power,f=profile.frequency;$('calInfo').textContent=[f?'LO: '+f.ppm.toFixed(3)+' ppm · '+f.reference+' · '+f.date:tr('LO: no measured reference'),p?tr('Level: ')+p.offset.toFixed(2)+' dB · '+p.reference+' · '+p.date:tr('Level: no measured reference')].join(' | ');}
function powerProfile(){let p=profile.power;return p&&p.frequency===Number($('frequency').value)&&p.gain===Number($('gain').value)&&p.rate===Number($('rate').value)&&p.ppm===Number($('ppm').value)&&p.dc===$('dc').checked&&p.invert===$('invert').checked?p:null;}
function val(x,n=1){return typeof x==='number'&&Number.isFinite(x)?x.toFixed(n):'—';}
function metric(id,x,n=1){$(id).textContent=val(x,n);}
window.nexusReceive=function(s){
 lastReceived=Date.now();last=s;active=!!s.running;
 $('state').textContent=tr(s.state||s.error||'Stopped');$('led').className=active&&!s.fault?'on':'';
 $('start').disabled=active;$('stop').disabled=!active;
 for(const id of ['frequency','rate','gain','fft','fps','ppm','dc','invert','audio','slot'])$(id).disabled=active;
 $('integrity').textContent=s.fault?tr('Invalid stream'):active?tr('Transport CRC verified'):tr('Stream stopped');
 $('sync').className=active&&s.locked?'locked':'';$('sync').textContent=active&&s.locked?tr('TETRA SYNCHRONIZED'):tr('NOT SYNCHRONIZED');
 for(const [id,key,n] of [['mer','merDb',1],['evm','evmPct',1],['ber','berPct',3],['peak','peakDbfs',1]])metric(id,active?s[key]:null,n);
 $('network').textContent=active&&s.mcc!=null?s.mcc+' / '+s.mnc:'—';
 metric('cc',active?s.cc:null,0);metric('la',active?s.la:null,0);
 $('offset').textContent=val(active?s.carrierOffsetHz:null)+' Hz';$('ppmLive').textContent=val(active?s.symbolPpm:null)+' ppm';
 $('crc').textContent=active?(s.crcOK||0)+' / '+(s.crcFail||0):'—';
 $('encryption').textContent=active&&s.encrypted!=null?(s.encrypted?tr('Encryption supported'):tr('No encryption indicator')):'—';
 if(Array.isArray(s.slots))for(let i=0;i<4;i++){$('slots').children[i].className=s.slots[i]===4?'traffic':s.slots[i]===3?'synchronized':'';$('slots').children[i].textContent='TS'+(i+1)+' '+(['—','N1','N2','SYNC','TCH'][s.slots[i]]||'—');}
 const pp=powerProfile();metric('power',active&&s.channelPowerDbfs!=null?s.channelPowerDbfs+(pp?pp.offset:0):null);
 $('powerUnit').textContent=pp?tr('dBm · user profile'):tr('dBFS · RRC 0.35');
 $('calibration').textContent=pp?tr('User-measured level profile · ')+pp.date:tr('Relative levels · no absolute calibration');
 $('samples').textContent=Number(s.samples||0).toLocaleString((window.NexusI18n.language==='ro'?'ro-RO':'en-US'));
 $('audioStatus').textContent=tr('Clear audio · ')+Number(s.audioSamples||0).toLocaleString((window.NexusI18n.language==='ro'?'ro-RO':'en-US'))+tr(' PCM samples · voice CRC ')+(s.voiceCRCOK||0)+' / '+(s.voiceCRCFail||0)+tr(' · queue drops ')+(s.audioDropped||0);
 if(Array.isArray(s.trace)&&s.trace.length){
  if(s.traceCount<traceId){traceSession++;traceId=0;}
  let fresh=s.trace.filter(e=>e.id>traceId);
  if(fresh.length&&fresh[0].id>traceId+1)traceMissed+=fresh[0].id-traceId-1;
  for(const e of fresh){trace.push({...e,session:traceSession});traceId=e.id;}
  if(trace.length>2000){traceMissed+=trace.length-2000;trace=trace.slice(-2000);}
  if(fresh.length)traceDirty=true;
 }
 if(s.sampleRate){$('span').textContent=(s.sampleRate/1000)+' kHz · Blackman–Harris';$('rbw').textContent='FFT '+s.fftSize+' · Δf '+(s.sampleRate/s.fftSize).toFixed(1)+' Hz';}
 if(active&&s.spectrumValid&&Array.isArray(s.spectrum)&&s.samples!==previousSamples){drawSpectrum(s);drawWaterfall(s);drawConstellation(s);previousSamples=s.samples;}
 if(!active){maxHold=[];previousSamples=-1;drawIdle();}
};
function canvas(id){const c=$(id),d=Math.min(window.devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;if(w<1||h<1)return null;if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);return {c,x,w,h,d};}
function range(){let hi=Number($('top').value),lo=Number($('bottom').value);if(!Number.isFinite(hi)||!Number.isFinite(lo)||hi-lo<20){hi=-20;lo=-120;}return {hi,lo};}
function drawIdle(){for(const id of ['spectrumCanvas','waterfall','constellation']){const z=canvas(id);if(!z)continue;z.x.fillStyle='#06121b';z.x.fillRect(0,0,z.w,z.h);z.x.fillStyle='#516a83';z.x.font='12px -apple-system,sans-serif';z.x.textAlign='center';z.x.fillText(tr('Waiting for live IQ data'),z.w/2,z.h/2);}}
function drawSpectrum(s){const z=canvas('spectrumCanvas');if(!z)return;const {x,w,h}=z,{hi,lo}=range(),l=42,r=12,t=14,b=28,pw=w-l-r,ph=h-t-b;
 x.clearRect(0,0,w,h);x.fillStyle='#06121b';x.fillRect(0,0,w,h);x.font='9px -apple-system,sans-serif';
 for(let i=0;i<=5;i++){let y=t+ph*i/5;x.strokeStyle='#2e4858';x.beginPath();x.moveTo(l,y);x.lineTo(w-r,y);x.stroke();x.fillStyle='#afc5cf';x.textAlign='right';x.fillText(Math.round(hi-(hi-lo)*i/5),l-7,y+3);}
 for(let i=0;i<=4;i++){let px=l+pw*i/4;x.strokeStyle='#223e50';x.beginPath();x.moveTo(px,t);x.lineTo(px,h-b);x.stroke();x.fillStyle='#afc5cf';x.textAlign='center';x.fillText(((s.centerHz+s.sampleRate*(i/4-.5))/1e6).toFixed(4),Math.max(28,Math.min(w-29,px)),h-9);}
 const channelX=l+pw*(.5+(s.channelHz-s.centerHz)/s.sampleRate),hw=pw*12500/s.sampleRate;
 x.fillStyle='#26a7cf14';x.fillRect(channelX-hw,t,hw*2,ph);x.strokeStyle='#26a7cf77';x.beginPath();x.moveTo(channelX,t);x.lineTo(channelX,t+ph);x.stroke();
 function trace(data,color){x.strokeStyle=color;x.lineWidth=1.2;x.beginPath();for(let j=0;j<data.length;j++){let y=t+ph*(hi-Math.max(lo,Math.min(hi,data[j])))/(hi-lo),px=l+pw*j/(data.length-1);j?x.lineTo(px,y):x.moveTo(px,y);}x.stroke();}
 if($('hold').checked){if(maxHold.length!==s.spectrum.length)maxHold=s.spectrum.slice();else maxHold=maxHold.map((v,i)=>Math.max(v,s.spectrum[i]));trace(maxHold,'#56c9f099');}else maxHold=[];
 trace(s.spectrum,'#f3db57');
}
function color(t){t=Math.max(0,Math.min(1,t));let stops=[[7,17,38],[27,51,108],[13,134,165],[53,216,181],[239,207,104]],f=t*4,i=Math.min(3,Math.floor(f)),a=f-i;return stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*a));}
function drawWaterfall(s){const z=canvas('waterfall');if(!z)return;const {c,x,w,h,d}=z,{hi,lo}=range();x.setTransform(1,0,0,1,0,0);x.drawImage(c,0,0,c.width,c.height,0,2,c.width,c.height);const row=x.createImageData(c.width,2);for(let j=0;j<c.width;j++){const v=s.spectrum[Math.min(s.spectrum.length-1,Math.floor(j/c.width*s.spectrum.length))],rgb=color((v-lo)/(hi-lo));for(let y=0;y<2;y++){let k=4*(y*c.width+j);row.data[k]=rgb[0];row.data[k+1]=rgb[1];row.data[k+2]=rgb[2];row.data[k+3]=255;}}x.putImageData(row,0,0);x.setTransform(d,0,0,d,0,0);}
function drawConstellation(s){const z=canvas('constellation');if(!z)return;const {x,w,h}=z;x.fillStyle='#06121b';x.fillRect(0,0,w,h);x.strokeStyle='#406072';x.beginPath();x.moveTo(w/2,12);x.lineTo(w/2,h-12);x.moveTo(12,h/2);x.lineTo(w-12,h/2);x.stroke();const scale=Math.min(w,h)*.27;x.beginPath();x.arc(w/2,h/2,scale,0,Math.PI*2);x.stroke();x.fillStyle=s.locked?'#80e843dd':'#8ca4ad88';for(const p of s.constellation||[]){if(Number.isFinite(p[0])&&Number.isFinite(p[1]))x.fillRect(w/2+p[0]*scale,h/2-p[1]*scale,2,2);}}
for(const b of Array.prototype.slice.call(document.querySelectorAll('[data-tab]')))b.onclick=()=>{for(const t of Array.prototype.slice.call(document.querySelectorAll('.tab,.tabs button')))t.classList.remove('active');b.classList.add('active');$(b.dataset.tab).classList.add('active');if(innerWidth>innerHeight&&innerWidth>=600)window.scrollTo(0,0);if(b.dataset.tab==='tracer')renderTrace();if(last.running){drawSpectrum(last);drawConstellation(last);}else drawIdle();};
$('settingsButton').onclick=()=>($('settings').hidden=false,$('settingsBackdrop').hidden=false);$('closeSettings').onclick=()=>{$('settings').hidden=true;$('settingsBackdrop').hidden=true;send('save',settings());try{localStorage.setItem('config',JSON.stringify(settings()));}catch(e){}};
$('start').onclick=()=>{const c=settings();if(c.frequency<400.1||c.frequency>509.9||c.gain<0||c.gain>78||Math.abs(c.ppm)>100){toast(tr('Check frequency, gain and LO correction.'));return;}maxHold=[];previousSamples=-1;traceSession++;traceId=0;try{localStorage.setItem('config',JSON.stringify(c));}catch(e){}send('start',c);};
$('stop').onclick=()=>send('stop');
$('calFrequency').onclick=()=>{if(!active||!last.locked||last.carrierOffsetHz==null||!$('reference').value.trim()){toast(tr('A known, identified and synchronized TETRA reference is required.'));return;}let ppm=Number($('ppm').value)+last.carrierOffsetHz/(last.centerHz||1)*1e6;if(Math.abs(ppm)>100){toast(tr('The correction exceeds ±100 ppm.'));return;}$('ppm').value=ppm.toFixed(4);profile.frequency={ppm,reference:$('reference').value.trim(),date:new Date().toISOString()};showProfile();toast(tr('Correction captured. Stop and restart RX to apply it, then verify again.'));};
$('calPower').onclick=()=>{let dbm=Number($('referenceDbm').value);if(!active||!last.locked||last.channelPowerDbfs==null||!$('reference').value.trim()||!Number.isFinite(dbm)||dbm< -140||dbm>0){toast(tr('An identified reference, synchronized TETRA and valid input level are required.'));return;}profile.power={offset:dbm-last.channelPowerDbfs,frequency:Number($('frequency').value),gain:Number($('gain').value),rate:Number($('rate').value),ppm:last.ppm,dc:$('dc').checked,invert:$('invert').checked,reference:$('reference').value.trim(),date:new Date().toISOString()};showProfile();toast(tr('Level profile captured. Verify it at a second reference level.'));};
$('resetCal').onclick=()=>{profile={};$('ppm').value=0;showProfile();};
try{restore(JSON.parse(localStorage.getItem('config')||'{}'));}catch(e){}
if(window.Nexus){try{let saved=JSON.parse(Nexus.settings());if(Object.keys(saved).length)restore(saved);}catch(e){}}
if(isIOS)send('settings');
setInterval(()=>{if(document.hidden)return;if(isIOS)send('poll');else if(window.Nexus){try{nexusReceive(JSON.parse(Nexus.snapshot()));}catch(e){toast(tr('Telemetry unavailable'));}}if(active&&lastReceived&&Date.now()-lastReceived>3000){$('state').textContent=tr('Stale telemetry · check the link');$('led').className='';}},100);
window.addEventListener('resize',()=>{if(innerWidth>innerHeight&&innerWidth>=600)window.scrollTo(0,0);if(active&&last.spectrum)drawSpectrum(last);else drawIdle();});
$('mode').textContent=isIOS?tr('Local USB Ethernet · firmware boots from flash'):tr('Local USB · firmware boots from flash');
drawIdle();

function renderTrace(){
 traceDirty=false;
 const filter=$('traceFilter').value.toLowerCase(),rows=$('traceRows');while(rows.firstChild)rows.removeChild(rows.firstChild);
 for(const e of trace.slice().reverse()){if(filter&&JSON.stringify(e).toLowerCase().indexOf(filter)<0)continue;const tr=document.createElement('tr');if(e.encrypted>0)tr.className='encrypted';
 const values=[e.seconds.toFixed(3)+' s',e.tn||'—',e.pdu+(e.encrypted>0?' 🔒':''),[e.address,e.party].filter(Boolean).join(' / ')||'—',e.text||'—'];
 for(const v of values){const td=document.createElement('td');td.textContent=v;tr.appendChild(td);}rows.appendChild(tr);if(rows.children.length>=500)break;}
 $('traceCount').textContent=trace.length+tr(' messages');$('traceInfo').textContent=tr('Relative IQ time at the decode block · up to 500 rows shown / 2,000 retained · ')+traceMissed+tr(' events missed or removed.');
}
$('traceFilter').oninput=renderTrace;
$('tracePause').onclick=()=>{tracePaused=!tracePaused;$('tracePause').textContent=tracePaused?tr('Resume display'):tr('Pause display');if(!tracePaused)renderTrace();};
$('traceClear').onclick=()=>{trace=[];traceMissed=0;renderTrace();};
$('traceExport').onclick=()=>{send('export',{format:'nexus-tetra-trace-v1',exportedAt:new Date().toISOString(),missed:traceMissed,events:trace});toast(tr('Trace export is ready to save.'));};

setInterval(()=>{if(traceDirty&&!tracePaused&&!document.hidden&&$('tracer').classList.contains('active'))renderTrace();},1000);

$('language').onchange=()=>{window.NexusI18n.apply($('language').value);showProfile();if(Object.keys(last).length)window.nexusReceive(last);else drawIdle();renderTrace();$('mode').textContent=tr(isIOS?'Local USB Ethernet · firmware boots from flash':'Local USB · firmware boots from flash');send('save',settings());};

$('aboutButton').onclick=()=>{$('about').hidden=false;$('aboutBackdrop').hidden=false;};
$('closeAbout').onclick=()=>{$('about').hidden=true;$('aboutBackdrop').hidden=true;};
