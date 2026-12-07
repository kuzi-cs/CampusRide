$ErrorActionPreference = 'Stop'
# Run from an existing blank Expo JavaScript project root.
if (!(Test-Path package.json)) { throw 'Run this script from your Expo project root.' }
npm pkg set main=expo-router/entry
if ($LASTEXITCODE -ne 0) { throw 'npm configuration failed' }
npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar expo-secure-store @expo/vector-icons
if ($LASTEXITCODE -ne 0) { throw 'Expo dependency installation failed' }
npm install axios
if ($LASTEXITCODE -ne 0) { throw 'Axios installation failed' }
node -e "const fs=require('fs');const p='app.json';const a=JSON.parse(fs.readFileSync(p,'utf8'));a.expo={...a.expo,name:'CampusRide',slug:'campusride-mobile',scheme:'campusride',plugins:[...new Set([...(a.expo.plugins||[]),'expo-router','expo-secure-store'])]};fs.writeFileSync(p,JSON.stringify(a,null,2));"
if ($LASTEXITCODE -ne 0) { throw 'app.json configuration failed' }
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Write-Host 'Edit .env with your backend IP, then run npx expo start --clear.'
