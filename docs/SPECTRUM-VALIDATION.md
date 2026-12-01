# Spectrum interpretation and validation

The application renders measured NexusSDR IQ. Public UI preview fixtures are synthetic and excluded from the APK/IPA assets. Physical RF captures, trace exports and measured RF comparison results remain local; none are distributed with this source or the Release.

## Units

Raw FFT mode shows dBFS/bin. Selecting 1, 3 or 10 kHz applies Gaussian resolution-bandwidth power integration and displays dBFS/RBW. Compare traces at the same RBW and averaging. The tuned frequency is centered and the channel overlay spans ±12.5 kHz. Bin spacing is sample rate divided by FFT size. The Blackman–Harris window has a different equivalent noise bandwidth; neither value should be confused with a calibrated input power. Channel power separately integrates the measured spectrum with the specified RRC weighting. Changing FFT size changes per-bin levels without implying a change in total channel power.

Calibration requires a known reference, controlled input path, fixed receiver settings and verification across levels. A different receiver's RSSI cannot be copied into a dBFS-to-dBm offset without a justified calibration. Antenna/propagation differences, IF filters, detector types and averaging affect comparisons. No factory calibration, absolute uncertainty or transmitter-conformance certification is claimed.

## Reproducible offline checks

The core tests check tone frequency, FFT shift, integrated power and validity gates. Shared UI tests check identical spectrum/waterfall geometry, peak preservation, linear-power averaging and scaling at different viewport sizes. Additional physical comparison results are retained privately.

The host tool can replay an explicitly supplied private capture without USB, network or audio-device access:

```sh
.build-host/replay_iq private-capture.n2iq 250000 435000000 435000000 output.wav trace.jsonl
```

The caller supplies the sample rate, center and channel explicitly. CRC/epoch/sequence/sample-index checks remain enforced. Raw captures and exported radio contents should stay outside a public source checkout.
