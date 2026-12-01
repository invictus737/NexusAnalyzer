#!/usr/bin/env python3
"""Render the actual shared UI with labeled synthetic data; never opens SDR hardware."""
from pathlib import Path
import subprocess,json,html
root=Path(__file__).resolve().parents[1];output=root/'ui/cadre';build=root/'.local/preview-render';build.mkdir(parents=True,exist_ok=True)
def run(args):subprocess.run([str(x) for x in args],cwd=root,check=True)
run(['npm','run','build'])
run(['xcrun','swiftc',root/'tools/render_previews.swift','-o',build/'renderer','-framework','AppKit','-framework','WebKit'])
run([build/'renderer',root,output])
run(['python3',root/'tools/build_preview_gallery.py'])

run(['xcrun','swift',root/'tools/preview_contact_sheet.swift',output])
