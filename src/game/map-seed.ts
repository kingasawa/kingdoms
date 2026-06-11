import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const MAP_SEED_KEY = 'genesis-of-kingdoms:map-seed:v1';

function createMapSeed(): string {
  const bytes = new Uint8Array(16);
  const crypto = globalThis.crypto;

  if (crypto?.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function getStoredSeed(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return globalThis.localStorage?.getItem(MAP_SEED_KEY) ?? null;
  }

  return AsyncStorage.getItem(MAP_SEED_KEY);
}

async function storeSeed(seed: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(MAP_SEED_KEY, seed);
    return;
  }

  await AsyncStorage.setItem(MAP_SEED_KEY, seed);
}

export async function getOrCreateMapSeed(): Promise<string> {
  const stored = await getStoredSeed();

  if (stored) {
    return stored;
  }

  const seed = createMapSeed();
  await storeSeed(seed);
  return seed;
}
