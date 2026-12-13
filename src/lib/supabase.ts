// Supabase client + SecureStore-backed session persistence for the
// XportACar mobile apps.

import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { Platform } from "react-native";

const extra = (Constants.expoConfig?.extra ?? {}) as { supabaseUrl?: string; supabaseAnonKey?: string };
const SUPABASE_URL =
  extra.supabaseUrl ?? "https://klettmjnnttajdyajafn.supabase.co";
const SUPABASE_ANON_KEY =
  extra.supabaseAnonKey ?? "sb_publishable_rawIwWZv12q9_VxVuaMOWQ_A2oXTEJ_";

// The Supabase session (access + refresh token + user) is larger than the
// 2048 bytes SecureStore guarantees ("Value being stored in SecureStore is
// larger than 2048 bytes … may throw in a future SDK"), so on iOS/Android it
// is kept in SecureStore in chunks: <key>__0 … <key>__n-1 plus <key>__n (the
// count). A value stored the old way (one item under <key>) is still read and
// is replaced on the next write. Keys allow [A-Za-z0-9._-] only.
const CHUNK = 1800;
const countKey = (key: string) => `${key}__n`;
const partKey = (key: string, i: number) => `${key}__${i}`;

async function nativeGet(key: string): Promise<string | null> {
  const n = Number(await SecureStore.getItemAsync(countKey(key)));
  if (n > 0) {
    const parts: string[] = [];
    for (let i = 0; i < n; i++) {
      const part = await SecureStore.getItemAsync(partKey(key, i));
      if (part == null) return null; // incomplete write: treat as signed out
      parts.push(part);
    }
    return parts.join("");
  }
  return (await SecureStore.getItemAsync(key)) ?? null; // legacy single item
}

async function nativeSet(key: string, value: string): Promise<void> {
  const n = Math.max(1, Math.ceil(value.length / CHUNK));
  const old = Number(await SecureStore.getItemAsync(countKey(key))) || 0;
  for (let i = 0; i < n; i++) await SecureStore.setItemAsync(partKey(key, i), value.slice(i * CHUNK, (i + 1) * CHUNK));
  await SecureStore.setItemAsync(countKey(key), String(n));
  for (let i = n; i < old; i++) await SecureStore.deleteItemAsync(partKey(key, i));
  await SecureStore.deleteItemAsync(key).catch(() => {}); // drop a legacy single item
}

async function nativeRemove(key: string): Promise<void> {
  const n = Number(await SecureStore.getItemAsync(countKey(key))) || 0;
  for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(partKey(key, i));
  await SecureStore.deleteItemAsync(countKey(key)).catch(() => {});
  await SecureStore.deleteItemAsync(key).catch(() => {});
}

// SecureStore on iOS/Android; localStorage shim on web.
const memoryFallback: Record<string, string> = {};
const SecureStoreAdapter = {
  getItem: async (key: string) => {
    if (Platform.OS === "web") {
      try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return memoryFallback[key] ?? null; }
    }
    return nativeGet(key);
  },
  setItem: async (key: string, value: string) => {
    if (Platform.OS === "web") {
      try { globalThis.localStorage?.setItem(key, value); } catch { memoryFallback[key] = value; }
      return;
    }
    await nativeSet(key, value);
  },
  removeItem: async (key: string) => {
    if (Platform.OS === "web") {
      try { globalThis.localStorage?.removeItem(key); } catch { delete memoryFallback[key]; }
      return;
    }
    await nativeRemove(key);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
