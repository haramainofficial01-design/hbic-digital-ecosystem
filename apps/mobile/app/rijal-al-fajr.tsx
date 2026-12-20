import { Stack, useRouter } from "expo-router";
import { Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { AppButton } from "../src/components/AppButton";

const url = "https://hbic.ca/rijal-al-fajr";
export default function FajrRegistration() {
  const router = useRouter();
  return <SafeAreaView style={{ flex: 1, backgroundColor: "#09283b" }}>
    {/* Light status text stays legible on the navy header in light appearance. */}
    <Stack.Screen options={{ statusBarStyle: "light" }} />
    <AppButton label="Back" icon="chevron-back" onPress={() => router.canGoBack() ? router.back() : router.replace("/" as never)} />
    <WebView source={{ uri: url }} sharedCookiesEnabled={false}
      onShouldStartLoadWithRequest={({ url: next }) => {
        if (next === url || next === "about:blank") return true;
        if (next.startsWith("https://hbic.ca/")) void Linking.openURL(next);
        return false;
      }}
      renderError={() => <AppButton label="Open registration in browser" onPress={() => Linking.openURL(url)} />} />
  </SafeAreaView>;
}
