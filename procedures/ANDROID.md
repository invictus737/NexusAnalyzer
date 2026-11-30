# Android installation and NexusSDR connection

## Android — one guide for Android 6 and later

![Android portrait](../images/android-spectrum-portret.png)
![Android landscape TETRA analyzer](../images/android-tetra-landscape.png)

### Install the APK

1. Check Settings → About phone for Android version. Confirm the phone supports USB host/OTG and an ARMv7 or ARM64 application ABI.
2. Copy `NexusAnalyzer-android-debug.apk` from the Release Assets to the phone. Open it from the browser's download list or Files app.
3. On Android6–7, installation may require the system's Unknown sources setting. On Android8 and later, grant Install unknown apps to the specific browser or Files app opening the APK. Menu names vary by vendor and OS release. Device management policies can prevent installation.
4. Complete installation and open Nexus Analyzer. If Android reports a conflicting signature from an existing installation, preserve any needed data before removing that installation. The current APK uses a development signing key; it is not a production signing identity.
5. Select Settings → Language if you want Romanian. Otherwise leave English selected.

### Connect NexusSDR

1. Use NexusSDR with its runtime firmware already stored in flash. This application does not upload firmware at each start.
2. Connect a suitable data-capable USB OTG adapter: USB-C OTG for USB-C phones, or micro-USB OTG for older micro-USB phones. A charging-only cable will not work. Use a suitably powered hub if the phone cannot supply enough power.
3. Accept Android's USB permission prompt. The Android transport expects the NexusSDR vendor USB runtime, VID:PID1209:4E58, at USB High Speed. A different runtime or accessory does not become compatible merely because it plugs in.
4. Open the app's connection controls and start reception. Check connection state and sample-loss/error indications before assessing RF measurements.
5. Start with 250kS/s, FFT2048, 10fps and gain36dB. Tune within the supported SX1255 range, 400.1–509.9MHz. Reduce gain if clipping occurs. These are initial settings, not a measured optimum.
6. Rotate the phone with system auto-rotate enabled. Landscape gives spectrum and TETRA measurements more horizontal space.
7. For background reception, allow the application's connected-device foreground service and applicable notification prompts. Screen-off, Doze, vendor battery policies, temperature and sustained USB power still require real-device validation.
8. Stop reception before disconnecting. After an error or physical disconnect, reconnect explicitly and check session state again.

Android USB host support is device dependent: [official Android USB host documentation](https://developer.android.com/develop/connectivity/usb/host).


[Back to README](../README.md)

## Clear audio and identities

Select TETRA analyzer, enable audio in Settings and use Auto · clear traffic initially. Leave TG at All clear calls and ID at Any ID. Unmute with the top Mute audio control and check media volume and the displayed output route. PCM must increase during successfully decoded clear speech; zero PCM points to slot, carrier, signaling or voice decoding rather than speaker volume. A moving PCM count with silence requires checking mute, volume, focus and output errors. TG and ID choices apply without restarting RX. Calls assigned to another carrier require manual tuning; automatic carrier following is not implemented.
