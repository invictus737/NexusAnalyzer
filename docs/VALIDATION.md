# Validation for 0.1.16 (build 22)

| Check | Result |
| --- | --- |
| Android package | Signed release, ARMv7 and ARM64, API 23 minimum. Android lint completed with 0 errors and 4 warnings. Native load segments have at least 16 KiB alignment. |
| iPhone package | ARM64 device executable with an iOS 16 deployment target. The personal signing kit contains the same IPA as the standalone download. |
| Signing | The IPA has no Mach-O code signature, embedded provisioning profile, personal Team ID or FairPlay encryption. The signing helper tests use synthetic credentials. |
| Decoder | All five CTest cases passed, covering constellation phase, slot activity, AACH, audio routing and end-to-end decoding. |
| USB and UI | Host tests passed for Android USB priming, ownership, queue bounds, cancellation, snapshots, spectrum geometry, RBW, centered 25 kHz channel shading, slot expiry and clear-audio controls. |
| iPhone transport | All 15 Swift host tests passed, including frame admission, CRC, sequence, timestamps and status heartbeat. |
| Portrait UI | Five screens per platform rendered at 360 × 664 and 390 × 844 CSS pixels. Sample values in the gallery are synthetic. |

Earlier Android testing used the Samsung Galaxy XCover5 (SM-G525F) with NexusSDR. Clear audio and slot indications were observed. Build 22 received package and offline regression checks. An end-to-end physical iPhone test, including USB enumeration, personal installation and speaker audio, is outstanding. Energy use and absolute RF calibration require separate measurements.

[Package inspection](ARTIFACT-VERIFICATION.json) · [iPhone signing audit](IPHONE-SIGNING-VERIFICATION.json) · [Build and test commands](BUILD.md)
