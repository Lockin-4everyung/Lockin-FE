import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'LockIn',
  slug: 'lockin',
  version: '1.0.0',
  scheme: 'lockin',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  android: { package: 'com.lockin4everyung.lockin' },
  plugins: ['expo-router', 'expo-secure-store', '@react-native-community/datetimepicker'],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://lockin-backend-mgme.onrender.com',
  },
};

export default config;
