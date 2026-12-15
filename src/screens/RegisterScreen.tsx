import { useState, useRef } from "react";
import {
  Alert, Image, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import Constants from "expo-constants";
import { Icon } from "../components/Icon";
import { KeyboardAwareScroll } from "../components/KeyboardAwareScroll";

import { supabase } from "../lib/supabase";
import { theme } from "../lib/theme";
import { useTranslation } from "../lib/i18n";
import { notifyPermissionOff } from "../lib/ui";

// Web origin for the admin notification webhook. Ships inside the OTA manifest
// (expo.extra), so it stays OTA-updatable without a native rebuild.
const WEB_URL =
  (Constants.expoConfig?.extra as { webUrl?: string } | undefined)?.webUrl ??
  "https://xportacar.com";

// API calls go straight to www: the apex answers with a redirect, and a POST
// body (the photo) should not depend on the client re-sending it.
const API_URL = WEB_URL.replace(/^https:\/\/xportacar\.com/, "https://www.xportacar.com");

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function RegisterScreen({
  navigation,
}: {
  navigation: { navigate: (s: string) => void; goBack: () => void };
}) {
  const { t, locale } = useTranslation();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [experience, setExperience] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [confirmStandards, setConfirmStandards] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const emailFieldRef = useRef<TextInput>(null);
  const passwordFieldRef = useRef<TextInput>(null);
  const confirmPasswordFieldRef = useRef<TextInput>(null);
  const phoneFieldRef = useRef<TextInput>(null);
  const countryFieldRef = useRef<TextInput>(null);
  const cityFieldRef = useRef<TextInput>(null);
  const experienceFieldRef = useRef<TextInput>(null);
  const [loading, setLoading] = useState(false);

  const pickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        // This is the photo library, not the camera (it used to say "Camera
        // disabled"), with a shortcut to the phone's Settings (W-7).
        notifyPermissionOff(t("submit.photosOff"), t("submit.photosOffBody"), t("submit.openSettings"), t("common.cancel"));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        allowsEditing: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      setPhotoUri(result.assets[0].uri);
    } catch {
      /* best-effort — never block signup on the optional photo */
    }
  };

  const submit = async () => {
    if (loading) return;

    // a. Client-side validation.
    if (!fullName.trim() || !email.trim() || !password) {
      Alert.alert(t("isignup.errMissing"));
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      Alert.alert(t("isignup.errEmail"));
      return;
    }
    if (password.length < 8) {
      Alert.alert(t("isignup.errPwd"));
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert(t("isignup.errMatch"));
      return;
    }
    if (confirmStandards !== true) {
      Alert.alert(t("isignup.errConfirm"));
      return;
    }

    setLoading(true);

    // b. Register on the server. With e-mail confirmation on there is no
    //    session yet, so this app could not save its own profile, photo or
    //    application (RLS) — the server does it with the service role, sends
    //    the welcome e-mail, alerts the admins and returns a short-lived token
    //    for the optional ID photo.
    type RegisterResponse = { ok?: boolean; error?: string; needsConfirm?: boolean; uploadToken?: string };
    let res: RegisterResponse;
    try {
      const r = await fetch(`${API_URL}/api/auth/register-inspector`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          phone,
          country,
          city,
          experience,
          confirmedStandards: true,
          locale,
        }),
      });
      res = (await r.json().catch(() => ({ ok: false }))) as RegisterResponse;
    } catch {
      setLoading(false);
      Alert.alert(t("isignup.failed"), t("isignup.tryAgain"));
      return;
    }
    if (!res.ok) {
      setLoading(false);
      Alert.alert(t("isignup.failed"), res.error ?? t("isignup.tryAgain"));
      return;
    }

    // c. Optional ID photo (best-effort, never blocks signup).
    if (photoUri && res.uploadToken) {
      try {
        const fd = new FormData();
        fd.append("token", res.uploadToken);
        fd.append("photo", { uri: photoUri, name: "idphoto.jpg", type: "image/jpeg" } as unknown as Blob);
        await fetch(`${API_URL}/api/inspector/id-photo`, { method: "POST", body: fd });
      } catch {
        /* best-effort */
      }
    }

    // d. Confirmation off → sign straight in (RootNavigator then switches to
    //    the dashboard). Confirmation on → tell them to check their inbox.
    if (!res.needsConfirm) {
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setLoading(false);
      if (!signInErr) return;
    }
    setLoading(false);
    Alert.alert(t("isignup.checkEmailTitle"), t("isignup.checkEmailBody"));
    navigation.goBack();
  };

  return (
    <KeyboardAwareScroll contentContainerStyle={styles.container}>
      <Pressable onPress={() => navigation.goBack()} hitSlop={8} style={styles.backRow}>
        <Icon name="chevron-forward" size={16} color={theme.colors.brand} style={styles.backIcon} />
        <Text style={styles.backText}>{t("isignup.haveAccount")}</Text>
      </Pressable>

      <View style={styles.logoWrap}>
        <Image source={require("../../assets/logo.jpg")} style={styles.logo} resizeMode="contain" />
      </View>

      <Text style={styles.tagline}>{t("auth.portal")}</Text>
      <Text style={styles.title}>{t("isignup.title")}</Text>
      <Text style={styles.subtitle}>{t("isignup.subtitle")}</Text>

      <View style={styles.field}>
        <Text style={styles.label}>{t("isignup.fullName")}</Text>
        <View style={styles.inputWrap}>
          <Icon name="create-outline" size={16} color={theme.colors.textLight} style={styles.inputIcon} />
          <TextInput
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailFieldRef.current?.focus()}
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
            placeholderTextColor={theme.colors.textLight}
            style={styles.input}
            placeholder="Klaus Weber"
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("auth.email")}</Text>
        <View style={styles.inputWrap}>
          <Icon name="mail-outline" size={16} color={theme.colors.textLight} style={styles.inputIcon} />
          <TextInput
            ref={emailFieldRef}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordFieldRef.current?.focus()}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholderTextColor={theme.colors.textLight}
            style={styles.input}
            placeholder="you@company.com"
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("auth.password")}</Text>
        <View style={styles.inputWrap}>
          <Icon name="lock-closed-outline" size={16} color={theme.colors.textLight} style={styles.inputIcon} />
          <TextInput
            ref={passwordFieldRef}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmPasswordFieldRef.current?.focus()}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry={!showPw}
            autoComplete="password-new"
            placeholderTextColor={theme.colors.textLight}
            style={styles.input}
            placeholder="••••••••"
          />
          <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={8} style={styles.eyeBtn}>
            <Icon name={showPw ? "eye-off-outline" : "eye-outline"} size={18} color={theme.colors.textLight} />
          </Pressable>
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("isignup.confirm")}</Text>
        <View style={styles.inputWrap}>
          <Icon name="lock-closed-outline" size={16} color={theme.colors.textLight} style={styles.inputIcon} />
          <TextInput
            ref={confirmPasswordFieldRef}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => phoneFieldRef.current?.focus()}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry={!showPw}
            autoComplete="password-new"
            placeholderTextColor={theme.colors.textLight}
            style={styles.input}
            placeholder="••••••••"
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("isignup.phone")} {t("isignup.optional")}</Text>
        <View style={styles.inputWrap}>
          <Icon name="document-text-outline" size={16} color={theme.colors.textLight} style={styles.inputIcon} />
          <TextInput
            ref={phoneFieldRef}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => countryFieldRef.current?.focus()}
            value={phone}
            onChangeText={setPhone}
            autoCapitalize="none"
            keyboardType="phone-pad"
            placeholderTextColor={theme.colors.textLight}
            style={styles.input}
            placeholder="+971 50 123 4567"
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("isignup.country")} {t("isignup.optional")}</Text>
        <View style={styles.inputWrap}>
          <Icon name="globe-outline" size={16} color={theme.colors.textLight} style={styles.inputIcon} />
          <TextInput
            ref={countryFieldRef}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => cityFieldRef.current?.focus()}
            value={country}
            onChangeText={setCountry}
            autoCapitalize="words"
            placeholderTextColor={theme.colors.textLight}
            style={styles.input}
            placeholder="United Arab Emirates"
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("details.city")} {t("isignup.optional")}</Text>
        <View style={styles.inputWrap}>
          <Icon name="globe-outline" size={16} color={theme.colors.textLight} style={styles.inputIcon} />
          <TextInput
            ref={cityFieldRef}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => experienceFieldRef.current?.focus()}
            value={city}
            onChangeText={setCity}
            autoCapitalize="words"
            placeholderTextColor={theme.colors.textLight}
            style={styles.input}
            placeholder="Dubai"
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("isignup.experience")}</Text>
        <TextInput
          ref={experienceFieldRef}
          returnKeyType="default"
          value={experience}
          onChangeText={setExperience}
          multiline
          maxLength={500}
          placeholder={t("isignup.experiencePh")}
          placeholderTextColor={theme.colors.textLight}
          style={[styles.input, styles.textArea]}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("isignup.photo")}</Text>
        <Pressable onPress={pickPhoto} style={({ pressed }) => [styles.photoBtn, pressed && { opacity: 0.92 }]}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
          ) : (
            <>
              <Icon name="cloud-upload-outline" size={20} color={theme.colors.brand} />
              <Text style={styles.photoBtnText}>{t("isignup.photoAdd")}</Text>
            </>
          )}
        </Pressable>
        {photoUri ? (
          <Pressable onPress={pickPhoto} hitSlop={8} style={styles.photoChange}>
            <Text style={styles.photoChangeText}>{t("isignup.photoChange")}</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={() => setConfirmStandards((v) => !v)}
        style={({ pressed }) => [styles.checkRow, pressed && { opacity: 0.85 }]}
      >
        <View style={[styles.checkbox, confirmStandards && styles.checkboxOn]}>
          {confirmStandards ? <Icon name="checkmark" size={14} color={theme.colors.white} /> : null}
        </View>
        <Text style={styles.checkText}>{t("isignup.confirmStandards")}</Text>
      </Pressable>

      <Pressable
        onPress={submit}
        disabled={loading}
        style={({ pressed }) => [styles.btnShadow, pressed && { opacity: 0.92 }]}
      >
        <LinearGradient
          colors={[theme.colors.brand, theme.colors.brandDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.btn}
        >
          <Icon name="log-in-outline" size={18} color={theme.colors.white} />
          <Text style={styles.btnText}>{loading ? t("isignup.creating") : t("isignup.submit")}</Text>
        </LinearGradient>
      </Pressable>
    </KeyboardAwareScroll>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, paddingTop: 16, paddingBottom: 48, backgroundColor: theme.colors.bg },
  backRow:   { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  backIcon:  { transform: [{ rotate: "180deg" }] },
  backText:  { color: theme.colors.brand, fontSize: 13, fontWeight: "800", marginLeft: 4 },
  logoWrap:  { alignItems: "center", marginBottom: 16 },
  logo:      { width: 160, height: 80 },
  tagline:   { fontSize: 11, fontWeight: "800", color: theme.colors.brand, letterSpacing: 1.5, textAlign: "center", textTransform: "uppercase" },
  title:     { fontSize: 26, fontWeight: "800", color: theme.colors.text, textAlign: "center", marginTop: 6 },
  subtitle:  { color: theme.colors.textMuted, fontSize: 13, textAlign: "center", marginTop: 8, marginBottom: 28, lineHeight: 20, paddingHorizontal: 8 },
  field:     { marginBottom: 14 },
  label:     { fontSize: 11, fontWeight: "800", color: theme.colors.textMuted, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 },
  inputWrap: {
    flexDirection: "row", alignItems: "center",
    height: 50, borderRadius: theme.radius.lg, borderWidth: 1,
    borderColor: theme.colors.border, backgroundColor: theme.colors.white,
    paddingHorizontal: 14,
  },
  inputIcon: { marginRight: 10 },
  input:     { flex: 1, fontSize: 15, color: theme.colors.text },
  textArea:  {
    height: 96, borderRadius: theme.radius.lg, borderWidth: 1,
    borderColor: theme.colors.border, backgroundColor: theme.colors.white,
    paddingHorizontal: 14, paddingTop: 12, textAlignVertical: "top",
  },
  eyeBtn:    { padding: 4 },
  photoBtn: {
    height: 96, borderRadius: theme.radius.lg, borderWidth: 1, borderStyle: "dashed",
    borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.white,
    alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8,
    overflow: "hidden",
  },
  photoBtnText: { color: theme.colors.brand, fontSize: 14, fontWeight: "800" },
  photoPreview: { width: "100%", height: "100%" },
  photoChange:  { alignSelf: "center", marginTop: 8 },
  photoChangeText: { color: theme.colors.brand, fontSize: 12, fontWeight: "800" },
  checkRow:  { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 6, marginBottom: 8 },
  checkbox:  {
    width: 22, height: 22, borderRadius: theme.radius.sm, borderWidth: 1.5,
    borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.white,
    alignItems: "center", justifyContent: "center", marginTop: 1,
  },
  checkboxOn: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  checkText: { flex: 1, fontSize: 13, color: theme.colors.textMuted, lineHeight: 19 },
  btnShadow: {
    marginTop: 8,
    borderRadius: theme.radius.lg,
    shadowColor: theme.colors.brand,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  btn:       {
    height: 52, borderRadius: theme.radius.lg, alignItems: "center", justifyContent: "center",
    flexDirection: "row", gap: 8,
  },
  btnText:   { color: theme.colors.white, fontSize: 16, fontWeight: "800", letterSpacing: 0.3 },
  foot:      { fontSize: 12, color: theme.colors.textLight, textAlign: "center", marginTop: 20 },
});
