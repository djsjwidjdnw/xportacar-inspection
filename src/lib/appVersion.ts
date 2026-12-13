// "v1.0.2" from the running app's config (the store binary's version, or the
// version an OTA update was published for), plus the short update id when an
// OTA update is running, so support can tell exactly which build a user has.
// The label used to be hard-coded "v1.0.0".
import Constants from "expo-constants";
import * as Updates from "expo-updates";

export function appVersionLabel(): string {
  const version = Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "";
  const ota = !Updates.isEmbeddedLaunch && Updates.updateId ? ` · ${Updates.updateId.slice(0, 8)}` : "";
  return `v${version}${ota}`;
}
