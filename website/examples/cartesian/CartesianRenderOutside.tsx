import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import {
  Circle,
  Text as SkiaText,
  useFont,
  type SkFont,
} from "react-native-skia";
import { CartesianChart, Line, type PointsArray } from "victory-native";
import inter from "../assets/inter-medium.ttf";

type Target = "children" | "renderOutside";

const TARGETS: Target[] = ["children", "renderOutside"];

const DATA = Array.from({ length: 14 }, (_, day) => ({
  day: day + 1,
  price: Math.round(60 + 8 * Math.sin(day / 2) + day * 1.5),
}));

function LatestPrice({
  points,
  font,
  color,
}: {
  points: PointsArray;
  font: SkFont | null;
  color: string;
}) {
  const last = points[points.length - 1];
  if (!last || last.y == null) return null;

  return (
    <>
      <Circle cx={last.x} cy={last.y} r={7} color="#ff375f" />
      <SkiaText
        x={last.x + 12}
        y={last.y + 4}
        text={`$${last.yValue}`}
        font={font}
        color={color}
      />
    </>
  );
}

/**
 * Daily price with latest value marker
 *
 * A pink line of price over 14 days, rising overall. A pink dot and a dollar
 * label mark the last price. Chips draw the marker inside the chart or in
 * renderOutside.
 */
export default function CartesianRenderOutside() {
  const [target, setTarget] = useState<Target>("renderOutside");
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const labelColor = dark ? "#d4d4d8" : "#3f3f46";
  const axis = {
    font,
    labelColor,
    lineColor: dark ? "#ffffff26" : "#00000026",
  };

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {TARGETS.map((item) => {
          const selected = item === target;
          return (
            <Pressable
              key={item}
              role="radio"
              aria-checked={selected}
              onPress={() => setTarget(item)}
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
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="day"
          yKeys={["price"]}
          padding={{ right: 48 }}
          domainPadding={{ top: 12, bottom: 8 }}
          xAxis={axis}
          yAxis={[axis]}
          renderOutside={({ points }) =>
            target === "renderOutside" && (
              <LatestPrice
                points={points.price}
                font={font}
                color={labelColor}
              />
            )
          }
        >
          {({ points }) => (
            <>
              <Line points={points.price} color="#ff375f" strokeWidth={3} />
              {target === "children" && (
                <LatestPrice
                  points={points.price}
                  font={font}
                  color={labelColor}
                />
              )}
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
