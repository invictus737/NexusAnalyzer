// SPDX-License-Identifier: AGPL-3.0-or-later
// Gaussian digital power measurement. PSD input bins sum to mean complex IQ power.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.NexusRbw=factory();})(typeof window!=='undefined'?window:this,function(){
 const cache={};
 function fft(re,im,inverse){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let len=2;len<=n;len*=2){const a=(inverse?2:-2)*Math.PI/len,cr=Math.cos(a),ci=Math.sin(a);for(let start=0;start<n;start+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){const u=start+j,v=u+len/2,vr=re[v]*wr-im[v]*wi,vi=re[v]*wi+im[v]*wr;re[v]=re[u]-vr;im[v]=im[u]-vi;re[u]+=vr;im[u]+=vi;const t=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=t;}}}
  if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
 }
 function measure(levels,fs,rbw){const n=levels.length;if(!n||(n&(n-1))||!(fs>0)||!(rbw>0)||rbw>fs/4)throw Error('Invalid digital RBW configuration');const key=[n,fs,rbw].join(':');let k=cache[key];if(!k){const re=new Float64Array(n),im=new Float64Array(n);let sum=0;for(let j=0;j<n;j++){const f=Math.min(j,n-j)*fs/n;re[j]=Math.exp(-4*Math.LN2*f*f/(rbw*rbw));sum+=re[j];}fft(re,im,false);k={re,im,enbw:sum*fs/n};for(const old in cache)delete cache[old];cache[key]=k;}
  const re=new Float64Array(n),im=new Float64Array(n);for(let j=0;j<n;j++){if(!Number.isFinite(levels[j]))throw Error('Invalid PSD bin');re[j]=Math.pow(10,levels[j]/10);}fft(re,im,false);for(let j=0;j<n;j++){const a=re[j]*k.re[j]-im[j]*k.im[j];im[j]=re[j]*k.im[j]+im[j]*k.re[j];re[j]=a;}fft(re,im,true);const db=new Float64Array(n);for(let j=0;j<n;j++){db[j]=re[j]>0?10*Math.log(re[j])/Math.LN10:NaN;}return {db,power:re,enbwHz:k.enbw};
 }
 return {measure};
});
