import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Path } from "react-native-skia";
import {
  CartesianChart,
  useAnimatedPath,
  useLinePath,
  type PathAnimationConfig,
  type PointsArray,
} from "victory-native";

const NAMES = ["timing", "spring"] as const;

type AnimationName = (typeof NAMES)[number];

const ANIMATIONS: Record<AnimationName, PathAnimationConfig> = {
  timing: { type: "timing", duration: 500 },
  spring: { type: "spring", damping: 10, stiffness: 100 },
};

const WEEKS = [
  [12, 28, 22, 46, 38, 41, 18, 30],
  [34, 20, 40, 26, 48, 30, 42, 24],
  [20, 36, 30, 18, 26, 44, 36, 40],
].map((week) => week.map((sessions, day) => ({ day, sessions })));

function AnimatedLine({
  points,
  animation,
}: {
  points: PointsArray;
  animation: AnimationName;
}) {
  const { path } = useLinePath(points, { curveType: "natural" });
  const animatedPath = useAnimatedPath(path, ANIMATIONS[animation]);

  return (
    <Path
      path={animatedPath}
      style="stroke"
      color="#0a84ff"
      strokeWidth={3}
      strokeCap="round"
    />
  );
}

/**
 * Weekly sessions as a morphing line
 *
 * A smooth blue line of sessions per day over eight days, with y from 0 to 50.
 * Next week swaps the data and the line morphs to the new shape. Chips pick
 * timing or spring.
 */
export default function AnimatedPathsDataChange() {
  const [animation, setAnimation] = useState<AnimationName>("spring");
  const [week, setWeek] = useState(0);
  const dark = useColorScheme() === "dark";
  const data = WEEKS[week] ?? [];

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {NAMES.map((name) => {
          const selected = name === animation;
          return (
            <Pressable
              key={name}
              role="radio"
              aria-checked={selected}
              onPress={() => setAnimation(name)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: selected
                  ? dark
                    ? "#f3f4f7"
                    : "#0b1437"
                  : dark
                    ? "#ffffff1a"
                    : "#0000000d",
              }}
            >
              <Text
                style={{
                  color: selected
                    ? dark
                      ? "#0b1437"
                      : "#ffffff"
                    : dark
                      ? "#e4e4e7"
                      : "#27272a",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          role="button"
          onPress={() => setWeek((value) => (value + 1) % WEEKS.length)}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: dark ? "#ffffff1a" : "#0000000d",
          }}
        >
          <Text
            style={{
              color: dark ? "#e4e4e7" : "#27272a",
              fontSize: 13,
              fontWeight: "600",
            }}
          >
            Next week
          </Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={data}
          xKey="day"
          yKeys={["sessions"]}
          domain={{ y: [0, 50] }}
          domainPadding={{ top: 8, bottom: 8 }}
        >
          {({ points }) => (
            <AnimatedLine points={points.sessions} animation={animation} />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
