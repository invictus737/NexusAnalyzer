# Sign Nexus Analyzer at home

The distributable `NexusAnalyzer-iphone-resignable.ipa` is a standard, unencrypted iOS ARM64 IPA. It has no embedded provisioning profile, personal Team ID, certificate, private key, device list or restricted app capabilities. It is not tied to Chris YO3TCO's developer account.

Each recipient signs their own copy locally with their own Apple signing certificate **and its private key**, plus a matching provisioning profile authorizing their iPhone. A `.cer` file alone is not a signing identity. Nothing needs to be sent back to the author. The supplied helper does not access the network, import credentials, register devices or install the app.

## macOS signing helper

The signing kit contains the IPA, this guide, `sign_iphone.py` and the unsigned audit. Only Python3 and Apple's local `security`/`codesign` tools are needed; the recipient does not need to rebuild the Rust/C++/Swift project.

1. Install your Apple signing identity and private key into your own Keychain. If you have a `.p12`, import it locally through Keychain Access; the helper does not take passwords on its command line.
2. Obtain your own development or ad hoc `.mobileprovision` profile. It must authorize your certificate, a suitable bundle identifier and the iPhone on which you intend to install. Xcode can manage development provisioning for a Personal Team.
3. Find your local signing identity, then sign:

```sh
security find-identity -v -p codesigning

python3 sign_iphone.py NexusAnalyzer.ipa \
  --identity "YOUR_CERTIFICATE_SHA1_FROM_THE_PREVIOUS_COMMAND" \
  --profile "/path/to/your.mobileprovision" \
  --bundle-id "org.yourname.nexusanalyzer" \
  --output "NexusAnalyzer-personally-signed.ipa"
```

Use the bundle identifier authorized by **your** profile. With an explicit App ID, `--bundle-id` may be omitted and the helper uses that profile's bundle ID. With a wildcard profile, choose an identifier matching its prefix. No application rebuild is needed for this change.

Optionally pass `--device-udid "YOUR_IPHONE_UDID"` to check that specific device against the profile. The helper checks expiration, platform, App ID, Team ID and whether your selected Keychain certificate is one of the profile's authorized certificates. It constructs minimal concrete entitlements from that profile, embeds it, signs with DER entitlements, verifies the result and writes a new IPA. It never overwrites an existing file. The original unsigned IPA remains unchanged.

The helper supports this single-app Nexus Analyzer package, with static native libraries and no extensions. It does not claim to be a general-purpose re-signing tool for arbitrary IPAs.

## Other local signing tools

The IPA is standard and can be supplied to a local IPA signing tool supporting your operating system and Apple identity/profile. The provided Python signing helper itself runs on macOS. Tool-specific certificate import, provisioning and installation remain the recipient's responsibility; no signing service, subscription or central author account is required by this application.

## Inspect without certificates

```sh
python3 sign_iphone.py NexusAnalyzer.ipa --inspect-only
```

This checks archive layout, iOS/ARM64 Mach-O, encryption flags and the absence/presence of an embedded profile and team metadata, without accessing Keychain. It is not an Apple certificate or device-install validation.

## Apple account limits

The IPA does not remove Apple's signing/provisioning rules. For a free Personal Team, Apple currently documents provisioning expiration after7days and limits on apps/devices/App IDs. Paid-program profiles have their own type, device and expiry requirements. An App Store distribution profile is not a direct-device-install profile. Device installation, Developer Mode where required and successful app launch must still be checked by the recipient.

## Verification status

The unsigned IPA and archive structure have been audited. Automated tests cover profile matching, explicit/wildcard bundle IDs, distinct App ID prefixes and Team IDs, expiration, device membership, certificate matching, safe extraction and refusal to overwrite files. Local Apple signing tooling is checked with an explicitly non-installable ad hoc test copy; no user's Apple certificate/private key is used by project checks. Actual personal-certificate signing and installation require the recipient's own valid credentials/profile/device and are not claimed as tested here.

Sources:

- [Apple: provisioning profiles and their certificate/App ID/device/expiry constraints](https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles).
- [Apple: development provisioning profiles](https://developer.apple.com/help/account/provisioning-profiles/create-a-development-provisioning-profile/).
- [Apple: Personal Team and free account limits](https://developer.apple.com/help/account/basics/about-your-developer-account/).
- [Apple: current code-signature format and DER entitlements](https://developer.apple.com/documentation/xcode/using-the-latest-code-signature-format).
