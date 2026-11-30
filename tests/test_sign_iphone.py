# SPDX-License-Identifier: AGPL-3.0-or-later
import copy
import datetime as dt
import hashlib
import importlib.util
from pathlib import Path
import struct
import tempfile
import unittest
import zipfile
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('sign_iphone', ROOT / 'scripts/sign_iphone.py')
signer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(signer)

class SigningTests(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 11, 30, tzinfo=dt.timezone.utc)
        self.cert = b'unit-test certificate placeholder; not a real certificate'
        self.fingerprint = hashlib.sha1(self.cert).hexdigest().upper()
        self.profile = {'ExpirationDate': self.now + dt.timedelta(days=6), 'Platform': ['iOS'],
                        'ProvisionedDevices': ['TEST-IPHONE'], 'ApplicationIdentifierPrefix': ['PREFIX1234'],
                        'TeamIdentifier': ['TEAMID1234'], 'DeveloperCertificates': [self.cert],
                        'Entitlements': {'application-identifier': 'PREFIX1234.org.example.*',
                                         'com.apple.developer.team-identifier': 'TEAMID1234',
                                         'get-task-allow': True,
                                         'keychain-access-groups': ['PREFIX1234.*'],
                                         'com.apple.developer.icloud-services': ['CloudKit']}}
    def choose(self, **kwargs):
        return signer.choose_signing(self.profile, 'org.nexusanalyzer.iphone', now=self.now, **kwargs)
    def test_wildcard_bundle_and_minimal_entitlements(self):
        bundle, entitlements, certs = self.choose(requested_bundle='org.example.nexus', device='TEST-IPHONE')
        self.assertEqual(bundle, 'org.example.nexus')
        self.assertEqual(entitlements['application-identifier'], 'PREFIX1234.org.example.nexus')
        self.assertEqual(entitlements['com.apple.developer.team-identifier'], 'TEAMID1234')
        self.assertNotIn('keychain-access-groups', entitlements)
        self.assertNotIn('com.apple.developer.icloud-services', entitlements)
        self.assertEqual(certs, {self.fingerprint})
    def test_explicit_profile_can_change_bundle_without_rebuild(self):
        self.profile['Entitlements']['application-identifier'] = 'PREFIX1234.net.myhome.radio'
        self.assertEqual(self.choose()[0], 'net.myhome.radio')
    def test_global_wildcard_keeps_existing_bundle(self):
        self.profile['Entitlements']['application-identifier'] = 'PREFIX1234.*'
        self.assertEqual(self.choose()[0], 'org.nexusanalyzer.iphone')
    def test_expired_wrong_device_wrong_bundle_and_store_profile_rejected(self):
        for mutation, kwargs in [
            (lambda p:p.update(ExpirationDate=self.now-dt.timedelta(seconds=1)), {}),
            (lambda p:None, {'device':'OTHER-PHONE','requested_bundle':'org.example.nexus'}),
            (lambda p:None, {'requested_bundle':'net.other.nexus'}),
            (lambda p:p.pop('ProvisionedDevices'), {'requested_bundle':'org.example.nexus'}),
            (lambda p:p.update(Platform=['macOS']), {'requested_bundle':'org.example.nexus'})]:
            with self.subTest(kwargs=kwargs):
                saved=copy.deepcopy(self.profile);mutation(self.profile)
                with self.assertRaises(signer.SigningError):self.choose(**kwargs)
                self.profile=saved
    def test_identity_must_be_valid_unique_and_in_the_profile(self):
        listing=' 1) '+self.fingerprint+' "Apple Development: Example (TEAMID1234)"\n'
        self.assertEqual(signer.resolve_identity(self.fingerprint.lower(),{self.fingerprint},listing),self.fingerprint)
        self.assertEqual(signer.resolve_identity('Apple Development: Example (TEAMID1234)',{self.fingerprint},listing),self.fingerprint)
        for selector,certs,text in [('-', {self.fingerprint},listing),('missing',{self.fingerprint},listing),
                                    (self.fingerprint,{'0'*40},listing),
                                    ('Apple Development: Example (TEAMID1234)',{self.fingerprint},listing+' 2) '+'0'*40+' "Apple Development: Example (TEAMID1234)"')]:
            with self.subTest(selector=selector):
                with self.assertRaises(signer.SigningError):signer.resolve_identity(selector,certs,text)
    def test_profile_prefix_is_distinct_from_team_and_must_match(self):
        self.assertEqual(self.choose(requested_bundle='org.example.nexus')[1]['com.apple.developer.team-identifier'],'TEAMID1234')
        self.profile['ApplicationIdentifierPrefix']=['OTHER']
        with self.assertRaises(signer.SigningError):self.choose(requested_bundle='org.example.nexus')
    def test_no_overwrite_or_keychain_access_when_output_exists(self):
        with tempfile.TemporaryDirectory() as folder:
            output=Path(folder)/'existing.ipa';output.write_bytes(b'keep this')
            with patch.object(signer.sys,'platform','darwin'),patch.object(signer,'run') as run:
                with self.assertRaises(signer.SigningError):signer.sign('input.ipa',output,'identity','profile')
                run.assert_not_called()
            self.assertEqual(output.read_bytes(),b'keep this')
    def test_traversal_and_symlink_archives_rejected(self):
        for name,mode in [('Payload/../outside',0o100644),('Payload/App.app/link',0o120777)]:
            with tempfile.TemporaryDirectory() as folder:
                path=Path(folder)/'bad.ipa'
                with zipfile.ZipFile(path,'w') as z:
                    info=zipfile.ZipInfo(name);info.external_attr=mode<<16;z.writestr(info,'outside')
                with zipfile.ZipFile(path) as z:
                    with self.assertRaises(signer.SigningError):signer.archive_members(z)
    def test_fairplay_encrypted_executable_rejected(self):
        commands=struct.pack('<6I',0x32,24,2,0x100000,0x1a0500,0)+struct.pack('<6I',0x2c,24,0,0,1,0)
        binary=struct.pack('<8I',0xfeedfacf,0x0100000c,0,2,2,len(commands),0,0)+commands
        with self.assertRaises(signer.SigningError):signer.macho_info(binary)
    def test_actual_distributed_ipa_is_team_independent(self):
        path=ROOT/'artifacts/NexusAnalyzer-iphone-unsigned.ipa'
        if not path.exists():self.skipTest('Build IPA first')
        report=signer.inspect_ipa(path)
        self.assertFalse(report['fairPlayEncrypted'])
        self.assertFalse(report['embeddedProfile'])
        self.assertFalse(report['personalTeamMetadata'])
        self.assertEqual(report['platform'],'iOS')

if __name__=='__main__':unittest.main()
