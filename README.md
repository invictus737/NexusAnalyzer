# Nexus Analyzer

**Author: Chris YO3TCO** · Credits: [Dennis DB2OE — SDR++ Air Interface Analyzer](https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer)

A local, receive-only NexusSDR companion for Android and iPhone: spectrum/waterfall, TETRA analyzer, TETRA MAC/L3 Tracer from IQ, and unencrypted TETRA audio. English is the default language; Romanian is available in Settings → Language. Portrait and landscape layouts are included.

> Experimental test release. Android and iPhone applications are compiled and checked locally; Android installation, RX, clear speaker audio and slot indications were confirmed on Samsung XCover5. iPhone hardware operation remains unvalidated. Firmware is not included.

![Landscape overview](images/overview.png)

All published images are **synthetic UI previews**, not physical-device RF captures.

## Slot occupancy and spectrum units in v0.1.6

The four downlink slots are visible across Spectrum, TETRA and Tracer. **FREE** is green, **BUSY traffic** amber and **BUSY control** cyan, with MCCH/CCH identified separately. Missing, expired, reserved or unsynchronized allocation is **UNKNOWN**. Valid AACH observations and frozen-telemetry expiry govern the indicators; SYNC burst shape is not treated as occupancy.

The AACH Reed–Muller(30,14) decoder validates/corrects up to three errors and rejects invalid assignments. Full TCH/S speech is separated from SCH/F control parsing. Tracer includes validated MAC/AACH/SYNC blocks, marked raw contents and semantic L3 events. Mute, Auto clear slot and live TG/ID selection remain available. [Audio/slot QA](docs/AUDIO-QA.md).

The user confirmed working Android live audio and TS indications. Portrait/landscape operation was checked while RX continued. Public previews remain synthetic. Physical RF captures, comparison traces and measured RF results stay local and are excluded from this repository and Release assets.

Spectrum levels are **dBFS/bin**; the separate channel-power readout integrates measured IQ power with an RRC weighting. An FFT bin is not an absolute RSSI reading. Absolute dBm requires a suitable shared reference and calibration; no arbitrary offset is applied. [Spectrum interpretation](docs/SPECTRUM-VALIDATION.md).

## Audio routing and decoded identities in v0.1.5

- **Mute audio** silences playback without restarting RF. Android hardware volume keys control media volume.
- **Auto · clear traffic** selects one eligible clear voice slot on the tuned carrier; TS1–TS4 remain available. The allocation bitmap now correctly maps TS1=8, TS2=4, TS3=2, TS4=1.
- TETRA displays decoded **Talkgroup (GSSI)**, **Talker ID (SSI)**, destination SSI and slot/call. TG/ID selectors filter audio live. Unknown identities remain unknown; an individual destination is not labeled as a group.
- A decoded assignment on another carrier is shown explicitly. The app does not retune or follow calls to other carriers automatically.
- The audio status shows PCM count, voice CRC, output route, media volume, mute/focus and output errors. Android prepares playback before START and keeps blocking output-control work separate from DSP.
- Encryption indicators and unknown resource privacy still inhibit speech. There is no decryption.

The preview spectrum is synthetic: its artificial neighbor at+25kHz is not a measured TETRA shoulder. Live RX uses real IQ. The raw ADC near-rail counter helps identify excessive input levels; it is not a calibrated clipping or transmitter-conformance measurement.

## Spectrum alignment and centered tuning in v0.1.4

Spectrum and waterfall now use the same device-pixel columns, plot margins and full IQ frequency span. The selected channel is the nominal LO/FFT center on Android and iPhone; the former+50kHz LO offset is removed. The central readout shows CF in MHz, with the complete250/500kHz selected span around it.

The trace retains single-bin peaks when reducing the FFT to display pixels, rather than connecting thousands of bins into an overdrawn line. Optional linear-power exponential averaging (Off/4/8/16, default4) is display-only; native level/MER/EVM/BER measurements are unchanged. The waterfall uses the identical reduced levels and resets on frequency/span/size changes. Its age labels use relative IQ sample time.

