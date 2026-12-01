# Changelog

## v0.1.16 · Android and iPhone build 22

- Ship the signed Android release and a certificate-free iPhone IPA plus personal signing kit.
- Use portrait on both phones and a fixed 250 kS/s input. Add a centered 25 kHz overlay, selectable RBW, recent BER and control-channel CRC counters.
- Separate Android USB completion and status work, bound the receive queues and update graphs for the visible instrument.
- Refresh installation guides and replace the image gallery with ten synthetic portrait frames.

## v0.1.4-test.1

- Align spectrum and waterfall with shared device-pixel geometry and frequency-bin projection; clear incompatible waterfall history on resize/tuning/range changes.
- Center selected frequency in the sampled RF band on Android and iPhone, removing the prior+50kHz nominal LO offset; show CF directly inside the plot.
- Peak-preserving FFT-to-pixel reduction and display-only linear-power exponential averaging; default4, selectable Off/4/8/16. No narrow-bin peak deletion or smoothing of native measurement values.
- Verify full-span/edge/center carriers across portrait/landscape and DPR1/1.5/2; test TETRA/clear voice with centered LO and DC removal.
- Prevent applying old absolute-level profiles across the changed LO layout; regenerate20 synthetic UI frames.
- User confirmed RX works on0.1.3. Version0.1.4 installed/launched on Samsung; physical spectrum/tuning recheck remains pending.

## v0.1.3-test.1

- Measured the Android JNI path on SamsungXCover5/Android14 with synthetic noise. Legacy snapshot parse/serialization consumed3.43seconds per four IQ seconds at250kS/s; total wall time was5.41seconds.
- Preserve the core JSON and append validated scalar metadata without rebuilding spectrum/constellation/Tracer arrays in Java.
- Warm the snapshot/number formatter before START; no fake IQ is fed and no RX-active snapshot is published during warmup.
- The same synthetic probe after correction used2.34seconds total and0.24seconds snapshot work; this is not a sustained RF/thermal/battery claim.
- Add a cross-language JSON regression for array precision, escaped trace text and future fields.
- Add an explicit adb-only instrumentation probe (never started by the application or host test suite).
- Version0.1.3 build4.

## v0.1.2-test.1

- Replace synchronous Android RX reads with16 ordered asynchronous IN requests, primed before firmware START.
- Add a dedicated USB completion owner and bounded96-chunk/192KiB handoff, isolating reads from DSP, audio and snapshots. Full buffers cause an explicit session fault; no gap filling or continuity-check bypass is introduced.
- Preserve CRC/epoch/sequence/sample validation and report actual/expected continuity fields.
- Import the GPL-2.0-or-later NexusMobile USB pipeline with provenance; firmware remains unchanged and excluded.
- Add host-controller regressions for priming, completion ordering, stable copies, stalled DSP, overflow and cancellation/partial-start ownership.
- Execute the real ARM64 core synthetic-IQ suite on SamsungSM-G525F Android14: all assertions pass, including signaling, CRC, eight-state constellation, clear speech and encrypted-indication mute. This is a CPU test, not a live SDR test.
- Bump application versions to0.1.2 build3. Sustained NexusSDR RX after this transport change remains pending.

## v0.1.1-test.1

- Fix Android RX startup: apply SX1255 settings after firmware CONFIG and host DSP/audio preparation, before START. CONFIG resets/powers down RF, so the old order discarded the settings.
- Fix the equivalent iPhone sequence: remove the second CONFIG that followed RF setup. The first CONFIG remains before SPI writes to establish transport ownership.
- Include state, error, rate and epoch in firmware STATUS fault messages. Android also logs the caught RX exception under NexusAnalyzer.
- Bump Android/iPhone version to0.1.1 build2.
- Samsung XCover5/Android14 installation and launch verified. New physical NexusSDR RX test remains pending; no firmware modifications or transmit commands were introduced.

## v0.1.0-test.1

Initial experimental Android/iPhone source and binary release. Known issue: CONFIG/RF startup order corrected by v0.1.1-test.1.
