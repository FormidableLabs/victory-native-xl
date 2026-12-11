import { View } from "react-native";
import { Candlestick, CartesianChart } from "victory-native";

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
    volume: Math.round(600 + 1800 * Math.abs(Math.sin(index * 0.9))),
  };
});

const MAX_VOLUME = Math.max(...DATA.map((day) => day.volume));

/**
 * Candlesticks faded by trading volume
 *
 * Open, high, low and close prices for 24 trading days as candlesticks. Days
 * with low trading volume are faded and high volume days are solid.
 */
export default function CandlestickOptions() {
  return (
    <View style={{ height: 300 }}>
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
            candleColors={{ positive: "#24a148", negative: "#ff453a" }}
            // Fade the candles of quiet days: datumIndex is the day's index
            // in DATA.
            candleOptions={({ datumIndex }) => {
              const opacity =
                (DATA[datumIndex]?.volume ?? MAX_VOLUME) / MAX_VOLUME;
              return { body: { opacity }, wick: { opacity } };
            }}
          />
        )}
      </CartesianChart>
    </View>
  );
}
