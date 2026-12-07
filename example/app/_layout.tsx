import { Stack } from "expo-router";
import * as React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useAssets } from "expo-asset";
import { Image } from "expo-image";
import { useDarkMode } from "react-native-dark";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { appColors } from "../consts/colors";

const titleCaseName = (name: string) =>
  name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export default function Layout() {
  const isDark = useDarkMode();
  const [assets] = useAssets([require("../assets/victory.png")]);
  const logo = assets?.[0];

  return (
    <GestureHandlerRootView style={styles.layout}>
      <View style={styles.layout}>
        <Stack
          screenOptions={{
            headerTransparent: Boolean(Platform.OS === "ios"),
            headerBlurEffect: isDark ? "dark" : "light",
            scrollEdgeEffects:
              Platform.OS === "ios"
                ? {
                    top: "hidden",
                    bottom: "hidden",
                    left: "hidden",
                    right: "hidden",
                  }
                : undefined,
            headerStyle: {
              backgroundColor:
                Platform.OS === "android"
                  ? isDark
                    ? appColors.androidHeader.dark
                    : appColors.androidHeader.light
                  : undefined,
            },
            headerTitle: ({ children }) => {
              return (
                logo && (
                  <>
                    <Image
                      style={{ width: 24, height: 24 }}
                      source={{ uri: logo.uri }}
                    />
                    {
                      <Text
                        style={{
                          marginHorizontal: Platform.select({
                            ios: 5,
                            android: 8,
                          }),
                          fontSize: 16,
                          color: appColors.tint,
                        }}
                      >
                        {titleCaseName(children)}
                      </Text>
                    }
                  </>
                )
              );
            },
            headerTintColor: appColors.tint,
          }}
        >
          <Stack.Screen
            name="gallery"
            // The Gallery stack sets why in its own layout.
            options={{ headerShown: false, fullScreenGestureEnabled: false }}
          />
        </Stack>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  layout: {
    flex: 1,
    backgroundColor: appColors.viewBackground.light,
    $dark: { backgroundColor: appColors.viewBackground.dark },
  },
});
