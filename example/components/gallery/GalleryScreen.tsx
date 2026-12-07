import * as React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { Stack } from "expo-router";
import { useChartTheme } from "../../design";

/**
 * The common frame of a Gallery example: the header title, the summary,
 * and a scrolling themed page. Charts go in `<GalleryCard>`s inside it.
 */
export function GalleryScreen({
  title,
  summary,
  children,
  scroll = true,
}: React.PropsWithChildren<{
  title: string;
  summary: string;
  /** Set false for screens whose charts pan horizontally inside a page. */
  scroll?: boolean;
}>) {
  const { colors, space, type } = useChartTheme();
  const content = (
    <>
      <Text style={[type.body, { color: colors.textMuted }]}>{summary}</Text>
      {children}
    </>
  );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title }} />
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ padding: space.l, gap: space.l }}
        >
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.flex, { padding: space.l, gap: space.l }]}>
          {content}
        </View>
      )}
    </View>
  );
}

/** A themed card: filled on Apple-inspired, outlined elsewhere. */
export function GalleryCard({
  title,
  subtitle,
  children,
  style,
  testID,
}: React.PropsWithChildren<{
  title?: string;
  subtitle?: string;
  style?: ViewStyle;
  testID?: string;
}>) {
  const theme = useChartTheme();
  const { colors, radii, space, type } = theme;
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.outline,
          borderWidth: theme.cardBorderWidth,
          borderRadius: radii.card,
          padding: space.l,
          gap: space.s,
        },
        style,
      ]}
    >
      {title ? (
        <Text style={[type.title, { color: colors.text }]}>{title}</Text>
      ) : null}
      {subtitle ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/**
 * A row of options with one selected, for ranges and chart styles. Each
 * option's test ID is `${testID}-${option.id}`.
 */
export function GallerySegmented<Id extends string>({
  options,
  selected,
  onSelect,
  testID,
}: {
  options: readonly { id: Id; label: string }[];
  selected: Id | null;
  onSelect: (id: Id) => void;
  testID: string;
}) {
  const { colors, radii, space, type } = useChartTheme();
  return (
    <View style={[styles.row, { gap: space.s }]}>
      {options.map((option) => {
        const active = option.id === selected;
        return (
          <Pressable
            key={option.id}
            testID={`${testID}-${option.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.id)}
            style={[
              styles.segment,
              {
                borderRadius: radii.control,
                borderColor: colors.accent,
                backgroundColor: active ? colors.accent : "transparent",
                paddingVertical: space.s,
              },
            ]}
          >
            <Text
              style={[
                type.caption,
                {
                  color: active ? colors.onAccent : colors.accent,
                  fontWeight: "600",
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** An outlined themed button, for actions such as Replay. */
export function GalleryButton({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID: string;
}) {
  const { colors, radii, space, type } = useChartTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.button,
        {
          borderRadius: radii.control,
          borderColor: colors.accent,
          paddingHorizontal: space.m,
          paddingVertical: space.s,
        },
      ]}
    >
      <Text style={[type.caption, { color: colors.accent, fontWeight: "600" }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row" },
  segment: { flex: 1, borderWidth: 1, alignItems: "center" },
  button: { borderWidth: 1, alignSelf: "flex-start" },
});
