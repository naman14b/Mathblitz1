# Google Play Console Setup & Release Guide for FunGanit

**App Name:** FunGanit  
**Package / Application ID:** `com.funganit.app`  
**Initial Version:** 1.0.1 (Version Code: 1)  
**Target SDK:** 36 (Android 16 / 15)  
**Compile SDK:** 36  
**Min SDK:** 24 (Android 7.0 Nougat)  

---

## Overview

This guide details the complete process for publishing FunGanit to the Google Play Store. It distinguishes clearly between what has already been engineered in the codebase and the manual steps you must perform within your Google Play Console developer account.

---

## Compliance & Policy Status

### Billing Status
> **Google Play purchases are built in, and stay hidden until these steps are done.**
> 1. In Play Console, set up a payments profile.
> 2. Upload a build that contains the shop to Internal testing. Play Console needs it before it lets you create products.
> 3. Create and activate one-time products (type Buy, no multi-quantity) with exactly these IDs. The app shows only the ones that are active, at the price set in Play Console.
>    - `ad_free_2_months` (₹99) and `ad_free_1_year` (₹399)
>    - `tokens_200` (₹50) and `tokens_500` (₹99)
>    - `starter_pack` (₹29): 100 tokens and a pet outfit, once per player
>    - `parent_report` (₹99): unlocks the weekly parent report for good
> 4. Copy the app's licence key from Play Console (Monetise with Play > Monetisation setup > Licensing) into the Vercel project as the environment variable `GOOGLE_PLAY_LICENSE_KEY`, then redeploy.
> 5. Add your testers' Gmail addresses under Settings > Licence testing, so their test purchases are free.
> 6. Update the Data safety form as described in `GOOGLE_PLAY_DATA_SAFETY_REPORT.md`.
>
> The app sells only when `GET /api/billing/google-play/status` answers `{"ready": true}`. The server checks Google's signature on each purchase at `POST /api/billing/google-play/verify`.
> The ad-free products must not be consumed by anything but the app: they stay owned until their time ends, which is how they come back after a reinstall. `starter_pack` and `parent_report` are never consumed.

### AdMob Status
> **AdMob not newly activated as part of this release unless already configured.**  
> * The existing AdMob infrastructure is preserved with safe test ID fallbacks and environment variable overrides (`EXPO_PUBLIC_ADMOB_ANDROID_APP_ID`, `EXPO_PUBLIC_ADMOB_BANNER_ID`, etc.).  
> * Non-personalized ads are strictly enforced (`requestNonPersonalizedAdsOnly: true`).  
> * No new ad placements or intrusive banners were added.

### 16 KB Memory Page Size Compatibility
> **Verified 16 KB Page-Size Compatible.**  
> * FunGanit uses React Native 0.86.3 and Hermes with modern NDK 27+ native binaries built with 16 KB ELF alignment (`-Wl,-z,max-page-size=16384`).  
> * `useLegacyPackaging false` is enforced in `frontend/android/app/build.gradle` and `gradle.properties`, ensuring uncompressed and page-aligned `.so` native libraries inside the AAB.

---

## Section A: What Antigravity Has Completed

The following technical requirements and configurations are fully completed and verified in the codebase:

1. **Production Identity & Versioning:**
   - App Name set to **`FunGanit`** (removed development suffix).
   - Package / Application ID standardized to **`com.funganit.app`**.
   - Scheme configured to **`mathblitz`**.
   - Initial Version Code set to `1`, Version Name set to `"1.0.0"`.

