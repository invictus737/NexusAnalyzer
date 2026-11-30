# Changelog

## v0.1.1-test.1

- Fix Android RX startup: apply SX1255 settings after firmware CONFIG and host DSP/audio preparation, before START. CONFIG resets/powers down RF, so the old order discarded the settings.
- Fix the equivalent iPhone sequence: remove the second CONFIG that followed RF setup. The first CONFIG remains before SPI writes to establish transport ownership.
- Include state, error, rate and epoch in firmware STATUS fault messages. Android also logs the caught RX exception under NexusAnalyzer.
- Bump Android/iPhone version to0.1.1 build2.
- Samsung XCover5/Android14 installation and launch verified. New physical NexusSDR RX test remains pending; no firmware modifications or transmit commands were introduced.

## v0.1.0-test.1

Initial experimental Android/iPhone source and binary release. Known issue: CONFIG/RF startup order corrected by v0.1.1-test.1.
