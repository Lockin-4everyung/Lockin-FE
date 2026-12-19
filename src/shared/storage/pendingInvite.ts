import AsyncStorage from '@react-native-async-storage/async-storage';

const key = 'lockin.pending-invite';
let token: string | null | undefined;

export async function getPendingInvite() {
  if (token === undefined) token = await AsyncStorage.getItem(key);
  return token;
}

export async function savePendingInvite(value: string) {
  token = value;
  await AsyncStorage.setItem(key, value);
}

export async function clearPendingInvite() {
  token = null;
  await AsyncStorage.removeItem(key);
}
