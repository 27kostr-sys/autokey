# AutoKey: personal automotive key reference + progression

Offline phone app. All data stays on the phone.

- **Vehicles**: search by make, model, FCC ID or chip plus year. Scan the VIN barcode with the camera or type it (free NHTSA decode). Each record holds key type, chip, FCC ID, programming notes, OBD location, tools and a linked key system. "Copy as new" makes another year range fast.
- **Systems**: cut count, depth range, MACS, and which positions the door, ignition and trunk use. Draws the key with colored bars under each position.
- **Progression**: tap or type known cuts (`3?42??1`) and it lists every bitting that fits the depths and MACS. Tap a code to cross it off. With no "?" left, it checks whether the code is valid and says why not.
- **Backup** (top right): share everything as text, and paste it back to restore. Use it: a lost phone means lost data.

## 1. Create the project (one time)

On your computer, with Node installed:

```bash
npx create-expo-app@latest autokey --template blank-typescript
cd autokey
npx expo install expo-sqlite expo-camera react-native-safe-area-context expo-status-bar
```

Copy in from this repo (on GitHub: Code → Download ZIP), replacing what's there: `App.tsx`, `app.json`, `eas.json`, and the whole `src/` folder.

## 2. Try it on your phone

```bash
npx expo start
```

Scan the QR code with Expo Go. Everything works there, including the camera scan.

## 3. Build the real installable app

```bash
npm install -g eas-cli
eas login            # free Expo account
eas build:configure  # say yes; it links the project
```

**Android (free):**

```bash
eas build -p android --profile preview
```

When it finishes, open the link on your phone and install the APK.

**iPhone:** needs an Apple Developer account ($99/yr).

```bash
eas device:create                       # register your iPhone
eas build -p ios --profile preview
```

Install from the link it gives you.

The app ID is `com.lockedinlocksmiths.autokey` in `app.json`. Change it before your first build if you want something else; changing it afterwards makes it a different app.

## Files

- `src/progression.ts`: all key and progression math. No phone code, so it drops straight into the dispatch platform's Node core.
- `src/db.ts`: SQLite tables `key_systems` and `vehicles`, plus export/import.
- `src/vin.ts`: VIN decode, check digit, barcode cleanup.
- `src/VinScanner.tsx`: camera scan.
- `src/ui.tsx`: colors, inputs, key diagram.
- `src/screens/*`: Vehicles, Systems, Progression, Backup.
