import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.healthkiosk.app',
  appName: 'HealthKiosk NG',
  webDir: '.cloudflare/output/v1/workers/default/assets',
  server: {
    // Hosted live stream for instant over-the-air updates across all 7 roles
    url: 'https://healthkiosk.claimspilot.online',
    androidScheme: 'https',
    cleartext: false,
    allowNavigation: ['healthkiosk.claimspilot.online'],
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
