const fs=require('fs'),path=require('path'),babel=require('@babel/core'),acorn=require('acorn');
const root=path.resolve(__dirname,'..'),src=['spectrum.js','rbw_power.js','app.js'].map(name=>fs.readFileSync(path.join(root,'ui/src',name),'utf8')).join('\n');
const output=babel.transformSync(src,{presets:[[require('@babel/preset-env'),{targets:{ie:'11'},modules:false,useBuiltIns:false}]],comments:false,compact:false}).code+'\n';
acorn.parse(output,{ecmaVersion:5});
const file=path.join(root,'ui/app.js'),temp=file+'.'+process.pid+'.tmp';fs.writeFileSync(temp,output);fs.renameSync(temp,file);
console.log('UI compiled and parsed as ES5 for Android 6 WebView.');

// Package only application files. UI/cadre contains exported previews on case-insensitive macOS.
const stage=path.join(root,'.build-resources/ui');fs.mkdirSync(stage,{recursive:true});
for(const name of ['index.html','app.js','i18n.js','style.css','NOTICE.html'])fs.copyFileSync(path.join(root,'ui',name),path.join(stage,name));
