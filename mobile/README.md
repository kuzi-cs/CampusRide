# CampusRide mobile — Phase 10
JavaScript / Expo Router frontend source overlay for an existing blank Expo app. No backend or credentials included.

1. If needed, create the app: `npx create-expo-app@latest campusride-mobile --template blank`.
2. Back up any existing frontend work. Copy the contents of this archive into the Expo project root (beside package.json). Replace prior Phase 10 files if prompted. If using a default template with src/app, move that starter router directory out of the project first; use only this archive's root app directory. Remove old extra routes from earlier experiments if any.
3. In PowerShell at the project root run `powershell -ExecutionPolicy Bypass -File .\install.ps1` (applies policy to that process only). It preserves the Expo SDK package versions and configures dependencies and router. Alternatively run the commands in the script individually.
4. Set EXPO_PUBLIC_API_URL in .env to your computer's active LAN IPv4 address, port 3000 and /api. Android Studio emulator uses http://10.0.2.2:3000/api. Target is Android/iOS, not web.
5. Start your existing backend in another terminal (`npm run dev`). Verify /api/health from the phone browser. Use a trusted private network and test accounts only; HTTP is not suitable for production.
6. Run `npx expo start --clear` and scan the QR code in compatible Expo Go.

Features: authentication and secure token storage; dashboard; timetable CRUD and availability; profile/password/preferences; vehicle CRUD; offers/requests; AI recommendations; proposal generation; ride acceptance/rejection/cancellation/completion; booking status and history.

Test with driver and passenger accounts, matching area, overlapping timetable windows and open offers/requests. A driver must register a vehicle before offering a ride. The backend must have Phase 8 working, including replica-set transactions. Phase 9 remains deferred. Recommendations are recomputed on proposal creation; actual pickup distances, navigation, dates, and detours are not implemented by backend. No live-device or backend integration test has been run. Do not use real credentials on development HTTP.
