// SPDX-License-Identifier: AGPL-3.0-or-later
// Shared frequency geometry and display-only reduction; never changes DSP metrics.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.NexusSpectrum=factory();})(typeof window!=='undefined'?window:this,function(){
 function geometry(width,dpr){const left=Math.round(36*dpr),right=Math.round((width-36)*dpr);return {left,right,columns:Math.max(1,right-left),dpr};}
 function frequencyAt(column,columns,center,rate){return center+(column/columns-.5)*rate;}
 function columnForBin(bin,bins,columns){return Math.min(columns-1,Math.floor(bin*columns/bins));}
 function columns(levels,width){const out=new Float64Array(width),n=levels.length;
  for(let p=0;p<width;p++){let a=width<=n?Math.ceil(p*n/width):Math.min(n-1,Math.floor(p*n/width)),b=width<=n?Math.ceil((p+1)*n/width):a+1,peak=-Infinity;
   for(let k=a;k<b;k++)if(typeof levels[k]==='number'&&isFinite(levels[k]))peak=Math.max(peak,levels[k]);out[p]=peak;
  }return out;
 }
 function average(levels,prior,frames){const power=new Float64Array(levels.length),db=new Float64Array(levels.length),alpha=1/Math.max(1,frames);
  for(let i=0;i<levels.length;i++){let v=levels[i];if(typeof v!=='number'||!isFinite(v)){power[i]=NaN;db[i]=NaN;continue;}
   let p=Math.pow(10,v/10);power[i]=frames>1&&prior&&prior.length===levels.length&&isFinite(prior[i])?prior[i]+alpha*(p-prior[i]):p;db[i]=10*Math.log(Math.max(1e-30,power[i]))/Math.LN10;
  }return {power,db};
 }
 return {geometry,frequencyAt,columnForBin,columns,average};
});
