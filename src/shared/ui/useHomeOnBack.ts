import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler } from 'react-native';

/**
 * Android Back on a screen opened directly (notification, deep link) has nothing to pop.
 * Go to Lịch instead of leaving the app. Open modals and sheets handle Back before this runs.
 */
export function useHomeOnBack() {
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (router.canGoBack()) return false;
      router.replace('/');
      return true;
    });
    return () => subscription.remove();
  }, []));
}
