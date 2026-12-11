import * as React from "react";
import { Platform } from "react-native";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationThemeProvider,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useChartTheme } from "../../design";
import { ThemeSwitcher } from "../../components/gallery/ThemeSwitcher";

// A Gallery example opened by deep link still gets the index below it.
export const unstable_settings = { initialRouteName: "index" };

export default function GalleryLayout() {
  return (
    <ThemeProvider>
      <GalleryStack />
    </ThemeProvider>
  );
}

function GalleryStack() {
  const { colors, scheme } = useChartTheme();
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  // The native stack sets the iOS header's interface style from `dark`, and
  // the header's glass buttons follow that style, not the system's.
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.outline,
      notification: colors.negative,
    },
  };
  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          // iOS draws header buttons on glass that takes its shade from
          // the content behind it; the accent falls below 4.5:1 on dark
          // glass, so iOS uses the text colour, as its back button does.
          headerTintColor: Platform.OS === "ios" ? colors.text : colors.accent,
          headerTitleStyle: { color: colors.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
          headerRight: ({ tintColor }) => (
            <ThemeSwitcher tintColor={tintColor} />
          ),
          // iOS 26 turns on a full-screen back swipe, which takes horizontal
          // drags from chart press gestures. The edge swipe still works.
          // The root stack's `gallery` screen turns it off too.
          fullScreenGestureEnabled: false,
        }}
      />
    </NavigationThemeProvider>
  );
}
