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

---

## Release Preparation, Signing & Native Builds

### 1. Pre-Release Checklist

- Run `npm test -- --watchAll=false` and `npm run lint` to verify all checks pass.
- Point the app to your production API URL (via `NOTIVA_API_URL` / `src/config/env.js`).
- Confirm Firebase config files (`android/app/google-services.json` and `ios/Notiva/GoogleService-Info.plist`) are present locally.
- Bump version numbers:
  - **Android**: `versionCode` and `versionName` in `Source-Code/android/app/build.gradle`.
  - **iOS**: `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in Xcode (`Notiva` target → General).

### 2. Android Release Build & Signing (Gradle)

1. **Generate a release keystore** (keep the `.keystore` file and passwords out of git):
   ```powershell
   keytool -genkeypair -v -storetype PKCS12 -keystore notiva-release.keystore -alias notiva-key -keyalg RSA -keysize 2048 -validity 10000
   ```
2. **Configure release signing**:
   - Place `notiva-release.keystore` in `Source-Code/android/app/` (ensure it is gitignored).
   - Add `NOTIVA_UPLOAD_STORE_FILE`, `NOTIVA_UPLOAD_KEY_ALIAS`, `NOTIVA_UPLOAD_STORE_PASSWORD`, and `NOTIVA_UPLOAD_KEY_PASSWORD` to your local `~/.gradle/gradle.properties` (or untracked `android/gradle.properties`).
   - Update `signingConfigs` and `buildTypes.release.signingConfig` in `Source-Code/android/app/build.gradle` to use `signingConfigs.release` instead of the default `signingConfigs.debug` placeholder.
3. **Build the release APK and AAB**:
   ```powershell
   cd Source-Code/android
   .\gradlew.bat assembleRelease   # APK: android/app/build/outputs/apk/release/app-release.apk
   .\gradlew.bat bundleRelease     # AAB: android/app/build/outputs/bundle/release/app-release.aab
   ```

### 3. iOS Release Build & Signing (Xcode, macOS only)

1. **Install CocoaPods dependencies**:
   ```bash
   cd Source-Code/ios
   pod install
   ```
2. **Configure signing in Xcode**:
   - Open `Source-Code/ios/Notiva.xcworkspace` in Xcode.
   - Select the **Notiva** target → **Signing & Capabilities**: choose your Apple Developer **Team**, verify your **Bundle Identifier**, and configure **Automatically manage signing** (or a Distribution provisioning profile).
3. **Archive & export**:
   - Select **Any iOS Device (arm64)** as the build destination.
   - Run **Product → Archive** in Xcode (which builds using the **Release** configuration), then use Xcode Organizer to validate and distribute to **TestFlight / App Store Connect** or export an `.ipa`.
   - Alternatively from the CLI:
     ```bash
     xcodebuild -workspace Source-Code/ios/Notiva.xcworkspace -scheme Notiva -configuration Release -archivePath build/Notiva.xcarchive archive
     ```
