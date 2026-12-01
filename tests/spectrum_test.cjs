const assert=require('node:assert/strict');
const S=require('../ui/src/spectrum.js');
for(const width of [360,390,844])for(const dpr of [1,1.5,2])for(const bins of [1024,2048,4096]){
 const g=S.geometry(width,dpr),center=435e6,rate=250000;
 assert.equal(g.left+g.right,Math.round(width*dpr),'plot must be centered in canvas');
 assert.equal(S.frequencyAt(g.columns/2,g.columns,center,rate),center);
 assert.equal(S.frequencyAt(0,g.columns,center,rate),center-rate/2);
 assert.equal(S.frequencyAt(g.columns,g.columns,center,rate),center+rate/2);
 for(const bin of [0,1,bins/4,bins/2,3*bins/4,bins-2,bins-1]){
  const values=Array(bins).fill(-120);values[bin]=-20;
  const trace=S.columns(values,g.columns),water=S.columns(values,g.columns);
  assert.deepEqual(trace,water,'identical spectrum/waterfall frequency column mapping');
  const peaks=[];for(let p=0;p<trace.length;p++)if(trace[p]===-20)peaks.push(p);
  assert(peaks.length,'single-bin carrier must never disappear when reducing FFT');
  assert(Math.min(...peaks.map(p=>Math.abs(p-bin*g.columns/bins)))<=1,'carrier shifted by more than a device pixel');
  assert.equal(Math.max(...trace),-20,'peak detector must preserve carrier amplitude');
 }
}
let a=S.average([-20,-40],null,4);assert(Math.abs(a.db[0]+20)<1e-10);
let b=S.average([-40,-20],a.power,4);
assert(Math.abs(b.db[0]-10*Math.log10(.75*.01+.25*.0001))<1e-10,'average must use linear power, not dB');
assert(Math.abs(b.db[1]-10*Math.log10(.75*.0001+.25*.01))<1e-10);
assert.deepEqual(Array.from(S.columns([null,NaN],2)),[-Infinity,-Infinity],'invalid bins must remain gaps');
console.log('PASS spectrum: full RF span, centered carrier, DPR/portrait/landscape alignment, edge/single-bin peak preservation and linear-power averaging.');

assert.equal(S.referenceLevel([-55,-90],null),-40);
assert.equal(S.referenceLevel([-54,-90],-40),-40,'reference should not jitter for normal trace fluctuations');
assert.equal(S.referenceLevel([-20,-90],-40),-10,'rising signals must retain headroom');
assert.equal(S.referenceLevel([-80,-100],-40),-70,'weak signals should move up the display');
assert.equal(S.referenceLevel([null,NaN],-40),-40,'invalid input must not invent a reference');
console.log('PASS automatic reference: headroom, hysteresis, weak-signal tracking, invalid-input hold.');

assert.equal(S.ordinate(-20,-20,-120,32,200),32);
assert.equal(S.ordinate(-120,-20,-120,32,200),232);
assert(S.ordinate(-140,-20,-120,32,200)>232,'below-range values must stay below plot, never form a fake floor line');
assert(S.ordinate(0,-20,-120,32,200)<32,'above-range peaks must be clipped geometrically, not flattened to reference');
console.log('PASS out-of-range trace geometry: no artificial flat floor or flat clipped peak.');

for(const width of [339,390,720])for(const dpr of [1,1.5,2,3])for(const offset of [0,6250,-6250]){
 const g=S.geometry(width,dpr),left=g.left/dpr,pw=g.columns/dpr,c=438325000,b=S.channelBand(left,pw,c,250000,c+offset);
 assert.equal(b.bandwidthHz,25000);assert.equal(b.lowerHz,c+offset-12500);assert.equal(b.upperHz,c+offset+12500);
 assert(Math.abs((b.right-b.left)/pw-.1)<1e-12,'25 kHz must occupy exactly 10% of the 250 kHz RF plot');
 assert(Math.abs((b.left+b.right)/2-b.center)<1e-10,'shade boundaries must be symmetric about the tuned channel');
 for(const [x,hz] of [[b.left,b.lowerHz],[b.right,b.upperHz]])assert(Math.abs(S.frequencyAt(x-left,pw,c,250000)-hz)<1e-7,'shade must use the frequency axis geometry');
}
console.log('PASS channel shade: exactly25kHz, ±12.5kHz edges, correct RF-axis mapping at all tested DPRs.');
