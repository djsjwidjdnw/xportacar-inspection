// Locale for Intl dates and numbers in the app language (they were en-GB
// everywhere, so a German or Arabic screen showed "13 Dec 2026"). Same table
// as the buyer app's src/lib/intl.ts. Arabic keeps Western digits, like the web.
import type { Locale } from "./i18n";

const INTL_LOCALES: Record<Locale, string> = {
  en: "en-GB",
  de: "de-DE",
  fr: "fr-FR",
  ar: "ar-AE-u-nu-latn",
};

export function intlLocale(locale: Locale): string {
  return INTL_LOCALES[locale] ?? "en-GB";
}
