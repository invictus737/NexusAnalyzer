if(!Number.isFinite)Number.isFinite=function(v){return typeof v==="number"&&isFinite(v);};
"use strict";
const tr=s=>window.NexusI18n.translate(s);
const $=id=>document.getElementById(id), ids=['frequency','rate','gain','fft','fps','ppm','top','bottom','dc','invert','audio','slot','talkgroup','listenId','muted','autoReference','rbw','averaging','reference','referenceDbm','language'];
let traceDirty=false;
let trace=[],traceId=0,traceMissed=0,tracePaused=false,traceSession=0;
let slotSnapshotSample=-1,slotSnapshotAt=0;
let last={},profile={},maxHold=[],previousSamples=-1,active=false,lastReceived=0;
const spectrumView={key:'',sample:-1,power:null,levels:[],reference:null};let waterfallKey='',waterfallSample=-1,waterfallTimes=[];
const spectral=window.NexusSpectrum,rbwPower=window.NexusRbw;
const isIOS=!!(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.nexus);
if(window.Nexus&&typeof Nexus.version==='function')$('versionName').textContent=Nexus.version();
function send(action,config){if(isIOS)window.webkit.messageHandlers.nexus.postMessage({action,config:config||{}});else if(window.Nexus){if(action==='start')Nexus.start(JSON.stringify(config));if(action==='stop')Nexus.stop();if(action==='export')Nexus.exportTrace(JSON.stringify(config));if(action==='save')Nexus.saveSettings(JSON.stringify(config));if(action==='audio'&&typeof Nexus.audio==='function')Nexus.audio(JSON.stringify(config));}}
function settings(){let c={};for(const id of ids)c[id]=id==='language'?$(id).value:$(id).type==='checkbox'?$(id).checked:$(id).type==='number'||$(id).tagName==='SELECT'?Number($(id).value):$(id).value;c.profile=profile;c.audioRoutingVersion=1;return c;}
function restore(c){c.rate=250000;if(!c.audioRoutingVersion&&(c.slot===undefined||Number(c.slot)===1))c.slot=0;for(const id of ['talkgroup','listenId'])if(Number(c[id])>0)addVoiceOption(id,Number(c[id]));window.NexusI18n.apply(c.language==='ro'?'ro':'en');for(const id of ids)if(c[id]!==undefined){if($(id).type==='checkbox')$(id).checked=!!c[id];else $(id).value=c[id];}$('language').value=window.NexusI18n.language;profile=c.profile||{};showProfile();updateMute();}
window.nexusSettings=c=>restore(c);
function toast(s){$('toast').textContent=tr(s);$('toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').style.display='none',5000);}
function showProfile(){let p=profile.power,f=profile.frequency;$('calInfo').textContent=[f?'LO: '+f.ppm.toFixed(3)+' ppm · '+f.reference+' · '+f.date:tr('LO: no measured reference'),p?tr('Level: ')+p.offset.toFixed(2)+' dB · '+p.reference+' · '+p.date:tr('Level: no measured reference')].join(' | ');}
function powerProfile(){let p=profile.power;return p&&p.frequency===Number($('frequency').value)&&p.gain===Number($('gain').value)&&p.rate===Number($('rate').value)&&p.ppm===Number($('ppm').value)&&p.tuning==='centered-v1'&&p.dc===$('dc').checked&&p.invert===$('invert').checked?p:null;}
function val(x,n=1){return typeof x==='number'&&Number.isFinite(x)?x.toFixed(n):'—';}
function metric(id,x,n=1){$(id).textContent=val(x,n);}
window.nexusReceive=function(s){
 $('slots').classList.remove('stale');lastReceived=Date.now();last=s;active=!!s.running;
 $('state').textContent=tr(s.state||s.error||'Stopped');$('led').className=active&&!s.fault?'on':'';
 $('start').disabled=active;$('stop').disabled=!active;
 for(const id of ['frequency','rate','gain','fft','fps','ppm','dc','invert'])$(id).disabled=active;
 $('integrity').textContent=s.fault?tr('Invalid stream'):active&&s.packets>0?tr('Transport CRC verified'):active?tr('Waiting for IQ'):tr('Stream stopped');
 $('sync').className=active&&s.locked?'locked':'';$('sync').textContent=active&&s.locked?tr('TETRA SYNCHRONIZED'):tr('NOT SYNCHRONIZED');
 for(const [id,key,n] of [['mer','merDb',1],['evm','evmPct',1],['peak','peakDbfs',1]])metric(id,active?s[key]:null,n);
 const recent=Object.prototype.hasOwnProperty.call(s,'berRecentPct');metric('ber',active?(recent?s.berRecentPct:s.berPct):null,3);
 $('berDetail').textContent=active&&recent?(s.berWindowBits!=null?s.berWindowErrors+'/'+s.berWindowBits+' '+tr('errors · 1 s')+' · '+tr('session')+' '+val(s.berPct,4)+'%':tr('Waiting for 1 s of training bits')):tr('% · session training bits');
 $('adcHint').textContent=s.adcRailSamples?tr('ADC near rail')+' · '+s.adcRailSamples:tr('dBFS · watch levels above −1');$('adcHint').classList.toggle('overload',!!s.adcRailSamples);
 $('network').textContent=active&&s.mcc!=null?s.mcc+' / '+s.mnc:'—';
 metric('cc',active?s.cc:null,0);metric('la',active?s.la:null,0);
 $('offset').textContent=val(active?s.carrierOffsetHz:null)+' Hz';$('ppmLive').textContent=val(active?s.symbolPpm:null)+' ppm';
 $('crc').textContent=active?(s.crcOK||0)+' / '+(s.crcFail||0):'—';
 metric('syncLosses',active?s.syncLosses:null,0);
 const rows=$('crcChannels').children;
 for(let i=0;i<rows.length;i++){
  const ch=active&&s.crcChannels?s.crcChannels[i]:null;
  for(const [col,ok,fail] of [[1,'recentOK','recentFail'],[2,'ok','fail']]){
   const seen=ch?ch[ok]+ch[fail]:0;
   rows[i].children[col].textContent=seen>0?ch[fail]+' / '+seen:'—';
  }
 }
 $('encryption').textContent=active&&s.encrypted!=null?(s.encrypted?tr('Encryption supported'):tr('No encryption indicator')):'—';
 if(!active||s.samples!==slotSnapshotSample){slotSnapshotSample=s.samples;slotSnapshotAt=Date.now();}const slotStale=Date.now()-slotSnapshotAt>500;
 for(let i=0;i<4;i++){
  const cell=$('slots').children[i],usage=Array.isArray(s.slotUsage)?s.slotUsage[i]:null,known=active&&s.locked&&!slotStale&&typeof usage==='number'&&Number.isFinite(usage)&&Math.floor(usage)===usage&&usage>=0&&usage<=63;
  let state='UNKNOWN',detail=!active?'RX STOPPED':!s.locked?'NO SYNC':slotStale?'STALE':'NO AACH',kind='unknown';
  if(known){if(usage===0){state='FREE';detail='UNALLOCATED';kind='free';}else if(usage===1||usage===2){state='BUSY';detail=usage===1?'CCH':'MCCH';kind='control';}else if(usage>=4){state='BUSY';detail='TCH '+usage;kind='busy';}else detail='RESERVED';}
  cell.className=kind;cell.querySelector('strong').textContent=tr(state);cell.querySelector('small').textContent=tr(detail);cell.setAttribute('aria-label','TS'+(i+1)+' '+tr(state)+' · '+tr(detail));
 }

 const pp=powerProfile();metric('power',active&&s.channelPowerDbfs!=null?s.channelPowerDbfs+(pp?pp.offset:0):null);
 $('powerUnit').textContent=pp?tr('dBm · user profile'):tr('dBFS · RRC 0.35');
 $('calibration').textContent=pp?tr('User-measured level profile · ')+pp.date:tr('Relative levels · no absolute calibration');
 $('samples').textContent=Number(s.samples||0).toLocaleString((window.NexusI18n.language==='ro'?'ro-RO':'en-US'));
 updateVoice(s);
 if(Array.isArray(s.trace)&&s.trace.length){
  if(s.traceCount<traceId){traceSession++;traceId=0;}
  let fresh=s.trace.filter(e=>e.id>traceId);
  if(fresh.length&&fresh[0].id>traceId+1)traceMissed+=fresh[0].id-traceId-1;
  for(const e of fresh){trace.push({...e,session:traceSession});traceId=e.id;}
  if(trace.length>2000){traceMissed+=trace.length-2000;trace=trace.slice(-2000);}
  if(fresh.length)traceDirty=true;
 }
 if(s.sampleRate){$('span').textContent=(s.sampleRate/1000)+' kHz · '+(Number($('rbw').value)?'RBW '+(Number($('rbw').value)/1000)+' kHz':'Raw FFT');}
 if(active&&$('spectrum').classList.contains('active')&&s.spectrumValid&&Array.isArray(s.spectrum)&&s.samples!==previousSamples){prepareSpectrum(s);drawSpectrum(s);drawWaterfall(s);previousSamples=s.samples;}
 if(active&&$('tetra').classList.contains('active'))drawConstellation(s);
 if(!active){resetSpectrum();drawIdle();}
};
function canvas(id){const c=$(id),d=Math.min(window.devicePixelRatio||1,3),w=c.clientWidth,h=c.clientHeight;if(w<1||h<1)return null;if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);return {c,x,w,h,d};}
function range(){let hi=Number($('top').value),lo=Number($('bottom').value);if(!Number.isFinite(hi)||!Number.isFinite(lo)||hi-lo<20){hi=-20;lo=-120;}if($('autoReference').checked&&spectrumView.levels.length){const span=hi-lo;spectrumView.reference=spectral.referenceLevel(spectrumView.levels,spectrumView.reference);hi=spectrumView.reference;lo=hi-span;}return {hi,lo};}
function resetSpectrum(){maxHold=[];previousSamples=-1;spectrumView.key='';spectrumView.sample=-1;spectrumView.power=null;spectrumView.levels=[];waterfallKey='';waterfallSample=-1;waterfallTimes=[];}
function prepareSpectrum(s){
 const frames=Number($('averaging').value)||1,rbw=Number($('rbw').value)||0,key=[s.centerHz,s.sampleRate,s.fftSize,frames,rbw].join(':');
 if(spectrumView.key!==key){spectrumView.key=key;spectrumView.sample=-1;spectrumView.power=null;spectrumView.reference=null;maxHold=[];waterfallKey='';}
 if(spectrumView.sample!==s.samples){const averaged=spectral.average(s.spectrum,spectrumView.power,frames);spectrumView.power=averaged.power;const measured=rbw?rbwPower.measure(averaged.db,s.sampleRate,rbw):null;spectrumView.levels=measured?measured.db:averaged.db;spectrumView.enbwHz=measured?measured.enbwHz:null;spectrumView.sample=s.samples;
  if($('hold').checked){if(maxHold.length!==averaged.db.length)maxHold=Array.prototype.slice.call(spectrumView.levels);else for(let i=0;i<maxHold.length;i++)maxHold[i]=Math.max(maxHold[i],spectrumView.levels[i]);}else maxHold=[];
 }
 return spectrumView.levels;
}
function centerReadout(x,width,frequency){x.textAlign='center';x.fillStyle='#dcebee';x.font='600 12px Menlo,Consolas,monospace';x.fillText('CF '+(frequency/1e6).toFixed(6)+' MHz',width/2,18);}
function drawIdle(){for(const id of ['spectrumCanvas','waterfall','constellation']){const z=canvas(id);if(!z)continue;z.x.fillStyle='#06121b';z.x.fillRect(0,0,z.w,z.h);z.x.fillStyle='#516a83';z.x.font='12px -apple-system,sans-serif';z.x.textAlign='center';z.x.fillText(tr('Waiting for live IQ data'),z.w/2,z.h/2);if(id==='spectrumCanvas')centerReadout(z.x,z.w,Number($('frequency').value)*1e6);}}
function drawSpectrum(s){if(!s.spectrumValid||!Array.isArray(s.spectrum)||!s.spectrum.length){drawIdle();return;}const z=canvas('spectrumCanvas');if(!z)return;const {x,w,h,d}=z,{hi,lo}=range(),g=spectral.geometry(w,d),l=g.left/d,r=g.right/d,t=32,b=25,pw=r-l,ph=Math.max(1,h-t-b),levels=prepareSpectrum(s);
 x.clearRect(0,0,w,h);x.fillStyle='#06121b';x.fillRect(0,0,w,h);centerReadout(x,w,s.centerHz);x.font='8px Menlo,Consolas,monospace';x.textAlign='left';x.fillStyle='#86a8b7';x.fillText((Number($('rbw').value)?'dBFS / RBW':'dBFS/bin')+' · '+tr('RF uncalibrated'),l,29);x.font='9px Menlo,Consolas,monospace';x.lineWidth=1/d;
 const tickStep=10,labelStep=ph*10/(hi-lo)>=14?10:20;
 for(let v=Math.ceil(lo/tickStep)*tickStep;v<=hi;v+=tickStep){const y=t+ph*(hi-v)/(hi-lo);x.strokeStyle='#102936';x.beginPath();x.moveTo(l,y);x.lineTo(r,y);x.stroke();x.fillStyle='#afc5cf';x.textAlign='right';if(v%labelStep===0)x.fillText(v,l-5,y+3);}
 const divisions=pw<360?2:4;
 for(let i=0;i<=divisions;i++){const px=l+pw*i/divisions;x.strokeStyle='#102936';x.beginPath();x.moveTo(px,t);x.lineTo(px,t+ph);x.stroke();x.fillStyle='#afc5cf';x.textAlign=i===0?'left':i===divisions?'right':'center';x.fillText((spectral.frequencyAt(i,divisions,s.centerHz,s.sampleRate)/1e6).toFixed(4),px,h-8);}
 const band=spectral.channelBand(l,pw,s.centerHz,s.sampleRate,s.channelHz),channelX=band.center;
 x.save();x.beginPath();x.rect(l,t,pw,ph);x.clip();x.fillStyle='#26a7cf16';x.fillRect(band.left,t,band.right-band.left,ph);x.strokeStyle='#26a7cf88';x.beginPath();x.moveTo(band.left,t);x.lineTo(band.left,t+ph);x.moveTo(band.right,t);x.lineTo(band.right,t+ph);x.stroke();x.fillStyle='#85c6da';x.font='8px Menlo,Consolas,monospace';x.textAlign='center';x.fillText('25 kHz',channelX,t+11);x.strokeStyle='#26a7cf55';x.beginPath();x.moveTo(channelX,t);x.lineTo(channelX,t+ph);x.stroke();
 function trace(data,color){const values=spectral.columns(data,g.columns);x.strokeStyle=color;x.lineWidth=1/d;x.lineJoin='round';x.beginPath();let connected=false;
  for(let col=0;col<values.length;col++){let v=values[col];if(!Number.isFinite(v)){connected=false;continue;}const y=spectral.ordinate(v,hi,lo,t,ph),px=(g.left+col+.5)/d;if(connected)x.lineTo(px,y);else x.moveTo(px,y);connected=true;}x.stroke();
 }
 if($('hold').checked&&maxHold.length)trace(maxHold,'#56c9f077');trace(levels,'#f3db57');x.restore();
 $('traceChannel').textContent=val(s.channelPowerDbfs,1)+' dBFS';$('traceAdc').textContent=val(s.peakDbfs,1)+' dBFS';$('traceOffset').textContent=val(s.locked?s.carrierOffsetHz:null,0)+' Hz';
 $('rbwReadout').textContent=(Number($('rbw').value)?'RBW '+(Number($('rbw').value)/1000)+' kHz':'BIN '+(s.sampleRate/s.fftSize).toFixed(1)+' Hz')+' · AVG '+(Number($('averaging').value)||1)+' / PK';$('traceUnit').textContent=Number($('rbw').value)?'dBFS/RBW':'dBFS/bin';$('rbwInfo').textContent=spectrumView.enbwHz?'Gaussian power · ENBW '+(spectrumView.enbwHz/1000).toFixed(3)+' kHz':'';
}
function color(t){t=Math.max(0,Math.min(1,t));let stops=[[7,17,38],[27,51,108],[13,134,165],[53,216,181],[239,207,104]],f=t*4,i=Math.min(3,Math.floor(f)),a=f-i;return stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*a));}
const waterfallPalette=[];for(let i=0;i<256;i++)waterfallPalette.push(color(i/255));
function drawWaterfall(s){if(!s.spectrumValid||!Array.isArray(s.spectrum)||!s.spectrum.length)return;const z=canvas('waterfall');if(!z)return;const {c,x,w,h,d}=z,{hi,lo}=range(),g=spectral.geometry(w,d),step=Math.max(1,Math.round(d)),key=[spectrumView.key,c.width,c.height,hi,lo].join(':');
 x.setTransform(1,0,0,1,0,0);
 if(waterfallKey!==key){x.fillStyle='#06121b';x.fillRect(0,0,c.width,c.height);waterfallTimes=[];waterfallSample=-1;waterfallKey=key;}
 if(waterfallSample!==s.samples){const values=spectral.columns(spectrumView.levels,g.columns);x.drawImage(c,g.left,0,g.columns,Math.max(1,c.height-step),g.left,step,g.columns,Math.max(1,c.height-step));
  const row=x.createImageData(g.columns,step);for(let col=0;col<g.columns;col++){const v=values[col],rgb=Number.isFinite(v)?waterfallPalette[Math.max(0,Math.min(255,Math.round((v-lo)*255/(hi-lo))))]:[6,18,27];for(let y=0;y<step;y++){let k=4*(y*g.columns+col);row.data[k]=rgb[0];row.data[k+1]=rgb[1];row.data[k+2]=rgb[2];row.data[k+3]=255;}}
  x.putImageData(row,g.left,0);waterfallTimes.unshift(s.samples/s.sampleRate);waterfallTimes.length=Math.min(waterfallTimes.length,Math.ceil(c.height/step));waterfallSample=s.samples;
 }
 x.fillStyle='#06121b';x.fillRect(0,0,g.left,c.height);x.fillRect(g.right,0,c.width-g.right,c.height);x.setTransform(d,0,0,d,0,0);
 x.fillStyle='#8ba7b5';x.font='8px Menlo,Consolas,monospace';x.textAlign='right';x.fillText('0 s',g.left/d-5,10);if(waterfallTimes.length>1)x.fillText((waterfallTimes[0]-waterfallTimes[waterfallTimes.length-1]).toFixed(1)+' s',g.left/d-5,h-4);
 $('waterLow').textContent=lo;$('waterHigh').textContent=hi+(Number($('rbw').value)?' dBFS/RBW':' dBFS/bin');
}
function drawConstellation(s){const z=canvas('constellation');if(!z)return;const {x,w,h}=z;x.fillStyle='#06121b';x.fillRect(0,0,w,h);x.strokeStyle='#406072';x.beginPath();x.moveTo(w/2,12);x.lineTo(w/2,h-12);x.moveTo(12,h/2);x.lineTo(w-12,h/2);x.stroke();const scale=Math.min(w,h)*.27;x.beginPath();x.arc(w/2,h/2,scale,0,Math.PI*2);x.stroke();x.strokeStyle='#8ba7b5';for(let i=0;i<8;i++){const a=i*Math.PI/4,cx=w/2+Math.cos(a)*scale,cy=h/2-Math.sin(a)*scale;x.strokeRect(cx-3,cy-3,6,6);}x.fillStyle=s.locked?'#80e843dd':'#8ca4ad88';for(const p of s.constellation||[]){if(Number.isFinite(p[0])&&Number.isFinite(p[1]))x.fillRect(w/2+p[0]*scale,h/2-p[1]*scale,2,2);}}
for(const b of Array.prototype.slice.call(document.querySelectorAll('[data-tab]')))b.onclick=()=>{for(const t of Array.prototype.slice.call(document.querySelectorAll('.tab,.tabs button')))t.classList.remove('active');b.classList.add('active');$(b.dataset.tab).classList.add('active');if(innerWidth>innerHeight&&innerWidth>=600)window.scrollTo(0,0);if(window.Nexus&&typeof Nexus.plots==='function')Nexus.plots(b.dataset.tab==='spectrum'?1:b.dataset.tab==='tetra'?2:0);if(b.dataset.tab==='tracer')renderTrace();if(last.running){if(b.dataset.tab==='spectrum'&&last.spectrumValid&&Array.isArray(last.spectrum)){prepareSpectrum(last);drawSpectrum(last);waterfallKey='';drawWaterfall(last);}if(b.dataset.tab==='tetra')drawConstellation(last);}else drawIdle();};
$('settingsButton').onclick=()=>($('settings').hidden=false,$('settingsBackdrop').hidden=false);$('closeSettings').onclick=()=>{$('settings').hidden=true;$('settingsBackdrop').hidden=true;send('save',settings());try{localStorage.setItem('config',JSON.stringify(settings()));}catch(e){}};
$('start').onclick=()=>{const c=settings();if(c.frequency<400.1||c.frequency>509.9||c.gain<0||c.gain>78||Math.abs(c.ppm)>100){toast(tr('Check frequency, gain and LO correction.'));return;}resetSpectrum();traceSession++;traceId=0;try{localStorage.setItem('config',JSON.stringify(c));}catch(e){}send('start',c);};
$('stop').onclick=()=>send('stop');
$('calFrequency').onclick=()=>{if(!active||!last.locked||last.carrierOffsetHz==null||!$('reference').value.trim()){toast(tr('A known, identified and synchronized TETRA reference is required.'));return;}let ppm=Number($('ppm').value)+last.carrierOffsetHz/(last.centerHz||1)*1e6;if(Math.abs(ppm)>100){toast(tr('The correction exceeds ±100 ppm.'));return;}$('ppm').value=ppm.toFixed(4);profile.frequency={ppm,reference:$('reference').value.trim(),date:new Date().toISOString()};showProfile();toast(tr('Correction captured. Stop and restart RX to apply it, then verify again.'));};
$('calPower').onclick=()=>{let dbm=Number($('referenceDbm').value);if(!active||!last.locked||last.channelPowerDbfs==null||!$('reference').value.trim()||!Number.isFinite(dbm)||dbm< -140||dbm>0){toast(tr('An identified reference, synchronized TETRA and valid input level are required.'));return;}profile.power={tuning:'centered-v1',offset:dbm-last.channelPowerDbfs,frequency:Number($('frequency').value),gain:Number($('gain').value),rate:Number($('rate').value),ppm:last.ppm,dc:$('dc').checked,invert:$('invert').checked,reference:$('reference').value.trim(),date:new Date().toISOString()};showProfile();toast(tr('Level profile captured. Verify it at a second reference level.'));};
$('resetCal').onclick=()=>{profile={};$('ppm').value=0;showProfile();};
try{restore(JSON.parse(localStorage.getItem('config')||'{}'));}catch(e){}
if(window.Nexus){try{let saved=JSON.parse(Nexus.settings());if(Object.keys(saved).length)restore(saved);}catch(e){}}
if(isIOS)send('settings');
setInterval(()=>{if(document.hidden)return;if(isIOS)send('poll');else if(window.Nexus){try{let raw=typeof Nexus.poll==='function'?Nexus.poll():Nexus.snapshot();if(raw)nexusReceive(JSON.parse(raw));else if(active&&lastReceived&&slotSnapshotAt&&Date.now()-slotSnapshotAt>500&&!$('slots').classList.contains('stale')){const seen=lastReceived;nexusReceive(last);lastReceived=seen;$('slots').classList.add('stale');}}catch(e){toast(tr('Telemetry unavailable'));}}if(active&&lastReceived&&Date.now()-lastReceived>3000){$('state').textContent=tr('Stale telemetry · check the link');$('led').className='';}},100);
window.addEventListener('resize',()=>{if(innerWidth>innerHeight&&innerWidth>=600)window.scrollTo(0,0);if(active&&last.spectrum){drawSpectrum(last);drawWaterfall(last);drawConstellation(last);}else drawIdle();});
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

