# Notiva Mobile App (React Native CLI)

Cross-platform **React Native CLI** (JavaScript) application supporting Android and iOS without Expo dependencies.

---

## Prerequisites

- **Node.js** >= `22.11.0` and **npm**
- **Android**: Android Studio / Android SDK, JDK, and an Android emulator or USB-debugging device (`adb devices`)
- **iOS** (macOS only): Xcode and CocoaPods (`pod`)

---

## Local Setup

```powershell
cd Source-Code
npm install
```

On macOS for iOS:

```bash
cd Source-Code/ios
pod install
cd ..
```

---

## API Server URL & Timeout Configuration

Configured in [src/config/env.js](src/config/env.js) and [src/api/client.js](src/api/client.js):

- **Timeout**: `10000` ms (`DEFAULT_TIMEOUT_MS`)
- **Default Base URL**:
  - Android emulator: `http://10.0.2.2:8000`
  - iOS simulator: `http://127.0.0.1:8000`
- **Custom Override**: set `NOTIVA_API_URL` in your environment or assign `global.__NOTIVA_API_URL__` before app startup (for example, when testing against a physical device on your LAN).

---

## Firebase Cloud Messaging (FCM) Configuration

Push notifications use `@react-native-firebase/app` and `@react-native-firebase/messaging`.

### Android Setup

1. Create an Android app in the Firebase Console with package name `com.notiva`.
2. Download `google-services.json` and place it at:
   ```text
   Source-Code/android/app/google-services.json
   ```
3. [android/build.gradle](android/build.gradle) includes `com.google.gms:google-services:4.4.2`, [android/app/build.gradle](android/app/build.gradle) applies the plugin automatically when `google-services.json` is present, and [AndroidManifest.xml](android/app/src/main/AndroidManifest.xml) declares `POST_NOTIFICATIONS`.

### iOS Setup (macOS / Xcode)

1. Create an iOS app in the Firebase Console with your Xcode Bundle Identifier.
2. Download `GoogleService-Info.plist` and add it to the `Notiva` target at:
   ```text
   Source-Code/ios/Notiva/GoogleService-Info.plist
   ```
3. [ios/Podfile](ios/Podfile) configures `$RNFirebaseAsStaticFramework = true` and `use_frameworks! :linkage => :static`, and [AppDelegate.swift](ios/Notiva/AppDelegate.swift) calls `FirebaseApp.configure()` when `GoogleService-Info.plist` is bundled.
4. In Xcode, open `Source-Code/ios/Notiva.xcworkspace` → **Signing & Capabilities** → enable **Push Notifications** and **Background Modes → Remote notifications**, and upload your APNs key/certificate to Firebase Console.

> **Security:** Never commit `google-services.json` or `GoogleService-Info.plist` with live project credentials to source control.

---

## Running & Testing

```powershell
cd Source-Code
npm start                  # Start Metro bundler
npm run android            # Build & run on Android emulator/device
npm run ios                # Build & run on iOS simulator (macOS)
npm test -- --watchAll=false
npm run lint
```
