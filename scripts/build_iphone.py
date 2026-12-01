#!/usr/bin/env python3
"""Build unsigned iPhone app/IPA with installed SDK; no signing, install or RF."""
from pathlib import Path
import subprocess,shutil,plistlib,zipfile,re
root=Path(__file__).resolve().parents[1]
subprocess.run(['node',str(root/'tools/build_ui.cjs')],cwd=root,check=True)
def run(cmd):subprocess.run([str(x) for x in cmd],check=True,cwd=root)
cmake=shutil.which('cmake') or '/opt/homebrew/bin/cmake'
run([cmake,'-S',root,'-B',root/'.build-ios','-G','Ninja','-DCMAKE_SYSTEM_NAME=iOS','-DCMAKE_OSX_SYSROOT=iphoneos','-DCMAKE_OSX_ARCHITECTURES=arm64','-DCMAKE_OSX_DEPLOYMENT_TARGET=16.0','-DCMAKE_BUILD_TYPE=Release'])
run([cmake,'--build',root/'.build-ios','-j','4'])
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
build=root/'.build-swift';build.mkdir(exist_ok=True)
common=['xcrun','swiftc','-swift-version','5','-O','-target','arm64-apple-ios16.0','-sdk',sdk]
run(common+['-emit-module','-emit-library','-static','-module-name','NexusUSBNetwork','-emit-module-path',build/'NexusUSBNetwork.swiftmodule','-o',build/'libNexusUSBNetwork.a']+sorted((root/'ios/Sources/NexusUSBNetwork').glob('*.swift')))
app=root/'artifacts/iphone/Payload/NexusAnalyzer.app';app.mkdir(parents=True,exist_ok=True)
run(common+['-parse-as-library','-I',build,'-I',root/'native','-import-objc-header',root/'ios/App/Bridge.h']+sorted((root/'ios/App').glob('*.swift'))+[build/'libNexusUSBNetwork.a',root/'.build-ios/libnexus_analyzer.a','-Xlinker','-lc++','-framework','AVFoundation','-framework','WebKit','-framework','UIKit','-o',app/'NexusAnalyzer'])
shutil.rmtree(app/'ui',ignore_errors=True)
shutil.copytree(root/'.build-resources/ui',app/'ui')
run(['xcrun','swift',root/'scripts/render_icon.swift',app])
project_settings=(root/'ios/project.yml').read_text()
def project_version(name):
 match=re.search(r"(?m)^\s*"+name+r": '([0-9.]+)'$",project_settings)
 if not match:raise ValueError('Missing '+name+' in ios/project.yml')
 return match.group(1)
info={'CFBundleIcons':{'CFBundlePrimaryIcon':{'CFBundleIconFiles':['AppIcon60x60'],'UIPrerenderedIcon':False}},'CFBundleExecutable':'NexusAnalyzer','CFBundleIdentifier':'org.nexusanalyzer.iphone','CFBundleName':'NexusAnalyzer','CFBundleDisplayName':'Nexus Analyzer','CFBundlePackageType':'APPL','CFBundleSupportedPlatforms':['iPhoneOS'],'CFBundleShortVersionString':project_version('MARKETING_VERSION'),'CFBundleVersion':project_version('CURRENT_PROJECT_VERSION'),'MinimumOSVersion':'16.0','UIDeviceFamily':[1],'LSRequiresIPhoneOS':True,'UIRequiredDeviceCapabilities':['arm64'],'NSLocalNetworkUsageDescription':'Receive IQ and control NexusSDR connected locally through USB Ethernet.','UILaunchScreen':{},'UISupportedInterfaceOrientations':['UIInterfaceOrientationPortrait'],'UIApplicationSceneManifest':{'UIApplicationSupportsMultipleScenes':False,'UISceneConfigurations':{}}}
(app/'Info.plist').write_bytes(plistlib.dumps(info))
ipa=root/'artifacts/NexusAnalyzer-iphone-unsigned.ipa'
with zipfile.ZipFile(ipa,'w',zipfile.ZIP_DEFLATED) as z:
 # Package only this build's declared resources, even when reusing a build directory.
 members=['NexusAnalyzer','Info.plist','AppIcon60x60@2x.png','AppIcon60x60@3x.png','AppIcon1024.png']
 members.extend('ui/'+name for name in ['index.html','app.js','i18n.js','style.css','NOTICE.html'])
 for name in members:
  z.write(app/name,'Payload/NexusAnalyzer.app/'+name)
print('UNSIGNED artifact:',ipa,'— requires developer signing/provisioning before install.')

run(['python3',root/'scripts/package_iphone_signing.py'])
