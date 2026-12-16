import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Candlestick, CartesianChart } from "victory-native";

const RATIOS = [0.3, 0.6, 0.9];

const price = (t: number) => 100 + 8 * Math.sin(t / 4) + 3 * Math.sin(t * 1.7);

// 24 trading days: each day opens where the day before closed.
const DATA = Array.from({ length: 24 }, (_, index) => {
  const open = price(index);
  const close = price(index + 1);
  return {
    day: index + 1,
    open,
    close,
    high: Math.max(open, close) + 1 + 2 * Math.abs(Math.sin(index * 2.3)),
    low: Math.min(open, close) - 1 - 2 * Math.abs(Math.cos(index * 1.9)),
  };
});

/**
 * Candlesticks with adjustable width
 *
 * Open, high, low and close prices for 24 trading days as candlesticks. Chips
 * set the candle ratio to 0.3, 0.6 or 0.9, which changes how wide the candles
 * are.
 */
export default function CandlestickRatio() {
  const [candleRatio, setCandleRatio] = useState(0.6);
  const dark = useColorScheme() === "dark";
  const text = dark ? "#e4e4e7" : "#27272a";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ color: text, fontSize: 13 }}>candleRatio</Text>
        {RATIOS.map((ratio) => {
          const selected = ratio === candleRatio;
          return (
            <Pressable
              key={ratio}
              role="radio"
              aria-checked={selected}
              onPress={() => setCandleRatio(ratio)}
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
                  color: selected ? (dark ? "#0b1437" : "#ffffff") : text,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {ratio}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <CartesianChart
          data={DATA}
          xKey="day"
          yKeys={["open", "high", "low", "close"]}
          categoryLayout="band"
        >
          {({ points, chartBounds }) => (
            <Candlestick
              openPoints={points.open}
              highPoints={points.high}
              lowPoints={points.low}
              closePoints={points.close}
              chartBounds={chartBounds}
              candleRatio={candleRatio}
              candleColors={{ positive: "#24a148", negative: "#ff453a" }}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
