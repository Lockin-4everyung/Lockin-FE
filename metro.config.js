const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (process.env.NODE_ENV === 'development' && process.env.EXPO_PUBLIC_MOCK === '1') {
  config.resolver.resolveRequest = (context, name, platform) => {
    if ((name === 'expo-secure-store' && context.originModulePath.endsWith('session.ts')) ||
        (name === '@react-native-async-storage/async-storage' && context.originModulePath.endsWith('pendingInvite.ts'))) {
      return { type: 'sourceFile', filePath: require.resolve('./src/shared/api/mock/store.ts') };
    }
    return context.resolveRequest(context, name, platform);
  };
}

module.exports = config;
