# Validation status

This is v0.1.1 experimental mobile software, not full desktop feature parity. Android installation and launch were checked on Samsung XCover5 (SM-G525F), Android14. The first physical Start RX attempt on v0.1.0 produced STATUS fault; the v0.1.1 startup-order correction remains pending a new physical RX test. No successful RF reception or phone-specific background continuity is claimed.

| Check | Recorded result |
|---|---|
| Android installation/launch | v0.1.1 build2 installed and opened on SM-G525F/Android14; RX not started during ADB deployment |
| Android build and lint | API23 minimum; ARMv7/ARM64 debug APK; zero lint errors, three warnings |
| APK audit | Signature verified; ELF load segments aligned to16KB; packaged UI matches source |
| iPhone package | ARM64 iOS executable, minimum16.0; unsigned, no embedded personal profile or Team ID |
| UI checks | ES5 compilation/parsing, commands, state, Tracer export, language and About links pass |
| Shared decoder | Synthetic signaling and clear speech decode at250/500kS/s; CRC/cell/Tracer assertions pass |
| Speech negative test | Synthetic encrypted-indication fixture emits no PCM; no decryption implementation |
| Constellation | Eight phase bins before pi/4 derotation; original decoder/MER/EVM decision path retained |
| Transport simulation | CRC, fragmentation, sequence, epoch and single-owner checks pass |
| Memory checks | AddressSanitizer suite previously passed |
| Swift host checks | 15 protocol/ownership tests passed; not a physical USB-network test |
| Personal signing helper | 10 automated tests; no real personal identity or device installation used |
| UI previews | 20 synthetic WKWebView renders, portrait/landscape, iOS/Android labels |

The three Android lint warnings concern targetSDK35 not being the newest, JavaScript enabled in the local WebView, and backup/data-extraction configuration. They are not reports of hardware validation.

Unvalidated: USB enumeration/permission and sustained throughput; power; iPhone NCM/Lightning/USB-C compatibility; real RF and speaker audio; calibration and level accuracy; sample loss under load; thermal/battery behavior; Android screen-off/Doze/OEM policies; physical disconnect/reconnect; successful iPhone cleanup/STOP during lifecycle changes; actual personal-certificate signing/installation. iPhone reception intentionally stops in background. Test success or a signed APK does not establish those properties.

Initial settings250kS/s, FFT2048,10fps,gain36dB are not a measured optimum. Spectrum is relative dBFS unless calibrated against an external reference. No factory calibration, traceability or ETSI conformance certification is claimed.

Machine-readable package audits are in ARTIFACT-VERIFICATION.json and IPHONE-SIGNING-VERIFICATION.json. Source dependency fingerprints are in PROVENANCE.json and ETSI-SOURCE-MANIFEST.json.
