# iPhone signing, installation and NexusSDR connection

## iPhone — signing and installation

![iPhone portrait](../images/ios-spectrum-portret.png)
![iPhone landscape TETRA analyzer](../images/ios-tetra-landscape.png)

### Model and connector requirements

| iPhone group | Software eligibility | Connection route |
|---|---|---|
| iPhone7 and older; original iPhoneSE | Below this application's iOS16 minimum | Unsupported by this package |
| iPhone8,8Plus,X; XR,XS,XSMax; 11,11Pro,11ProMax; SE2; 12mini,12,12Pro,12ProMax; 13mini,13,13Pro,13ProMax; SE3; 14,14Plus,14Pro,14ProMax | Install iOS16 or later where available | Lightning data adapter with external power; NexusSDR USB-network enumeration remains unvalidated |
| USB-C iPhones running iOS16 or later | Meets minimum OS requirement | Data-capable USB-C connection or powered hub; NexusSDR USB-network enumeration remains unvalidated |

These rows describe prerequisites, not successful model tests. A physical USB connection alone does not prove iOS will expose the required USB Ethernet/NCM interface. Check the actual connector on your phone; follow the corresponding procedure below.

### Sign with your own certificate on a Mac

1. Obtain your own Apple signing identity, including its private key, and a development or ad hoc provisioning profile authorizing your certificate, App ID and target iPhone. A certificate file alone is insufficient. An App Store profile is not a direct-install profile.
2. Import your identity locally into Keychain Access. Keep certificate passwords, private keys and provisioning files on your own computer.
3. Use `NexusAnalyzer-iphone-resignable.ipa` from the Release Assets. It contains no author's certificate, personal provisioning profile or FairPlay encryption.
4. Open the local macOS [iOS App Signer](https://github.com/DanTheMan827/ios-app-signer). Select the IPA as input, your signing identity and the matching provisioning profile. If changing the application identifier, use one permitted by that profile. Create a newly signed IPA.
5. Connect and trust your iPhone in Xcode's device window. Enable Developer Mode on the iPhone if requested for development installation. Use Xcode's device installation control to install the newly signed IPA.
6. Launch the app. Resolve any identity/profile/device/expiry error with your own signing configuration. Re-sign before your profile expires; Apple imposes additional limits on free Personal Teams.

Reference: [iOS App Signer instructions](https://dantheman827.github.io/ios-app-signer/), [Apple provisioning profile explanation](https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles), [Apple account limits](https://developer.apple.com/help/account/basics/about-your-developer-account/). The app's actual installation with a personal certificate remains untested.

### Connect through USB networking

1. NexusSDR must expose the required local USB Ethernet/NCM runtime. Android's vendor-bulk firmware interface alone is not sufficient for the iPhone transport.
2. For USB-C, use a data-capable cable and, where needed, a powered USB hub. For Lightning, evaluate a powered Lightning-to-USB3 Camera Adapter and data cable. Both paths require actual NexusSDR/iPhone testing before being considered supported.
3. Verify the USB network interface is enumerated. The current transport expects NexusSDR at192.168.7.1, host192.168.7.2/30, UDP30500. These addresses belong to the direct USB link; the application does not fall back to Wi-Fi or cellular.
4. Grant Local Network permission when requested. If denied, review the application's permission in iOS Settings.
5. Keep the app in the foreground while receiving. Moving it to the background stops reception; continuous operation with the screen locked is not provided.
6. Disable Portrait Orientation Lock when using landscape. Choose Spectrum or TETRA to use the wide layout.
7. Stop reception, then disconnect. If enumeration or session setup fails, verify firmware, power, cable, permission and USB-network addressing before retrying.


For the supplied offline helper, see [Personal signing](IPHONE-PERSONAL-SIGNING.md).

[Back to README](../README.md)

## Clear audio and identities

Select TETRA analyzer, enable audio in Settings and use Auto · clear traffic initially. Leave TG at All clear calls and ID at Any ID. Unmute with the top Mute audio control and check media volume and the displayed output route. PCM must increase during successfully decoded clear speech; zero PCM points to slot, carrier, signaling or voice decoding rather than speaker volume. A moving PCM count with silence requires checking mute, volume, focus and output errors. TG and ID choices apply without restarting RX. Calls assigned to another carrier require manual tuning; automatic carrier following is not implemented.
