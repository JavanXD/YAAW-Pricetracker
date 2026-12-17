# YAAW.de Android & PWA (Capacitor)

Native Android wrapper and installable PWA for [yaaw.de](https://www.yaaw.de). Application ID: `de.javan.yaaw`.

## Local development

```bash
cd app
npm ci
npm run dev
```

## Android

```bash
npm run cap:sync
cd android && ./gradlew assembleDebug
```

Release APKs are built in GitHub Actions (`.github/workflows/app-android.yml`).