Existing absolute-level profiles measured with the old LO layout are not silently reused; capture a new reference profile for centered tuning. The new layout was numerically tested and rendered in portrait/landscape with synthetic data; the user subsequently confirmed the spectrum looks good on Samsung. Quantified RF fidelity remains unvalidated.

## RX throughput correction in v0.1.3

Android retains16 asynchronous USB IN requests and an independent, bounded192KiB handoff. It now preserves the native snapshot JSON instead of parsing and serializing thousands of spectrum/constellation values in Java. Cold formatter initialization is performed before firmware START without publishing an RX-active state.

The Samsung synthetic-JNI probe exposed the bottleneck: at250kS/s, four IQ seconds took5.41seconds with the legacy snapshot path, then2.34seconds after the correction and warmup. Snapshot work fell from3.43seconds to0.24seconds. These are single synthetic CPU observations, not USB/RF, thermal or battery qualification; see [recorded timings](docs/evidence/android-jni-timing-0.1.3.json).

CRC, epoch, sequence and sample-index checks remain enforced. Invalid streams or a full queue stop the session explicitly. The earlier CONFIG/RF-order correction is retained. The user confirmed RX works on Samsung with0.1.3; this is not a zero-loss, calibration or background qualification.

## Included files

- [Android APK](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.6-test.1/NexusAnalyzer-android-debug.apk) — ARMv7/ARM64, signed with a development key.
- [iPhone IPA](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.6-test.1/NexusAnalyzer-iphone-resignable.ipa) — unsigned; sign with your own identity and profile.
- [Personal signing kit](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.6-test.1/NexusAnalyzer-iphone-personal-signing-kit.zip) — IPA, macOS signing helper and instructions. The helper is a standalone utility; it contains no SDR transport or firmware implementation.
- [Android procedure](procedures/ANDROID.md), [iPhone procedure](procedures/IPHONE.md), [personal signing procedure](procedures/IPHONE-PERSONAL-SIGNING.md).
- [SHA256SUMS](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.6-test.1/SHA256SUMS) — integrity checksums for the Release assets.

## Verification status

| Package | Requirements | Current status |
|---|---|---|
| Android APK | Android 6.0 / API23 or later, ARMv7 or ARM64, USB host | Build/lint, install/launch and synthetic-IQ core tests checked on Samsung XCover5 Android14; RX works per user confirmation on0.1.3;0.1.6 live audio and TS indications confirmed by user; real portrait/landscape layout checked |
| Resignable iPhone IPA | iOS16 or later, ARM64, personal signing and provisioning | Compiled, unsigned and unencrypted; personal signing, installation and physical USB tests pending |

Android 6 is the minimum application requirement. Newer Android versions are intended targets, subject to device and OS validation; a successful build does not establish compatibility with every newer release. Intel/x86 Android devices are not included. Neither package is a store release.

## Android — one guide for Android 6 and later

![Android portrait](images/android-spectrum-portret.png)
![Android landscape TETRA analyzer](images/android-tetra-landscape.png)

### Install the APK

1. Check Settings → About phone for Android version. Confirm the phone supports USB host/OTG and an ARMv7 or ARM64 application ABI.
2. Download `NexusAnalyzer-android-debug.apk` from the Release Assets to the phone. Open it from the browser's download list or Files app.
3. On Android6–7, installation may require the system's Unknown sources setting. On Android8 and later, grant Install unknown apps to the specific browser or Files app opening the APK. Menu names vary by vendor and OS release. Device management policies can prevent installation.
4. Complete installation and open Nexus Analyzer. If Android reports a conflicting signature from an existing installation, preserve any needed data before removing that installation. The current APK uses a development signing key; it is not a production signing identity.
5. Select Settings → Language if you want Romanian. Otherwise leave English selected.

### Connect NexusSDR

