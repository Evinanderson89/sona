import { Pressable, Text } from "react-native";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { theme } from "../lib/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.bg },
          headerTintColor: theme.colors.text,
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: theme.colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="practice"
          options={{ title: "Practice Arena" }}
        />
        <Stack.Screen
          name="calibrate"
          options={{ title: "", headerBackVisible: false }}
        />
        <Stack.Screen name="interview/index" options={{ title: "Interviews" }} />
        <Stack.Screen name="interview/new" options={{ title: "Interview" }} />
        <Stack.Screen
          name="interview/[id]"
          options={{
            title: "Interview prep",
            // The way out when this page was opened from a link or a refresh.
            headerRight: () => (
              <Pressable
                accessibilityRole="link"
                onPress={() => router.navigate("/interview")}
                style={{ padding: 12 }}
              >
                <Text style={{ color: theme.colors.accent }}>All</Text>
              </Pressable>
            ),
          }}
        />
        <Stack.Screen name="interview/session" options={{ title: "Practice interview" }} />
      </Stack>
    </SafeAreaProvider>
  );
}
