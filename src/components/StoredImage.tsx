// An expo-image that can also show a private seller-document photo: local
// files and public photo URLs load directly; a vehicle-documents URL is
// exchanged for a short-lived signed URL first (see lib/vehicleDocs).
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image, type ImageContentFit, type ImageStyle } from "expo-image";
import { useDisplayUri } from "../lib/vehicleDocs";
import { theme } from "../lib/theme";

export function StoredImage({
  uri, style, contentFit = "cover",
}: { uri: string | null | undefined; style?: StyleProp<ImageStyle>; contentFit?: ImageContentFit }) {
  const display = useDisplayUri(uri);
  if (!display) {
    return (
      <View style={[style as StyleProp<ViewStyle>, styles.wait]}>
        <ActivityIndicator size="small" color={theme.colors.brand} />
      </View>
    );
  }
  return <Image source={{ uri: display }} style={style} contentFit={contentFit} />;
}

const styles = StyleSheet.create({
  wait: { alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.bg },
});