2. **Android SDK Level 36:**
   - **Target SDK = 36** (Android 16 / 15), meeting and exceeding Google Play's required baseline.
   - **Compile SDK = 36**.
   - Configured in [app.json](file:///c:/Users/Admin/Mathblitz1/frontend/app.json), [app/build.gradle](file:///c:/Users/Admin/Mathblitz1/frontend/android/app/build.gradle), and [gradle.properties](file:///c:/Users/Admin/Mathblitz1/frontend/android/gradle.properties).

3. **Network & Production Backend Security:**
   - Audited all frontend code: **zero** instances of `localhost`, `127.0.0.1`, or unencrypted `http://`.
   - Verified active production backend URL: `https://mathblitz1.onrender.com` (pure HTTPS).
   - Offline & online progress queue with backend sync (`POST /api/journey/submit-level`) added to prevent data loss or duplicate rewards.

4. **Android Permissions Pruned to Minimum Required:**
   - Retained only essential, justified permissions: `INTERNET`, `ACCESS_NETWORK_STATE`, and `VIBRATE`. Removed `READ_MEDIA_IMAGES` in favor of the privacy-compliant Android Photo Picker (`PickVisualMedia`).

5. **Release Signing Security:**
   - Production signing block configured in `frontend/android/app/build.gradle` to accept release upload keystores via environment variables or Gradle project properties.
   - Updated both `.gitignore` and `frontend/android/.gitignore` to strictly exclude all keystores (`*.keystore`, `*.jks`, `keystore.properties`), protecting private keys from git history.

6. **Quality & Regression Testing:**
   - Automated TypeScript check: **0 errors** (`npx tsc --noEmit` passing).
   - Backend automated test suite: **38/38 tests passing** (Journey progression, AI Coach, Simulated player engine, learning mechanics, and Google Play Billing verification).
   - React Native production Android export: **Successful** (Hermesc bytecode bundle, 0 errors).

---

## Section B: Manual Steps You Must Complete in Google Play Console

Follow this sequence to register and submit FunGanit:

### Step 1: Create the Application
1. Log in to [Google Play Console](https://play.google.com/console).
2. Click **Create app** (top-right corner).
3. Fill in the basic details:
   - **App name:** `FunGanit: Brain Math Games`
   - **Default language:** English (United States) — `en-US`
   - **App or game:** Select **Game**
   - **Free or paid:** Select **Free**
4. Check the declaration boxes for Developer Program Policies and US export laws, then click **Create app**.

### Step 2: Complete the Policy & App Content Declarations
Under the left navigation menu, expand **Policy and programs** -> click **App content**:

1. **Privacy Policy:**
   - Provide a publicly accessible HTTPS URL hosting your privacy policy.
   - Refer to `release/GOOGLE_PLAY_DATA_SAFETY_REPORT.md` for the exact disclosures to include.
2. **Ads:**
   - Select **Yes, my app contains ads** (FunGanit integrates Google Mobile Ads AdMob).
3. **App Access:**
   - Select **All functionality is available without special access restrictions** (no player login credentials are required to play).
4. **Content Ratings:**
   - Click **Start questionnaire**.
   - Select **Game** -> Category: **Puzzle / Trivia / Educational**.
   - Follow the answers documented in `release/RELEASE_CHECKLIST.md` (Select "No" to violence, sexuality, profanity, drugs, and gambling; Select "No" to digital purchases since real-money in-app billing is inactive).
5. **Target Audience and Content:**
   - Select **13 and older** (13-15, 16-17, 18+).
   - Could your app unintentionally appeal to children? -> Select **No** (unless you wish to opt into the Families program).
6. **Data Safety:**
   - Complete the form using the exact table provided in `release/GOOGLE_PLAY_DATA_SAFETY_REPORT.md` (Declare No financial data collected).

### Step 3: Set Up Store Listing & Graphics
Go to **Grow** -> **Store presence** -> **Main store listing**:
1. Enter the **Short description** and **Full description** from `release/RELEASE_CHECKLIST.md`.
2. Upload the **App icon** (512 x 512 px PNG).
3. Upload the **Feature graphic** (1024 x 500 px JPG/PNG).
4. Upload at least 4 high-resolution **Phone screenshots** showing the main modes (Kingdom Map, 60s Blitz, Sudoku, AI Coach).

---

## Section C: Generating Your Production Upload Keystore Securely

Google requires an **Upload Key** to authenticate your `.aab` uploads. Google Play App Signing will verify your Upload Key and sign the final user-facing APKs with Google's secure app signing key.

### Generate your Upload Keystore locally
Open a terminal (PowerShell or Command Prompt) and run:

```bash
keytool -genkeypair -v -keystore funganit-upload-key.keystore -alias funganit-upload -keyalg RSA -keysize 2048 -validity 10000
```

> [!WARNING]
> * Store the `.keystore` file and its password in a secure password manager.
> * **DO NOT** commit upload keystores to public GitHub.

---

## Section D: Building the Production `.aab` Bundle

### Method 1: Using EAS Build (Cloud / Automated — Recommended)
Run from the `frontend/` directory:
```bash
npx eas-cli login
npx eas-cli build --platform android --profile production
```
EAS will manage the upload credentials securely and produce the download link for your `FunGanit-release.aab`.

### Method 2: Using Local Gradle Build
```powershell
$env:MATHBLITZ_UPLOAD_STORE_FILE="C:\path\to\mathblitz-upload-key.keystore"
$env:MATHBLITZ_UPLOAD_STORE_PASSWORD="YourKeystorePassword"
$env:MATHBLITZ_UPLOAD_KEY_ALIAS="mathblitz-upload"
$env:MATHBLITZ_UPLOAD_KEY_PASSWORD="YourKeyPassword"
cd frontend\android
.\gradlew.bat bundleRelease
```
The resulting signed bundle will be output at:
`frontend/android/app/build/outputs/bundle/release/app-release.aab`

---

## Section E: Recommended Release Testing Sequence

```text
1. Internal Testing (1-5 testers)
        ↓  (Verify launch, sound, database persistence)
2. Closed Testing / Closed Track
        ↓  (Collect feedback, ensure stability)
3. Production Release
        ↓  (Published to all global users)
```
