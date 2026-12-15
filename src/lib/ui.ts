// Cross-platform dialogs. react-native-web's Alert is a no-op (no dialog, and
// button callbacks never fire), so on web we use the browser's blocking
// window.alert / window.confirm. On native we use Alert.

import { Alert, Linking, Platform } from "react-native";

/**
 * A permission (camera, photos) was refused: say so and offer the app's page in
 * the phone's Settings, where it can be switched back on (W-7). Android asks
 * only once more, iOS never again, so the app cannot ask by itself. Labels
 * come from the caller, translated. On web: a plain alert.
 */
export function notifyPermissionOff(title: string, message: string, settingsLabel: string, cancelLabel: string) {
  if (Platform.OS === "web") {
    notify(title, message);
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: "cancel" },
    { text: settingsLabel, onPress: () => { void Linking.openSettings().catch(() => {}); } },
  ]);
}

export function notify(title: string, message?: string) {
  if (Platform.OS === "web") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = globalThis as any;
    if (typeof g.alert === "function") g.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

/**
 * Resolves true if the user confirms, false otherwise. Works on web + native.
 * Both button labels come from the caller, translated (the cancel button
 * used to say "Cancel" in every language).
 */
export function confirmAsync(
  title: string,
  message: string | undefined,
  confirmLabel: string,
  cancelLabel: string,
  destructive = false,
): Promise<boolean> {
  if (Platform.OS === "web") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = globalThis as any;
    if (typeof g.confirm === "function") {
      return Promise.resolve(!!g.confirm(message ? `${title}\n\n${message}` : title));
    }
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
    ]);
  });
}
