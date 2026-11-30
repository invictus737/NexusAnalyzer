#!/usr/bin/env python3
"""Build Android APK (API 23+, ARMv7/ARM64). No device install or RF operation."""
from pathlib import Path
import os,subprocess,shutil,hashlib,json
root=Path(__file__).resolve().parents[1]
subprocess.run(['node',str(root/'tools/build_ui.cjs')],cwd=root,check=True)
env=os.environ.copy()
sdk=Path(env.get('ANDROID_HOME',Path.home()/'Library/Android/sdk'))
env['ANDROID_HOME']=str(sdk)
if not env.get('JAVA_HOME'):env['JAVA_HOME']=subprocess.check_output(['/usr/libexec/java_home','-v','17'],text=True).strip()
(root/'android/local.properties').write_text('sdk.dir='+str(sdk)+'\n')
subprocess.run([str(root/'android/gradlew'),'--no-daemon',':app:assembleDebug',':app:lintDebug'],cwd=root/'android',env=env,check=True)
out=root/'artifacts';out.mkdir(exist_ok=True)
shutil.copy2(root/'android/app/build/outputs/apk/debug/app-debug.apk',out/'NexusAnalyzer-android-debug.apk')
p=out/'NexusAnalyzer-android-debug.apk'
print(p,hashlib.sha256(p.read_bytes()).hexdigest())
