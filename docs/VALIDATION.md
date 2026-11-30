# Validation status

This is v0.1.6 experimental mobile software, not full desktop feature parity. Android installation and launch were checked on Samsung XCover5 (SM-G525F), Android14. The first physical Start RX attempt on v0.1.0 produced STATUS fault; v0.1.1 then delivered N2IQ data but stopped on a continuity violation. The v0.1.2 pipeline then reached its bounded processing queue limit. A synthetic JNI timing probe isolated redundant Java snapshot parsing/serialization; v0.1.3 removes that work. The user confirmed0.1.3 RX works. Version0.1.4 changes RF tuning to centered LO and the spectrum renderer; the user reports that the spectrum looks good. The user subsequently confirmed live audio and TS indications with0.1.6. No quantified zero-loss RF, calibration or phone-specific background continuity is claimed.

| Check | Recorded result |
|---|---|
| Android installation/launch | v0.1.6 build11 installed and opened on SM-G525F/Android14; RX not started during ADB deployment |
| USB controller model | Priming/order/stable copies/slow DSP/overflow/cancellation and partial-start tests pass |
| ARM64 core on Samsung | Synthetic-IQ suite passes on SM-G525F/Android14; no SDR or speaker output used |
| JNI noise timing on Samsung | Legacy250k:4 IQ seconds /5.41s wall; optimized after warmup:2.34s wall; single synthetic observation, not live RX |
| Snapshot envelope | Cross-language JSON check preserves arrays, escaped text and unknown fields |
| Spectrum geometry | Full span/edge/center carrier and peak preservation across portrait/landscape,DPR1/1.5/2 PASS |
| Centered LO + DC | Synthetic TETRA/clear voice regression PASS at250/500kS/s |
| Display averaging | Linear-power math and UI changes without RF restart PASS |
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

Unvalidated: quantified sustained USB throughput; power; iPhone NCM/Lightning/USB-C compatibility and iPhone RF/speaker operation; calibration and level accuracy; sample loss under load; thermal/battery behavior; Android screen-off/Doze/OEM policies; physical disconnect/reconnect; successful iPhone cleanup/STOP during lifecycle changes; actual personal-certificate signing/installation. iPhone reception intentionally stops in background. Test success or a signed APK does not establish those properties.

Initial settings250kS/s, FFT2048,10fps,gain36dB are not a measured optimum. Spectrum is relative dBFS unless calibrated against an external reference. No factory calibration, traceability or ETSI conformance certification is claimed.

Machine-readable package audits are in ARTIFACT-VERIFICATION.json and IPHONE-SIGNING-VERIFICATION.json. Source dependency fingerprints are in PROVENANCE.json and ETSI-SOURCE-MANIFEST.json.

## v0.1.5 audio verification

Host tests pass for slot allocation bit order, local-carrier association, TG/source/destination distinctions, filters, release/cease, encrypted/unknown denial and synthetic clear-speech PCM. UI checks confirm Mute/TG/ID actions do not issue another RF Start. Android build/lint and iPhone compilation pass. The user separately confirmed audible Android speech; iPhone audio remains untested. Preview shoulders are artificial neighboring-channel data, not measured RF. The raw IQ peak/near-rail counter is covered by a synthetic full-scale input test.

## v0.1.6 real-device acceptance

User confirms working live Android voice and TS indications. The APK installed on Samsung has the same SHA256 as the Release artifact. The global slot strip is fully visible in portrait and landscape with no horizontal overflow; IQ sample count continued across rotation. Per-slot expiry and frozen-telemetry behavior pass tests. FFT scaling and geometry checks pass; physical RF comparison results remain local. See SPECTRUM-VALIDATION.md for units and methodology. dBm calibration and transmitter spectral conformance are not established.
