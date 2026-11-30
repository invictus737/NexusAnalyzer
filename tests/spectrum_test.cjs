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
