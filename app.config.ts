import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withGradleProperties } from 'expo/config-plugins';

const config: ExpoConfig = {
  name: 'LockIn',
  slug: 'lockin',
  version: '1.0.0',
  scheme: 'lockin',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  android: {
    package: 'com.lockin4everyung.lockin',
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
  },
  plugins: ['expo-router', 'expo-secure-store', '@react-native-community/datetimepicker', 'expo-notifications'],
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
