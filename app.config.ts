import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withGradleProperties } from 'expo/config-plugins';

const config: ExpoConfig = {
  name: 'LockIn',
  slug: 'lockin',
  version: '1.0.0',
  scheme: 'lockin',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/images/icon.png',
  android: {
    package: 'com.lockin4everyung.lockin',
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-foreground.png',
      backgroundImage: './assets/images/adaptive-background.png',
      backgroundColor: '#0A5FC2',
      monochromeImage: './assets/images/adaptive-monochrome.png',
    },
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    '@react-native-community/datetimepicker',
    ['expo-notifications', { icon: './assets/images/notification-icon.png', color: '#0A5FC2' }],
    ['expo-splash-screen', { image: './assets/images/splash-icon.png', imageWidth: 200, backgroundColor: '#F2F2F7' }],
  ],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://lockin-backend-mgme.onrender.com',
  },
};

export default process.platform === 'win32'
  ? withGradleProperties(config, config => {
    // Windows can reject long object paths even with a current Ninja.
    AndroidConfig.BuildProperties.updateAndroidBuildProperty(config.modResults, 'expo.android.cmakeObjectPathMax', '240');
    return config;
  })
  : config;
