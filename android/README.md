# Myanmar TTS — Android app

Native Android client (no WebView) for the Myanmar TTS service.

## Screens

| Screen | What it does |
|---|---|
| Get Started | One-time onboarding |
| Auth | Register, verify with the 6-digit Gmail code, sign in |
| Home | Account card and Text-to-Speech (type text, speak, stop) |
| Payment | KPay QR, username, amount, "I have paid" request |
| Settings | Dark/light theme, Myanmar/English, text size |
| Docs | Usage guide in both languages |
| About | Version, server, account status, server health |

## Build

```bash
cd android
./gradlew assembleDebug          # android/app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease        # signed with keystore.properties, else with the debug key
```

Requirements: JDK 17, Android SDK 34 (`ANDROID_HOME` set).

## Signing a release

Create `android/keystore.properties` (git-ignored):

```properties
storeFile=../dist/myanmar-tts.keystore
storePassword=...
keyAlias=myanmartts
keyPassword=...
```

## CI

`.github/workflows/android.yml` builds both APKs on every push that touches
`android/`, uploads them as the `mm-tts-apk` artifact, and attaches them to a
GitHub release when a `v*` tag is pushed.

## Server

`BuildConfig.DEFAULT_SERVER_URL` points at the Cloudflare Worker.