$('frequency').oninput=()=>{if(!active)drawIdle();};
$('averaging').onchange=()=>{spectrumView.key='';if(active&&last.spectrum){prepareSpectrum(last);drawSpectrum(last);drawWaterfall(last);}};

function addVoiceOption(id,value){if(!(typeof value==='number'&&Number.isFinite(value)&&Math.floor(value)===value)||value<1||value>16777215)return;const select=$(id);if(Array.prototype.some.call(select.options||select.children,o=>Number(o.value)===value))return;if(select.children.length>=129){const old=Array.prototype.filter.call(select.children,o=>Number(o.value)!==0&&o.value!==select.value)[0];if(old)select.removeChild(old);else return;}const option=document.createElement('option');option.value=String(value);option.textContent=(id==='talkgroup'?'TG ':'ID ')+value;select.appendChild(option);}
function updateMute(){const disabled=!$('audio').checked,muted=$('muted').checked,button=$('audioMute');button.textContent=tr(disabled?'Enable audio':muted?'Unmute audio':'Mute audio');button.classList.toggle('muted',muted||disabled);button.setAttribute('aria-pressed',muted?'true':'false');}
function audioChange(){updateMute();const c=settings();try{localStorage.setItem('config',JSON.stringify(c));}catch(e){}send('audio',c);}
function updateVoice(s){
 const known=Array.isArray(s.knownCalls)?s.knownCalls:[];for(const c of known){addVoiceOption('talkgroup',c.group);addVoiceOption('listenId',c.source);if(c.commType===0)addVoiceOption('listenId',c.address);}
 const slots=Array.isArray(s.calls)?s.calls:[],listening=slots.filter(c=>c.slot===s.audioSelectedSlot)[0],decoded=listening||known.filter(c=>c.active&&(!s.audioFilterGroup||c.group===s.audioFilterGroup)&&(!s.audioFilterId||c.source===s.audioFilterId||(c.commType===0&&c.address===s.audioFilterId))).slice(-1)[0]||slots.filter(c=>c.address)[0]||{};
 $('decodedTG').textContent=decoded.group||'—';$('decodedID').textContent=decoded.source||'—';$('decodedDest').textContent=decoded.address||'—';$('decodedVoice').textContent=(s.audioSelectedSlot?'TS'+s.audioSelectedSlot:'—')+' / '+(decoded.callId>=0?decoded.callId:'—');
 $('callIdentity').textContent='TG '+(decoded.group||'—')+' · ID '+(decoded.source||'—')+(s.audioSelectedSlot?' · TS'+s.audioSelectedSlot:'');
 let status=!s.running?'Audio stopped':s.audioEnabled===false?'Audio decoding disabled':s.audioMuted?'Muted · decoding continues':decoded.e2e===1||decoded.privacy===2?'Encrypted call · muted':s.audioOutputAvailable===false?'Audio output unavailable':s.audioSystemMuted?'Media stream is muted':s.audioMediaVolume===0?'Media volume is 0':s.audioFocus===false?'Audio focus unavailable':s.audioOutputError<0?'Audio output error':s.audioRecent?'Clear audio':s.audioFilterGroup||s.audioFilterId?'Waiting for selected TG / ID':'Waiting for clear voice';
 const otherCarrier=decoded.carrierHz&&s.channelHz&&Math.abs(decoded.carrierHz-s.channelHz)>2500;if(status==='Waiting for clear voice'||status==='Waiting for selected TG / ID')if(otherCarrier)status='Voice on another carrier';
 $('audioStatus').textContent=tr(status)+' · '+Number(s.audioSamples||0).toLocaleString(window.NexusI18n.language==='ro'?'ro-RO':'en-US')+' PCM · CRC '+(s.voiceCRCOK||0)+' / '+(s.voiceCRCFail||0)+(s.audioRoute?' · '+tr(s.audioRoute):'')+(s.audioMediaMax?' · VOL '+s.audioMediaVolume+'/'+s.audioMediaMax:'')+(s.audioOutputDropped?' · '+tr('Output drops')+' '+s.audioOutputDropped:'')+(status==='Voice on another carrier'?' · '+(decoded.carrierHz/1e6).toFixed(6)+' MHz':'')+(Array.isArray(s.voiceCandidates)?' · TCH '+s.voiceCandidates.reduce((a,b)=>a+b,0)+' / '+(s.voiceEligible||[]).reduce((a,b)=>a+b,0):'');
 updateMute();
}
$('audioMute').onclick=()=>{if(!$('audio').checked){$('audio').checked=true;$('muted').checked=false;}else $('muted').checked=!$('muted').checked;audioChange();};
for(const id of ['talkgroup','listenId','slot','audio'])$(id).onchange=audioChange;
$('state').onclick=()=>toast($('state').textContent);

function expandSpectrum(on){document.body.classList.toggle('plotExpanded',on);$('spectrumExpand').setAttribute('aria-pressed',String(on));$('spectrumExpand').textContent=tr(on?'Restore plot':'Expand plot');if(active&&last.spectrum){drawSpectrum(last);waterfallKey='';drawWaterfall(last);}else drawIdle();}
$('spectrumExpand').onclick=()=>expandSpectrum(!document.body.classList.contains('plotExpanded'));
$('autoReference').onchange=()=>{spectrumView.reference=null;if(active&&last.spectrum){drawSpectrum(last);drawWaterfall(last);}send('save',settings());};

$('rbw').onchange=()=>{resetSpectrum();if(active&&last.spectrum){prepareSpectrum(last);drawSpectrum(last);drawWaterfall(last);}send('save',settings());};
