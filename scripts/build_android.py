#!/usr/bin/env python3
"""Build a debug APK or sign a release with a project-specific external key."""
from pathlib import Path
import argparse
import hashlib
import os
import shutil
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--release', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
env = os.environ.copy()
sdk = Path(env.get('ANDROID_HOME', Path.home() / 'Library/Android/sdk'))
env['ANDROID_HOME'] = str(sdk)
if not env.get('JAVA_HOME'):
    env['JAVA_HOME'] = subprocess.check_output(['/usr/libexec/java_home', '-v', '17'], text=True).strip()
variant = 'release' if args.release else 'debug'
if args.release:
    key = Path(env['NEXUS_ANALYZER_KEYSTORE']).resolve(strict=True)
    password = Path(env['NEXUS_ANALYZER_PASSWORD_FILE']).resolve(strict=True)
    alias = env.get('NEXUS_ANALYZER_KEY_ALIAS', 'nexusanalyzer')
subprocess.run(['node', 'tools/build_ui.cjs'], cwd=root, check=True)
(root / 'android/local.properties').write_text('sdk.dir=' + str(sdk) + '\n')
subprocess.run([str(root / 'android/gradlew'), '--no-daemon', ':app:assemble' + variant.title(),
                ':app:lint' + variant.title()], cwd=root / 'android', env=env, check=True)
out = root / 'artifacts' / ('NexusAnalyzer-android-' + variant + '.apk')
out.parent.mkdir(exist_ok=True)
outputs = root / 'android/app/build/outputs/apk' / variant
if args.release:
    signer = str(sdk / 'build-tools/35.0.0/apksigner')
    subprocess.run([signer, 'sign', '--ks', str(key), '--ks-key-alias', alias,
                    '--ks-pass', 'file:' + str(password), '--v4-signing-enabled', 'false',
                    '--out', str(out), str(outputs / 'app-release-unsigned.apk')], env=env, check=True)
    subprocess.run([signer, 'verify', '--verbose', str(out)], env=env, check=True)
else:
    shutil.copy2(outputs / 'app-debug.apk', out)
print(out, hashlib.sha256(out.read_bytes()).hexdigest())
