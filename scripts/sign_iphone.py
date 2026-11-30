#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Sign Nexus Analyzer locally with the recipient's own Apple identity/profile.
Standard library only. No networking, credential import, registration or install.
"""
from __future__ import annotations
import argparse
import datetime as dt
import fnmatch
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import plistlib
import re
import shutil
import stat
import struct
import subprocess
import sys
import tempfile
import zipfile

class SigningError(ValueError):
    pass

def require(condition, message):
    if not condition:
        raise SigningError(message)

def run(command, description):
    result = subprocess.run([str(x) for x in command], capture_output=True)
    if result.returncode:
        raise SigningError(description + ' failed. Check the selected identity, profile and local signing tools.')
    return result.stdout

def archive_members(archive):
    members = archive.infolist()
    require(len(members) <= 10000, 'Too many files in IPA.')
    total = 0
    seen = set()
    for entry in members:
        path = PurePosixPath(entry.filename)
        require(not path.is_absolute() and '..' not in path.parts and '\\' not in entry.filename,
                'Unsafe IPA path.')
        require(path.parts and path.parts[0] == 'Payload', 'Only a standard Payload/ IPA is supported.')
        require(entry.filename not in seen, 'Duplicate IPA entry.')
        seen.add(entry.filename)
        require(not stat.S_ISLNK(entry.external_attr >> 16), 'Symlinks are not supported by this package.')
        require(not entry.flag_bits & 1, 'Encrypted ZIP entries are unsupported.')
        total += entry.file_size
        require(total <= 256 * 1024 * 1024 and entry.file_size <= 64 * 1024 * 1024,
                'IPA exceeds the supported size.')
    return members

def macho_info(data):
    require(len(data) >= 32 and data[:4] == b'\xcf\xfa\xed\xfe', 'Expected a thin ARM64 Mach-O executable.')
    _, cpu, _, filetype, count, size, _, _ = struct.unpack_from('<8I', data)
    require(cpu == 0x0100000c and filetype == 2, 'Expected an ARM64 iPhone executable.')
    end = 32 + size
    require(end <= len(data), 'Truncated Mach-O load commands.')
    cursor, encrypted, ios, signature = 32, False, False, False
    for _ in range(count):
        require(cursor + 8 <= end, 'Truncated Mach-O command.')
        command, length = struct.unpack_from('<II', data, cursor)
        require(length >= 8 and cursor + length <= end, 'Malformed Mach-O command.')
        if command in (0x21, 0x2c):
            require(length >= 20, 'Malformed encryption command.')
            encrypted |= struct.unpack_from('<I', data, cursor + 16)[0] != 0
        if command == 0x32:
            require(length >= 24, 'Malformed platform command.')
            ios |= struct.unpack_from('<I', data, cursor + 8)[0] == 2
        elif command == 0x25:
            ios = True
        signature |= command == 0x1d
        cursor += length
    require(cursor == end, 'Invalid Mach-O command table size.')
    require(ios, 'The executable is not built for iOS devices.')
    require(not encrypted, 'FairPlay-encrypted executables cannot be signed by this helper.')
    return {'architecture': 'arm64', 'platform': 'iOS', 'fairPlayEncrypted': False,
            'embeddedSignatureCommand': signature}

def inspect_ipa(ipa):
    with zipfile.ZipFile(ipa) as archive:
        members = archive_members(archive)
        applications = {PurePosixPath(x.filename).parts[1] for x in members
                        if len(PurePosixPath(x.filename).parts) > 1}
        require(len(applications) == 1, 'Expected one application under Payload/.')
        app_name = next(iter(applications))
        require(app_name.endswith('.app'), 'Expected an .app bundle.')
        base = 'Payload/' + app_name + '/'
        names = {x.filename for x in members}
        require(base + 'Info.plist' in names, 'Info.plist is missing.')
        info = plistlib.loads(archive.read(base + 'Info.plist'))
        executable = info.get('CFBundleExecutable')
        require(executable == 'NexusAnalyzer', 'This helper supports Nexus Analyzer packages only.')
        require(info.get('CFBundlePackageType') == 'APPL', 'Expected an iOS application bundle.')
        require(base + executable in names, 'The main executable is missing.')
        require(not any('/Frameworks/' in n or '/PlugIns/' in n or n.endswith('.dylib') for n in names),
                'Nested executable bundles require a different signing workflow.')
        binary = macho_info(archive.read(base + executable))
        profile = base + 'embedded.mobileprovision' in names
        team_keys = [k for k in ('TeamIdentifier', 'DEVELOPMENT_TEAM', 'ApplicationIdentifierPrefix') if k in info]
        return dict(binary, appDirectory=app_name, bundleIdentifier=info.get('CFBundleIdentifier'),
                    minimumOS=info.get('MinimumOSVersion'), embeddedProfile=profile,
                    personalTeamMetadata=team_keys, sha256=hashlib.sha256(Path(ipa).read_bytes()).hexdigest())

def choose_signing(profile, original_bundle, requested_bundle=None, device=None, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    expiry = profile.get('ExpirationDate')
    require(isinstance(expiry, dt.datetime), 'Profile has no valid expiration date.')
    expiry = expiry.replace(tzinfo=dt.timezone.utc) if expiry.tzinfo is None else expiry
    require(expiry > now, 'Provisioning profile has expired.')
    require('iOS' in profile.get('Platform', []), 'Select an iOS provisioning profile.')
    devices = profile.get('ProvisionedDevices', [])
    all_devices = profile.get('ProvisionsAllDevices') is True
    require(bool(devices) or all_devices,
            'This profile does not authorize direct device installation. Use development or ad hoc provisioning.')
    if device and not all_devices:
        require(device in devices, 'The selected device is not included in this provisioning profile.')
    allowed = profile.get('Entitlements', {})
    application = allowed.get('application-identifier', '')
    require(isinstance(application, str) and '.' in application, 'Profile has no usable application identifier.')
    prefix, pattern = application.split('.', 1)
    require(prefix in profile.get('ApplicationIdentifierPrefix', []), 'Profile App ID prefix is inconsistent.')
    teams = profile.get('TeamIdentifier', [])
    team = allowed.get('com.apple.developer.team-identifier')
    require(isinstance(team, str) and team in teams, 'Profile team identifier is inconsistent.')
    bundle = requested_bundle or (pattern if '*' not in pattern else original_bundle)
    require(isinstance(bundle, str) and re.fullmatch(r'[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+', bundle),
            'Provide a valid reverse-DNS bundle identifier.')
    require('*' not in pattern or pattern.endswith('.*') or pattern == '*', 'Unsupported App ID wildcard.')
    require(fnmatch.fnmatchcase(bundle, pattern), 'Bundle identifier does not match the selected provisioning profile.')
    certs = profile.get('DeveloperCertificates', [])
    require(certs and all(isinstance(c, bytes) for c in certs), 'The profile does not contain signing certificates.')
    # Claim only the basic entitlements needed by this app. Do not copy wildcard
    # keychain groups, app groups, push, iCloud or other optional profile capabilities.
    entitlements = {'application-identifier': prefix + '.' + bundle,
                    'com.apple.developer.team-identifier': team}
    if 'get-task-allow' in allowed:
        require(isinstance(allowed['get-task-allow'], bool), 'Invalid get-task-allow entitlement.')
        entitlements['get-task-allow'] = allowed['get-task-allow']
    return bundle, entitlements, {hashlib.sha1(c).hexdigest().upper() for c in certs}

def resolve_identity(selector, authorized, identity_output):
    require(selector != '-', 'Select an Apple signing identity, not ad hoc signing.')
    identities = re.findall(r'\b([0-9A-Fa-f]{40})\s+"([^"\r\n]+)"', identity_output)
    matches = {digest.upper() for digest, name in identities
               if selector.upper() == digest.upper() or selector == name}
    require(len(matches) == 1, 'Signing identity is missing or ambiguous. Use its exact SHA-1 identifier.')
    selected = next(iter(matches))
    require(selected in authorized, 'The selected certificate is not authorized by the provisioning profile.')
    return selected

def extract(ipa, destination):
    with zipfile.ZipFile(ipa) as archive:
        for entry in archive_members(archive):
            target = destination.joinpath(*PurePosixPath(entry.filename).parts)
            if entry.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(entry) as source, target.open('wb') as output:
                    shutil.copyfileobj(source, output)
                target.chmod((entry.external_attr >> 16) & 0o777 or 0o644)

def sign(ipa, output, identity, profile_path, bundle_id=None, device=None):
    require(sys.platform == 'darwin', 'The included signing helper requires macOS and Apple codesign tools.')
    ipa, output = Path(ipa).resolve(), Path(output).resolve()
    require(not output.exists() and ipa != output, 'Choose a new output IPA; existing files are not overwritten.')
    audit = inspect_ipa(ipa)
    raw = run(['/usr/bin/security', 'cms', '-D', '-i', profile_path], 'Provisioning profile decode')
    profile = plistlib.loads(raw)
    bundle, entitlements, certs = choose_signing(profile, audit['bundleIdentifier'], bundle_id, device)
    identities = run(['/usr/bin/security', 'find-identity', '-v', '-p', 'codesigning'], 'Local identity lookup')
    identity_hash = resolve_identity(identity, certs, identities.decode())
    with tempfile.TemporaryDirectory(prefix='nexus-personal-signing-') as folder:
        root = Path(folder)
        extract(ipa, root)
        app = root / 'Payload' / audit['appDirectory']
        for item in [app / '_CodeSignature', app / 'embedded.mobileprovision']:
            if item.is_dir():
                shutil.rmtree(item)
            elif item.exists():
                item.unlink()
        info_path = app / 'Info.plist'
        info = plistlib.loads(info_path.read_bytes())
        info['CFBundleIdentifier'] = bundle
        info['CFBundleSupportedPlatforms'] = ['iPhoneOS']
        for key in ('TeamIdentifier', 'DEVELOPMENT_TEAM', 'ApplicationIdentifierPrefix'):
            info.pop(key, None)
        info_path.write_bytes(plistlib.dumps(info))
        executable = app / info['CFBundleExecutable']
        executable.chmod(0o755)
        shutil.copyfile(profile_path, app / 'embedded.mobileprovision')
        entitlements_file = root / 'signing-entitlements.plist'
        entitlements_file.write_bytes(plistlib.dumps(entitlements))
        run(['/usr/bin/codesign', '--force', '--sign', identity_hash, '--generate-entitlement-der',
             '--entitlements', entitlements_file, '--timestamp=none', app], 'App signing')
        run(['/usr/bin/codesign', '--verify', '--strict', '--verbose=2', app], 'Signature verification')
        actual = plistlib.loads(run(['/usr/bin/codesign', '--display', '--entitlements', '-', '--xml', app],
                                    'Signed entitlement verification'))
        require(actual == entitlements, 'Signed entitlements do not match the requested profile-derived values.')
        output.parent.mkdir(parents=True, exist_ok=True)
        handle, temporary = tempfile.mkstemp(prefix='.nexus-signed-', suffix='.ipa', dir=output.parent)
        os.close(handle)
        temporary = Path(temporary)
        try:
            with zipfile.ZipFile(temporary, 'w', zipfile.ZIP_DEFLATED) as archive:
                for file in sorted((root / 'Payload').rglob('*')):
                    if file.is_file():
                        archive.write(file, file.relative_to(root))
            os.link(temporary, output)  # atomic publication; never overwrite another file
        finally:
            temporary.unlink(missing_ok=True)
    print('Signed IPA:', output)
    print('Bundle ID:', bundle)
    print('Signature verified. Device installation and profile acceptance still require a device check.')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ipa', type=Path)
    parser.add_argument('--inspect-only', action='store_true', help='Inspect without accessing a keychain or certificate.')
    parser.add_argument('--identity', help='Exact local Apple identity name or SHA-1 fingerprint.')
    parser.add_argument('--profile', type=Path, help='Your matching .mobileprovision file.')
    parser.add_argument('--bundle-id', help='Your bundle ID; defaults to the explicit profile ID or the current IPA ID.')
    parser.add_argument('--device-udid', help='Optionally verify that your iPhone is included in the profile.')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.inspect_only:
        print(json.dumps(inspect_ipa(args.ipa), indent=2))
        return
    require(args.identity and args.profile and args.output, 'Signing requires --identity, --profile and --output.')
    sign(args.ipa, args.output, args.identity, args.profile, args.bundle_id, args.device_udid)

if __name__ == '__main__':
    try:
        main()
    except (SigningError, OSError, zipfile.BadZipFile, plistlib.InvalidFileException) as error:
        print('Error:', error, file=sys.stderr)
        sys.exit(1)
