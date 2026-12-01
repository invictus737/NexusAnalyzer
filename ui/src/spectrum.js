// SPDX-License-Identifier: AGPL-3.0-or-later
// Shared frequency geometry and display-only reduction; never changes DSP metrics.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.NexusSpectrum=factory();})(typeof window!=='undefined'?window:this,function(){
 function geometry(width,dpr){const left=Math.round(36*dpr),right=Math.round((width-36)*dpr);return {left,right,columns:Math.max(1,right-left),dpr};}
 function frequencyAt(column,columns,center,rate){return center+(column/columns-.5)*rate;}
 function channelBand(left,width,center,rate,channel){const bandwidthHz=25000,lowerHz=channel-bandwidthHz/2,upperHz=channel+bandwidthHz/2;
  return {left:left+width*(.5+(lowerHz-center)/rate),right:left+width*(.5+(upperHz-center)/rate),center:left+width*(.5+(channel-center)/rate),lowerHz,upperHz,bandwidthHz};
 }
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
 function ordinate(value,hi,lo,top,height){return top+height*(hi-value)/(hi-lo);}
 function referenceLevel(levels,previous){let peak=-Infinity;for(let i=0;i<levels.length;i++)if(typeof levels[i]==='number'&&isFinite(levels[i]))peak=Math.max(peak,levels[i]);
  if(!isFinite(peak))return typeof previous==='number'&&isFinite(previous)?previous:-20;
  return typeof previous==='number'&&isFinite(previous)&&peak<=previous-5&&peak>=previous-25?previous:Math.ceil((peak+10)/10)*10;
 }
 return {geometry,frequencyAt,channelBand,columnForBin,columns,average,referenceLevel,ordinate};
});
