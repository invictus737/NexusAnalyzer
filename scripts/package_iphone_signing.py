#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Package a certificate-free IPA and portable local-signing instructions."""
from pathlib import Path
import hashlib
import json
import shutil
import zipfile
from sign_iphone import inspect_ipa

root=Path(__file__).resolve().parents[1]
artifacts=root/'artifacts';unsigned=artifacts/'NexusAnalyzer-iphone-unsigned.ipa'
audit=inspect_ipa(unsigned)
if audit['embeddedProfile'] or audit['personalTeamMetadata'] or audit['embeddedSignatureCommand']:
    raise SystemExit('Refusing to distribute an IPA containing an embedded signing identity/profile/signature.')
resignable=artifacts/'NexusAnalyzer-iphone-resignable.ipa'
shutil.copyfile(unsigned,resignable)
folder=artifacts/'iphone-personal-signing';folder.mkdir(exist_ok=True)
shutil.copyfile(resignable,folder/'NexusAnalyzer.ipa')
shutil.copyfile(root/'scripts/sign_iphone.py',folder/'sign_iphone.py')
shutil.copyfile(root/'docs/IPHONE-PERSONAL-SIGNING.md',folder/'README.md')
(folder/'unsigned-audit.json').write_text(json.dumps(audit,indent=2)+'\n')
names=['NexusAnalyzer.ipa','sign_iphone.py','README.md','unsigned-audit.json']
(folder/'SHA256SUMS').write_text(''.join(hashlib.sha256((folder/name).read_bytes()).hexdigest()+'  '+name+'\n' for name in names))
kit=artifacts/'NexusAnalyzer-iphone-personal-signing-kit.zip'
with zipfile.ZipFile(kit,'w',zipfile.ZIP_DEFLATED) as archive:
    for name in names+['SHA256SUMS']:archive.write(folder/name,'NexusAnalyzer-personal-signing/'+name)
report={'ipa':str(resignable.relative_to(root)),'ipaSha256':hashlib.sha256(resignable.read_bytes()).hexdigest(),
        'signingKit':str(kit.relative_to(root)),'kitSha256':hashlib.sha256(kit.read_bytes()).hexdigest(),
        'certificateIncluded':False,'provisioningProfileIncluded':False,'personalTeamIncluded':False,
        'fairPlayEncrypted':False,'source':'Same compiled application as the unsigned IPA; no personal signing credentials used.',
        'actualPersonalCertificateSigning':'Requires recipient certificate/private key/profile; not performed by packaging.'}
(root/'docs/IPHONE-SIGNING-VERIFICATION.json').write_text(json.dumps(report,indent=2)+'\n')
print('Resignable IPA:',resignable)
print('Personal signing kit:',kit)
