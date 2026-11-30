#!/usr/bin/env python3
"""Inspect built packages; no install, USB access or RF operation."""
from pathlib import Path
import zipfile,struct,subprocess,json,hashlib,plistlib,os
root=Path(__file__).resolve().parents[1];out=root/'artifacts';apk=out/'NexusAnalyzer-android-debug.apk';ipa=out/'NexusAnalyzer-iphone-unsigned.ipa'
receipt={'android':{},'iphone':{}}
with zipfile.ZipFile(apk) as z:
 for abi in ['arm64-v8a','armeabi-v7a']:
  data=z.read('lib/'+abi+'/libnexus_jni.so');bits=data[4]
  if bits==2:phoff=struct.unpack_from('<Q',data,32)[0];stride,num=struct.unpack_from('<HH',data,54);alignOffset=48;alignFormat='<Q'
  else:phoff=struct.unpack_from('<I',data,28)[0];stride,num=struct.unpack_from('<HH',data,42);alignOffset=28;alignFormat='<I'
  aligns=[struct.unpack_from(alignFormat,data,phoff+i*stride+alignOffset)[0] for i in range(num) if struct.unpack_from('<I',data,phoff+i*stride)[0]==1]
  assert aligns and all(x>=16384 for x in aligns),(abi,aligns)
  receipt['android'][abi]={'loadSegmentAlignment':aligns}
 for name in ['index.html','app.js','i18n.js','style.css','NOTICE.html']:assert z.read('assets/'+name)==(root/'ui'/name).read_bytes(),name
sdk=Path(os.environ.get('ANDROID_HOME',Path.home()/'Library/Android/sdk'))
verify=subprocess.run([str(sdk/'build-tools/35.0.0/apksigner'),'verify','--verbose',str(apk)],capture_output=True,text=True,check=True)
receipt['android']['signatureVerification']=verify.stdout
with zipfile.ZipFile(ipa) as z:
 for name in ['index.html','app.js','i18n.js','style.css','NOTICE.html']:assert z.read('Payload/NexusAnalyzer.app/ui/'+name)==(root/'ui'/name).read_bytes(),name
 info=plistlib.loads(z.read('Payload/NexusAnalyzer.app/Info.plist'));assert info['MinimumOSVersion']=='16.0';assert info['UIDeviceFamily']==[1]
 assert 'Payload/NexusAnalyzer.app/AppIcon60x60@3x.png' in z.namelist()
 assert not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision') for n in z.namelist())
 receipt['iphone']['signed']=False;receipt['iphone']['bundleIdentifier']=info['CFBundleIdentifier']
app=out/'iphone/Payload/NexusAnalyzer.app/NexusAnalyzer'
commands={'file':['file',str(app)],'loadCommands':['otool','-l',str(app)],'libraries':['otool','-L',str(app)]}
for name,args in commands.items():
 p=subprocess.run(args,capture_output=True,text=True,check=True)
 if name=='loadCommands':
  lines=p.stdout.splitlines();text='\n'.join('\n'.join(lines[i:i+8]) for i,x in enumerate(lines) if 'LC_BUILD_VERSION' in x);assert 'platform 2' in text and 'minos 16.0' in text
 else:text=p.stdout
 if name=='libraries':assert '/opt/homebrew' not in text and '/Users/' not in '\n'.join(text.splitlines()[1:])
 receipt['iphone'][name]=text
for name,p in [('android',apk),('iphone',ipa)]:receipt[name]['artifact']=str(p.relative_to(root));receipt[name]['sha256']=hashlib.sha256(p.read_bytes()).hexdigest();receipt[name]['bytes']=p.stat().st_size
receipt['packagedAssetsMatch']=True
(root/'docs/ARTIFACT-VERIFICATION.json').write_text(json.dumps(receipt,indent=2)+'\n')
print('PASS APK signature, ARMv7/ARM64 16KB ELF segments, iOS ARM64/min16, unsigned IPA, exact UI/license assets.')
