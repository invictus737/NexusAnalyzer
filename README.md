# Nexus Analyzer

Nexus Analyzer turns a phone connected to a NexusSDR into a receive-only instrument for a single TETRA downlink. Tune a carrier, see which timeslots carry traffic, follow decoded signaling and listen to clear group calls. Android and iPhone use the same decoder and portrait interface.

| Android · Spectrum | iPhone · TETRA analyzer | Android · Tracer |
| --- | --- | --- |
| <img src="ui/cadre/android/spectrum-portrait.png" width="245" alt="Android spectrum centered on the selected frequency"> | <img src="ui/cadre/ios/tetra-portrait.png" width="245" alt="iPhone TETRA analyzer with slot occupancy and constellation"> | <img src="ui/cadre/android/tracer-portrait.png" width="245" alt="Android MAC and layer 3 event trace"> |

The images show the release interface rendered with **synthetic IQ telemetry**. Browse all five screens at both phone sizes in the [portrait gallery](ui/cadre/README.md).

## Download 0.1.16 · build 22

| Platform | Download | Requirements and installation |
| --- | --- | --- |
| Android | [Signed release APK](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.16/NexusAnalyzer-android-release.apk) | Android 6.0 or later, ARMv7 or ARM64, USB host and a data-capable OTG connection. [Android instructions](procedures/ANDROID.md) |
| iPhone | [IPA for personal signing](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.16/NexusAnalyzer-iphone-resignable.ipa) · [Mac signing kit including the IPA](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.16/NexusAnalyzer-iphone-personal-signing-kit.zip) | iOS 16 or later, ARM64 and a compatible wired USB Ethernet interface. Sign locally with your own identity and provisioning profile. [Connection guide](procedures/IPHONE.md) · [Signing guide](procedures/IPHONE-PERSONAL-SIGNING.md) |

Verify downloads against the [SHA-256 checksums](https://github.com/invictus737/NexusAnalyzer/releases/download/v0.1.16/SHA256SUMS). The [release](https://github.com/invictus737/NexusAnalyzer/releases/tag/v0.1.16) also contains the matching source archive.

## In the field

1. Connect the NexusSDR, enter the channel frequency and tap **Start RX**. The acquisition rate is fixed at **250 kS/s**. The app expects the receiver firmware already installed in flash.
2. **Spectrum** puts the tuned frequency at the center of the trace and waterfall. The shaded channel extends **12.5 kHz** to either side. Choose raw FFT bins or a measurement bandwidth of 1, 3 or 10 kHz. The unit on the plot identifies the active measurement. [Spectrum units and calibration](docs/SPECTRUM-VALIDATION.md)
3. **TETRA analyzer** shows TS1–TS4 with free, traffic, control or unknown status, an eight-position π/4-DQPSK constellation, MER, EVM, training BER, sync losses and control-channel CRC counters. Recent and session counters help distinguish a current fault from an earlier interruption.
4. To hear clear speech, start with **Auto · clear traffic**, unmute audio and select a decoded talkgroup or talker ID as needed. The filters act on the tuned carrier. The PCM and voice CRC counters help diagnose silent output. Encrypted calls are excluded.
5. **Tracer** displays decoded MAC/L3 events in IQ time. Filter events, pause the display or export the trace as JSON. Open **Setup → Language** to switch from English to Romanian.

Android uses the wired USB bulk interface and a foreground receiver service. iPhone uses local USB Ethernet and stops RX when the app enters the background. Previous Samsung field sessions exercised reception, slot indications and clear speech. Version 0.1.16 passed offline regression and package checks. Physical iPhone reception and audio remain unverified. [Validation details](docs/VALIDATION.md)

## Source and credits

The matching tag contains both mobile clients, the shared DSP and UI, build scripts and tests. The build retrieves the pinned ETSI reference codec and applies the supplied patches. Firmware stays on the NexusSDR. [Build instructions](docs/BUILD.md) · [Licenses](licenses/README.md) · [Upstream provenance](docs/PROVENANCE.json)

**Author** Chris YO3TCO · **Credits** [Dennis DB2OE, SDR++ Air Interface Analyzer](https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer)
