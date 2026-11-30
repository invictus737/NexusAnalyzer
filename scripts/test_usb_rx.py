#!/usr/bin/env python3
"""Host USB-controller model tests against the real Android pipeline; never accesses hardware."""
from pathlib import Path
import os,subprocess,tempfile,shutil,sys,json
root=Path(__file__).resolve().parents[1]
sdk=Path(os.environ.get('ANDROID_HOME',Path.home()/'Library/Android/sdk'))
android=sdk/'platforms/android-35/android.jar'
java_home=os.environ.get('JAVA_HOME')
if not java_home and sys.platform=='darwin':java_home=subprocess.check_output(['/usr/libexec/java_home','-v','17'],text=True).strip()
def tool(name):return str(Path(java_home)/'bin'/name) if java_home else name
src=root/'android/app/src/main/java/org/nexusanalyzer'
with tempfile.TemporaryDirectory(prefix='nexus-usb-test-') as output:
 subprocess.run([tool('javac'),'-source','8','-target','8','-cp',str(android),'-d',output,str(src/'UsbRxPipeline.java'),str(src/'UsbRxPump.java'),str(src/'RxSnapshot.java'),str(root/'tests/java/org/nexusanalyzer/UsbRxTest.java')],check=True)
 core={'spectrum':[-12.312345678901,-150.5],'trace':[{'text':'<script>"\\\n· Σ'}],'unknownFutureField':{'value':123}}
 result=subprocess.check_output([tool('java'),'-cp',output+os.pathsep+str(android),'org.nexusanalyzer.UsbRxTest',json.dumps(core)],text=True)
 line=next(x for x in result.splitlines() if x.startswith('SNAPSHOT_JSON:'))
 actual=json.loads(line.split(':',1)[1]);expected=dict(core)
 expected.update(state='NexusSDR USB · RX',running=True,gainDb=36,ppm=0,usbQueueChunks=3,usbQueueHighWater=7,usbBytesReceived=65536)
 assert actual==expected,(actual,expected)
 print('\n'.join(x for x in result.splitlines() if not x.startswith('SNAPSHOT_JSON:')))
 print('PASS snapshot JSON: native arrays, escaped trace text and unknown fields preserved with scalar metadata.')
