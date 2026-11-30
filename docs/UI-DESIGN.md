# Nexus Analyzer instrument UI

English is the default language. Romanian remains selectable and persistent under Settings → Language.

The layout is an original mobile RF instrument console with compact softkeys, a frequency readout, bounded measurement strips, a dark graticule, yellow spectrum trace and green synchronized/traffic states. Portrait remains vertically scrollable; phone landscape places controls on a side rail and the measurement area across the remaining width. TETRA constellation and cell information sit side by side in landscape.

Palette references:

- Archived NexusBS1.x: https://github.com/invictus737/nexus-bs, local reference revision fdc2c36f11597637340c43d76c485423a3f904e9. `dashboard/assets/styles.css:2230` identifies the industrial transmitter-console palette: #7f8d93 / #bdcfd4 steel, #071722 ink, #26a7cf cyan and #58ad2f green. The new layout does not import the PolyForm CSS or logo.
- Rohde & Schwarz FPC product/screen reference: https://www.rohde-schwarz.com/us/products/test-and-measurement/benchtop-analyzers/rs-fpc-spectrum-analyzer_63493-542324.html. No Rohde & Schwarz logo or endorsement is used.

About states Author: Chris YO3TCO, Credits: Dennis DB2OE. The credit is a clickable hyperlink to https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer, opened in the system browser only on a user click. Third-party license notices remain available.

`python3 scripts/export_ui_previews.py` exports 20 PNG frames and the HTML gallery to `UI/cadre`. Preview data is deterministic and synthetic. The offscreen macOS WKWebView renderer loads the actual shared HTML/CSS/JS; these are layout previews, not hardware-device screenshots or RF measurements. Preview scripts are outside the product asset whitelist.

The constellation view displays the carrier-corrected symbols before pi/4 symbol derotation: the alternating QPSK sets yield eight observed phase states. A256-symbol bounded DSP ring supplies snapshots. The original derotated output continues to drive symbol decisions and MER/EVM. Synthetic-IQ tests at250/500kS/s verify all eight angular states alongside CRC, Tracer and audio regressions; the same suite passes AddressSanitizer.
