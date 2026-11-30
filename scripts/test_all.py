#!/usr/bin/env python3
"""Offline core/UI/Swift checks; no USB or RF access."""
from pathlib import Path
import subprocess,shutil
root=Path(__file__).resolve().parents[1]
def run(args,cwd=root):subprocess.run([str(x) for x in args],cwd=cwd,check=True)
run(['python3','scripts/test_usb_rx.py'])
run(['python3','-m','unittest','discover','-s','tests','-p','test_sign_iphone.py']);
run(['npm','run','build']);run(['npm','test'])
cmake=shutil.which('cmake') or '/opt/homebrew/bin/cmake'
run([cmake,'-S',root,'-B',root/'.build-host','-DCMAKE_BUILD_TYPE=Release'])
run([cmake,'--build',root/'.build-host','-j','4'])
run(['ctest','--test-dir',root/'.build-host','--output-on-failure'])
run(['swift','test'],root/'ios')
