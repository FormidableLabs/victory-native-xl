import * as React from "react";
import {
  type ColorValue,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  familyNames,
  themeFamilies,
  useChartTheme,
  useThemeControls,
  type Appearance,
} from "../../design";

const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/**
 * The Gallery header button and the sheet that switches theme.
 * `tintColor` is the header's tint for the button label.
 */
export function ThemeSwitcher({ tintColor }: { tintColor?: ColorValue }) {
  const theme = useChartTheme();
  const { family, appearance, setFamily, setAppearance } = useThemeControls();
  const [open, setOpen] = React.useState(false);
  const { colors, radii, space, type } = theme;

  const option = (
    testID: string,
    label: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={testID}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.option,
        {
          borderRadius: radii.control,
          borderColor: selected ? colors.accent : colors.outline,
          backgroundColor: selected ? colors.accent : colors.surfaceMuted,
          paddingVertical: space.s,
          paddingHorizontal: space.m,
        },
      ]}
    >
      <Text
        style={[
          type.caption,
          { color: selected ? colors.onAccent : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <>
      <Pressable
        testID="gallery-theme-button"
        accessibilityRole="button"
        accessibilityLabel={`Theme: ${theme.name}, ${theme.scheme}`}
        hitSlop={8}
        onPress={() => setOpen(true)}
      >
        <Text
          style={[
            type.body,
            { color: tintColor ?? colors.accent, fontWeight: "600" },
          ]}
        >
          Theme
        </Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          testID="gallery-theme-backdrop"
          style={styles.backdrop}
          onPress={() => setOpen(false)}
        >
          <Pressable
            testID="gallery-theme-sheet"
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                borderRadius: radii.card,
                borderColor: colors.outline,
                borderWidth: theme.cardBorderWidth,
                padding: space.l,
                gap: space.m,
              },
            ]}
          >
            <Text style={[type.title, { color: colors.text }]}>Theme</Text>
            <View style={[styles.row, { gap: space.s }]}>
              {themeFamilies.map((id) =>
                option(
                  `gallery-theme-family-${id}`,
                  familyNames[id],
                  family === id,
                  () => setFamily(id),
                ),
              )}
            </View>
            <Text style={[type.title, { color: colors.text }]}>Appearance</Text>
            <View style={[styles.row, { gap: space.s }]}>
              {APPEARANCES.map(({ id, label }) =>
                option(
                  `gallery-theme-appearance-${id}`,
                  label,
                  appearance === id,
                  () => setAppearance(id),
                ),
              )}
            </View>
            <Text
              testID="gallery-theme-current"
              style={[type.caption, { color: colors.textMuted }]}
            >
              {`${theme.name}, ${theme.scheme}`}
            </Text>
            {option("gallery-theme-done", "Done", false, () => setOpen(false))}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 16,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    marginBottom: 24,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  option: {
    borderWidth: 1,
    alignItems: "center",
  },
});