1. Use NexusSDR with its runtime firmware already stored in flash. This application does not upload firmware at each start.
2. Connect a suitable data-capable USB OTG adapter: USB-C OTG for USB-C phones, or micro-USB OTG for older micro-USB phones. A charging-only cable will not work. Use a suitably powered hub if the phone cannot supply enough power.
3. Accept Android's USB permission prompt. The Android transport expects the NexusSDR vendor USB runtime, VID:PID1209:4E58, at USB High Speed. A different runtime or accessory does not become compatible merely because it plugs in.
4. Open the app's connection controls and start reception. Check connection state and sample-loss/error indications before assessing RF measurements.
5. Start with 250kS/s, FFT2048, 10fps and gain36dB. Tune within the supported SX1255 range, 400.1–509.9MHz. Reduce gain if clipping occurs. These are initial settings, not a measured optimum.
6. Rotate the phone with system auto-rotate enabled. Landscape gives spectrum and TETRA measurements more horizontal space.
7. For background reception, allow the application's connected-device foreground service and applicable notification prompts. Screen-off, Doze, vendor battery policies, temperature and sustained USB power still require real-device validation.
8. Stop reception before disconnecting. After an error or physical disconnect, reconnect explicitly and check session state again.

Android USB host support is device dependent: [official Android USB host documentation](https://developer.android.com/develop/connectivity/usb/host).

## iPhone — signing and installation

![iPhone portrait](images/ios-spectrum-portret.png)
![iPhone landscape TETRA analyzer](images/ios-tetra-landscape.png)

### Model and connector requirements

| iPhone group | Software eligibility | Connection route |
|---|---|---|
| iPhone7 and older; original iPhoneSE | Below this application's iOS16 minimum | Unsupported by this package |
| iPhone8,8Plus,X; XR,XS,XSMax; 11,11Pro,11ProMax; SE2; 12mini,12,12Pro,12ProMax; 13mini,13,13Pro,13ProMax; SE3; 14,14Plus,14Pro,14ProMax | Install iOS16 or later where available | Lightning data adapter with external power; NexusSDR USB-network enumeration remains unvalidated |
| USB-C iPhones running iOS16 or later | Meets minimum OS requirement | Data-capable USB-C connection or powered hub; NexusSDR USB-network enumeration remains unvalidated |

These rows describe prerequisites, not successful model tests. A physical USB connection alone does not prove iOS will expose the required USB Ethernet/NCM interface. Check the actual connector on your phone; follow the corresponding procedure below.

### Sign with your own certificate on a Mac

1. Obtain your own Apple signing identity, including its private key, and a development or ad hoc provisioning profile authorizing your certificate, App ID and target iPhone. A certificate file alone is insufficient. An App Store profile is not a direct-install profile.
2. Import your identity locally into Keychain Access. Keep certificate passwords, private keys and provisioning files on your own computer.
3. Download `NexusAnalyzer-iphone-resignable.ipa` from the Release Assets. It contains no author's certificate, personal provisioning profile or FairPlay encryption.
4. Open the local macOS [iOS App Signer](https://github.com/DanTheMan827/ios-app-signer). Select the IPA as input, your signing identity and the matching provisioning profile. If changing the application identifier, use one permitted by that profile. Create a newly signed IPA.
5. Connect and trust your iPhone in Xcode's device window. Enable Developer Mode on the iPhone if requested for development installation. Use Xcode's device installation control to install the newly signed IPA.
6. Launch the app. Resolve any identity/profile/device/expiry error with your own signing configuration. Re-sign before your profile expires; Apple imposes additional limits on free Personal Teams.

Reference: [iOS App Signer instructions](https://dantheman827.github.io/ios-app-signer/), [Apple provisioning profile explanation](https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles), [Apple account limits](https://developer.apple.com/help/account/basics/about-your-developer-account/). The app's actual installation with a personal certificate remains untested.

### Connect through USB networking

1. NexusSDR must expose the required local USB Ethernet/NCM runtime. Android's vendor-bulk firmware interface alone is not sufficient for the iPhone transport.
2. For USB-C, use a data-capable cable and, where needed, a powered USB hub. For Lightning, evaluate a powered Lightning-to-USB3 Camera Adapter and data cable. Both paths require actual NexusSDR/iPhone testing before being considered supported.
3. Verify the USB network interface is enumerated. The current transport expects NexusSDR at192.168.7.1, host192.168.7.2/30, UDP30500. These addresses belong to the direct USB link; the application does not fall back to Wi-Fi or cellular.
4. Grant Local Network permission when requested. If denied, review the application's permission in iOS Settings.
5. Keep the app in the foreground while receiving. Moving it to the background stops reception; continuous operation with the screen locked is not provided.
6. Disable Portrait Orientation Lock when using landscape. Choose Spectrum or TETRA to use the wide layout.
7. Stop reception, then disconnect. If enumeration or session setup fails, verify firmware, power, cable, permission and USB-network addressing before retrying.

## Measurements, Tracer and audio

The constellation shows eight π/4-DQPSK positions before symbol derotation. Tracer events are decoded from NexusSDR IQ; no second radio or PEI cable is required. Timing is relative to IQ, not GPS/UTC. Audio is clear TETRA traffic only; encrypted or unknown traffic indicated by signaling is muted. There is no decryption or transmit control.

Spectrum levels are relative dBFS until an external reference is used. LO ppm and absolute power corrections require measurements with suitable references; defaults are not calibrated NexusSDR values. Automated checks use synthetic IQ and synthesized speech. Android RX and clear speaker audio are confirmed by the user. Quantified sustained loss, RF calibration, power consumption, thermal behavior and phone-specific lifecycle still need dedicated validation.

## Troubleshooting

| Symptom | Check |
|---|---|
| Android APK will not install | Android version, ARM ABI, installer permission, signature conflict and device policies |
| Android cannot find NexusSDR | OTG/host support, data cable, USB power, runtime VID/PID and permission |
| iPhone IPA will not install | Signing identity/private key, profile type, App ID, device authorization and expiry |
| iPhone connects physically but no IQ | Required USB NCM enumeration, firmware, local addressing and Local Network permission |
| Spectrum but no TETRA sync | Channel, gain/clipping, sample losses, frequency error and actual TETRA downlink signal |
| No speech | Sync, clear-traffic indication, selected traffic slot, phone audio output and volume |
| iPhone stops when leaving the app | Expected foreground-only reception behavior |

## Source, licensing and attribution

Credits: [Dennis DB2OE](https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer). Third-party components include SDR++/TETRA GPL components, osmo-tetra AGPL components and the ETSI reference speech codec under its own terms. Author attribution does not replace their licenses. The corresponding source required for the current modified GPL/AGPL binary must be made available when distributing it; an upstream-only link is insufficient. See [GNU GPLv3, section6](https://www.gnu.org/licenses/gpl-3.0.en.html#section6).

The application source, including the client-side NexusSDR Ethernet IQ and control implementation, is published here. NexusSDR firmware remains excluded. See [build instructions](docs/BUILD.md), [licensing overview](licenses/README.md), [provenance](docs/PROVENANCE.json) and [validation](docs/VALIDATION.md). The exact ETSI codec base source comes from its authoritative server with a pinned hash; all applied patches and source-restoration instructions are supplied in this repository: [ETSI dependency](licenses/ETSI.md).

[Browse all 20 synthetic preview frames](ui/cadre/index.html) or open their PNG files under ui/cadre. GitHub displays the HTML gallery as source; download the repository and open the file locally for the gallery view.

The matching source snapshot is attached to the Release as `NexusAnalyzer-v0.1.6-test.1-source.tar.gz`, alongside the APK, IPA and signing kit. See [Releases](https://github.com/invictus737/NexusAnalyzer/releases).
