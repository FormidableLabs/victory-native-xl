/**
 * Holds the Gallery's theme choice: a family (Default, Apple-inspired,
 * Material-inspired) and an appearance (system, light or dark). The
 * system light/dark setting is the default. The choice lives in memory
 * only, so every launch starts from the same state.
 */
import * as React from "react";
import { useColorScheme } from "react-native";
import { getTheme } from "./themes";
import type { ChartTheme, ColorScheme, ThemeFamily } from "./tokens";

export type Appearance = "system" | ColorScheme;

type ThemeContextValue = {
  theme: ChartTheme;
  family: ThemeFamily;
  appearance: Appearance;
  setFamily: (family: ThemeFamily) => void;
  setAppearance: (appearance: Appearance) => void;
};

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
  initialFamily = "default",
  initialAppearance = "system",
}: React.PropsWithChildren<{
  initialFamily?: ThemeFamily;
  initialAppearance?: Appearance;
}>) {
  const systemScheme = useColorScheme();
  const [family, setFamily] = React.useState(initialFamily);
  const [appearance, setAppearance] = React.useState(initialAppearance);
  const scheme: ColorScheme =
    appearance === "system"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : appearance;

  const value = {
    theme: getTheme(family, scheme),
    family,
    appearance,
    setFamily,
    setAppearance,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

const useThemeContext = () => {
  const context = React.useContext(ThemeContext);
  if (!context) {
    throw new Error("Gallery theme hooks need a <ThemeProvider> above them.");
  }
  return context;
};

/** The active theme's tokens. */
export const useChartTheme = (): ChartTheme => useThemeContext().theme;

/** The theme choice and its setters, for the theme switcher. */
export const useThemeControls = () => {
  const { family, appearance, setFamily, setAppearance } = useThemeContext();
  return { family, appearance, setFamily, setAppearance };
};
