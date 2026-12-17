import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'de.javan.yaaw',
  appName: 'YAAW.de',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowBackup: false,
  },
};

export default config;