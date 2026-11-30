# ETSI speech codec dependency

The binaries include the ETSI EN300395-2 v1.3.1 reference speech codec, copyright ETSI. It is a third-party dependency under its own terms; it is not relicensed under GPL/AGPL by this project. The base archive is not mirrored in this Git repository.

The exact source archive is available without charge from ETSI:
https://www.etsi.org/deliver/etsi_en/300300_300399/30039502/01.03.01_60/en_30039502v010301p0.zip

SHA-256: `1fe18c4773c8ccb52ef23ca5b4a0b0841b38d54ddd5d9c7d86eb8b060f132f39`.

Run `python3 scripts/prepare_codec.py` in a fresh checkout to download that archive, verify its hash, normalize the file paths and apply the five preserved upstream patches in `vendor/etsi-patches/series`. The script refuses to overwrite an existing codec directory. `docs/ETSI-SOURCE-MANIFEST.json` records every resulting file hash from the build dependency used for the published binaries.

Source and modifications: the authoritative base archive above, the full patches in this repository and the preparation script together provide the exact codec source used by the build. No account, certificate or proprietary SDK is required to fetch it.

ETSI's software copyright and IPR information: https://www.etsi.org/resources/intellectual-property-rights/ . Availability of this source is not a claim that ETSI grants a patent license or that this project owns the codec.
