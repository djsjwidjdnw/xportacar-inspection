// Compact language picker for the screens before sign-in (login): the same
// setter as the profile screen's picker, so the choice is remembered and, once
// signed in, written to the profile. Native names, no flags, so all four fit
// on a 360 dp phone.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SUPPORTED, useTranslation, type Locale } from "../lib/i18n";
import { theme } from "../lib/theme";

const NATIVE_NAMES: Record<Locale, string> = { en: "English", de: "Deutsch", ar: "العربية", fr: "Français" };

export function LanguagePills() {
  const { locale, setLocale, switchingLocale } = useTranslation();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {SUPPORTED.map((code) => {
        const on = locale === code;
        return (
          <Pressable
            key={code}
            onPress={() => { if (!on) void setLocale(code); }}
            disabled={switchingLocale}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: switchingLocale }}
            accessibilityLabel={NATIVE_NAMES[code]}
            hitSlop={6}
            style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && !on && { opacity: 0.7 }]}
          >
            <Text style={[styles.text, on && styles.textOn]}>{NATIVE_NAMES[code]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  pill: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999,
    borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.white,
  },
  pillOn: { borderColor: theme.colors.brand, backgroundColor: theme.colors.brandLight },
  text: { fontSize: 12, fontWeight: "600", color: theme.colors.textMuted },
  textOn: { color: theme.colors.brand },
});
