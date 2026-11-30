from pathlib import Path
import json,html
root=Path(__file__).resolve().parents[1];out=root/'UI/cadre'
manifest=json.loads((out/'manifest.json').read_text())
labels={'spectrum':'RF spectrum','tetra':'TETRA analyzer','tracer':'MAC / L3 Tracer','settings':'Settings / language','about':'About / credits'}
body=[]
for platform,folder in [('iOS','ios'),('Android','android')]:
 body.append('<section><h2>'+platform+'</h2>')
 for orientation in ['landscape','portret']:
  body.append('<h3>'+('Landscape' if orientation=='landscape' else 'Portrait')+'</h3><div class="grid '+orientation+'">')
  for shot in manifest:
   if shot['platform']!=platform or shot['orientation']!=orientation:continue
   file=html.escape(shot['file']);body.append('<figure><a href="'+file+'"><img loading="lazy" src="'+file+'" alt="'+labels[shot['screen']]+'"></a><figcaption>'+labels[shot['screen']]+' · '+str(shot['viewport'][0])+' × '+str(shot['viewport'][1])+'</figcaption></figure>')
  body.append('</div>')
 body.append('</section>')
page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nexus Analyzer — UI frames</title><style>*{box-sizing:border-box}body{margin:0;padding:28px;background:#b8c8ce;color:#071722;font:14px Arial}header{border-bottom:4px solid #26a7cf;padding-bottom:18px}h1{margin:0 0 9px;font-size:26px}p{line-height:1.7;color:#254c5e;max-width:900px}h2{margin-top:35px;border-bottom:1px solid #738f9d;padding-bottom:10px}h3{color:#2c596d;font-size:14px;text-transform:uppercase;letter-spacing:1px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.grid.portret{grid-template-columns:repeat(3,minmax(0,1fr))}figure{margin:0;background:#dce7eb;border:1px solid #708d9b;padding:7px}img{display:block;width:100%;height:auto}figcaption{padding:10px 2px;font-size:12px;color:#315366}a{color:#0b638d}@media(max-width:750px){body{padding:15px}.grid,.grid.portret{grid-template-columns:1fr 1fr}}@media(max-width:520px){.grid{grid-template-columns:1fr}}</style><header><h1>NEXUS ANALYZER / UI FRAMES</h1><p>Actual application HTML/CSS, rendered locally with <strong>synthetic preview data</strong>. These are shared UI previews at iPhone and Android phone sizes, not screenshots from physical devices. English is the default; Romanian is available under Settings → Language.</p><p>Author: <strong>Chris YO3TCO</strong> · Credits: <a href="https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer">Dennis DB2OE</a></p><p>Steel / cyan palette referenced from archived NexusBS 1.x; yellow spectrum trace and instrument-style controls. Click a frame for the full PNG.</p></header>'''+''.join(body)+'</html>'
(out/'index.html').write_text(page)
(root/'UI/PREVIEWS.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=cadre/index.html"><title>Nexus Analyzer UI</title><a href="cadre/index.html">Open the UI frame gallery</a></html>')
(out/'README.txt').write_text('Nexus Analyzer UI previews\n20 PNG frames: iOS and Android, portrait and landscape, five screens.\nOpen index.html for the gallery.\nAll reception data shown is synthetic. The shared UI is rendered by macOS WKWebView.\nThese are not physical-device screenshots.\nRegenerate: python3 scripts/export_ui_previews.py\nOn this case-insensitive macOS volume, UI/ and ui/ resolve to the same directory.\nOnly whitelisted application files are packaged; exported frames are excluded from APK/IPA.\n')
print('Gallery:',out/'index.html')
