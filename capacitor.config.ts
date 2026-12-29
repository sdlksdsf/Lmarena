import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Change this to a reverse-DNS identifier you control before store submission.
  appId: 'app.aintflix.mobile',
  appName: 'AintFlix',
  webDir: 'dist',
  backgroundColor: '#07070b',
  android: {
    allowMixedContent: false,
  },
};

export default config;
