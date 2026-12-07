import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';

const isWeb = Platform.OS === 'web';

export const getItemAsync = async (key) => {
  if (isWeb) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  return SecureStore.getItemAsync(key);
};

export const setItemAsync = async (key, value) => {
  if (isWeb) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
    return;
  }
  return SecureStore.setItemAsync(key, value);
};

export const deleteItemAsync = async (key) => {
  if (isWeb) {
    try { window.localStorage.removeItem(key); } catch (e) {}
    return;
  }
  return SecureStore.deleteItemAsync(key);
};