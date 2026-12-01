# Build and source availability

The repository contains the Android and iPhone application code, shared C/C++ DSP/decoder, UI sources and compiled UI, transport clients, tests, signing utility and build scripts. NexusSDR device firmware and hardware files are not included or uploaded. The client-side Ethernet IQ and firmware-command implementation is included.

The source tree at the release tag corresponds to the released applications. The ETSI codec base source is fetched separately from the exact authoritative URL and SHA-256 documented in [ETSI source instructions](../licenses/ETSI.md); all local modifications are supplied as patches. The source archive attached beside the binaries contains the same tracked source tree.

## Prepare

Install Python3, Node/npm, Git, a C/C++ toolchain, CMake/Ninja and `patch`. On macOS install Xcode with the iPhoneOS SDK, command-line tools and Swift. Android requires JDK17, Android SDK35, build-tools35.0.0, NDK27.0.12077973 and CMake3.22.1. Gradle8.11.1 and its download checksum are pinned in the wrapper; JavaScript dependencies are pinned in package-lock.json.

```sh
npm ci
python3 scripts/prepare_codec.py
python3 scripts/test_all.py
```

The preparation script downloads the source dependency from ETSI. npm/Gradle/toolchain installation also requires network access. The tests themselves do not access SDR hardware, install an application or transmit RF. The USB-controller model is run by scripts/test_usb_rx.py and needs JDK17 plus the Android35 android.jar; it uses the real request-ordering/pump classes against a deterministic fake controller. Swift host tests require macOS/Swift. The signing audit test skips when no previously built IPA is present.

## Android

Set `ANDROID_HOME` and `JAVA_HOME` for your SDK/JDK17, then run:

```sh
export NEXUS_ANALYZER_KEYSTORE=/path/outside/repository/release.p12
export NEXUS_ANALYZER_PASSWORD_FILE=/path/outside/repository/store.pass
python3 scripts/build_android.py --release
```

On macOS JAVA_HOME can be discovered by the script. On other hosts set it explicitly. The release build runs assembleRelease and lintRelease. The output is artifacts/NexusAnalyzer-android-release.apk for ARMv7 and ARM64, minimum API 23. Provide your own key with alias nexusanalyzer or set NEXUS_ANALYZER_KEY_ALIAS. For a development APK, omit --release.

## iPhone

On macOS with a working iPhoneOS SDK:

```sh
python3 scripts/build_iphone.py
python3 scripts/verify_artifacts.py  # run after building both release packages
```

The iPhone build invokes CMake, Swift and the installed SDK directly; no author's signing identity is needed. The validated build used Xcode26.5/iPhoneOS SDK26.5 with deployment target iOS16, JDK17 and the Android tools listed above. The installed xcodebuild destination setup was unavailable, so direct SDK compilation was used; this is not an installation or launch test. The output is an unsigned ARM64 IPA and a personal-signing kit. Recipients sign using their own certificate/private key and provisioning profile; see [signing procedure](../procedures/IPHONE-PERSONAL-SIGNING.md).

## UI previews

```sh
python3 scripts/export_ui_previews.py
```

This macOS-only offscreen WKWebView renderer creates synthetic previews in ui/cadre. Both phone formats use portrait orientation. Only whitelisted app resources are packaged; preview data is not used for real reception.

Original imported revisions, file hashes and modifications are recorded in [PROVENANCE.json](PROVENANCE.json). Existing third-party headers and notices remain applicable. The root LICENSE is AGPL-3.0; files inherited under GPL-3.0, GPL-2.0-or-later, MIT and ETSI retain their own notices. New application work is AGPL-3.0-or-later. See [licensing overview](../licenses/README.md).

## Optional Samsung/Android JNI CPU probe

The production app never starts this probe. It uses generated noise and the real JNI core, with no USB/control, RF or speaker access. Build `:app:assembleDebugAndroidTest`, install the matching main/test APKs on an explicitly chosen device, then run `adb -s YOUR_DEVICE shell am instrument -w org.nexusanalyzer.android.test/org.nexusanalyzer.CpuProbe`. Add `-e legacy true` before the instrumentation component to compare the redundant Java JSON path. Remove the test-only package afterward with `adb -s YOUR_DEVICE uninstall org.nexusanalyzer.android.test`. The normal test_all.py suite runs only host controller/core/UI/Swift checks and does not install/run this device probe.
