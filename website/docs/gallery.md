# Gallery

The example app has a Gallery: themed, one-file charts that you can copy into an app. Each example reads on its own. It imports its data, draws its chart, and gets colors, type and spacing from one theme hook.

Data in the Gallery is synthetic and seeded, so every run draws the same chart. Each data module states its seed, units and size in its header.

## Try it in your browser

Open any example in the tables below to run it live on its own page, from the same file the app uses. Each page follows this site's light or dark mode, lets you pick a theme, and links to the source on GitHub. The charts run on the web through React Native Web and CanvasKit; see [Web](./web.md) for what differs there.

## Run it in the example app

1. Start the example app from the repository root: `yarn workspace example ios`, `yarn workspace example android` or `yarn workspace example web`.
2. On the home screen, open **Gallery**.
3. Use **Theme** in the header to switch between the Default, Apple-inspired and Material-inspired themes, in light or dark.

Every example's header comment says which APIs it uses and why. The themes are example code in `example/design/`; they are not part of `victory-native`.

## For agents and tools

- [`example/llms.txt`](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/llms.txt) lists every example with its route, chart type and APIs.
- [`example/gallery.manifest.json`](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/gallery.manifest.json) holds the same data as JSON. It is generated from each example's `meta` export.

## Health & fitness

Steps, heart rate, sleep and workouts from one synthetic person's month.

| Example                                                                                                                                                                    | What it shows                                                                                  | APIs                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [Activity split](/gallery/health/activity-split) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/activity-split.tsx))   | Active minutes by activity as a donut with gaps and rounded corners; tap a slice to select it. | `Pie`, `PolarChart`, `usePolarPressState`                   |
| [Heart rate today](/gallery/health/heart-rate-day) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/heart-rate-day.tsx)) | Hourly heart-rate range as a band behind the average line; press to read an hour.              | `AreaRange`, `CartesianChart`, `Line`, `useChartPressState` |
| [Sleep stages](/gallery/health/sleep-stages) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/sleep-stages.tsx))         | Seven nights as stacked bars of deep, core, REM and awake time; press a night to read it.      | `CartesianChart`, `StackedBar`, `useChartPressState`        |
| [Steps this week](/gallery/health/steps-week) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/steps-week.tsx))          | Daily steps as rounded bars with a goal line; press a bar to read the day.                     | `Bar`, `CartesianChart`, `useChartPressState`               |
| [Today](/gallery/health/today) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/today.tsx))                              | Four KPI tiles with the latest value, the weekly change and a seven-day sparkline.             | `Area`, `CartesianChart`, `Line`                            |
| [Runs](/gallery/health/workouts) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/workouts.tsx))                         | Forty runs as a scatter of distance against pace; press near a point to read the run.          | `CartesianChart`, `Scatter`, `useChartPressState`           |

## Weather & climate

Temperature ranges, rain and humidity for a synthetic city year.

| Example                                                                                                                                                                                          | What it shows                                                                                     | APIs                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [Hourly forecast](/gallery/weather/hourly-forecast) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/weather/hourly-forecast.tsx))                    | Temperature for the next 24 hours as a step line, with the chance of rain; press to read an hour. | `CartesianChart`, `Line`, `useChartPressState`              |
| [Humidity and temperature](/gallery/weather/humidity-temperature) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/weather/humidity-temperature.tsx)) | Monthly mean temperature and relative humidity on two y axes, left and right.                     | `CartesianChart`, `Line`                                    |
| [Precipitation](/gallery/weather/precipitation) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/weather/precipitation.tsx))                          | Monthly rainfall as bars with value labels; the wettest month stands out.                         | `Bar`, `CartesianChart`                                     |
| [Temperature this year](/gallery/weather/temperature-year) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/weather/temperature-year.tsx))            | Daily low-to-high temperature as a band on a UTC time axis; press to read a day.                  | `AreaRange`, `CartesianChart`, `Line`, `useChartPressState` |

## Live data

Seeded streams on a timer: sliding windows, a price ticker, a heart monitor and a dashboard.

| Example                                                                                                                                                                       | What it shows                                                                               | APIs                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Heart monitor](/gallery/live/heart-monitor) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/live/heart-monitor.tsx))             | An ECG-style trace swept across a fixed frame at 60 samples a second, with the live rate.   | `CartesianChart`, `ChartBounds`, `PathPoint`, `buildLinePath`                                                         |
| [Metrics dashboard](/gallery/live/metrics-dashboard) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/live/metrics-dashboard.tsx)) | CPU, memory, requests and latency as four live tiles over the last minute.                  | `Area`, `Bar`, `CartesianChart`, `Line`, `useChartFollowState`                                                        |
| [Price ticker](/gallery/live/price-ticker) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/live/price-ticker.tsx))                | A live price with a last-price line, a price tag and the change since the open.             | `Area`, `CartesianChart`, `CartesianChartRef`, `ChartBounds`, `Line`, `getTransformComponents`, `useChartFollowState` |
| [Sliding window](/gallery/live/sliding-window) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/live/sliding-window.tsx))          | A 10 Hz signal in a 12-second window that follows the newest sample; pan back into history. | `CartesianChart`, `Line`, `useChartFollowState`                                                                       |

## Finance

A synthetic stock's year: candles with indicators, volume, a portfolio, market depth and returns.

| Example                                                                                                                                                                         | What it shows                                                                                          | APIs                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Chart styles](/gallery/finance/chart-styles) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/chart-styles.tsx))            | One stock as filled candles, hollow candles, OHLC bars or a close line.                                | `Area`, `Candlestick`, `CandlestickGeometry`, `CandlestickOptionsFn`, `CartesianChart`, `Line`, `getCandlestickGeometry`                                                                                                     |
| [Market depth](/gallery/finance/market-depth) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/market-depth.tsx))            | An order book as cumulative bid and ask step areas; press a price to read the depth.                   | `Area`, `CartesianChart`, `Line`, `useChartPressState`                                                                                                                                                                       |
| [Portfolio](/gallery/finance/portfolio) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/portfolio.tsx))                     | Account value over a chosen range against a benchmark; press to read the change since the range start. | `Area`, `CartesianChart`, `Line`, `useChartPressState`                                                                                                                                                                       |
| [Daily returns](/gallery/finance/returns-histogram) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/returns-histogram.tsx)) | A year of daily returns as a histogram with a normal curve; press a bar to read it.                    | `Bar`, `CartesianChart`, `binData`, `useChartPressState`                                                                                                                                                                     |
| [Trading chart](/gallery/finance/trading-chart) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/trading-chart.tsx))         | Candles with moving averages and Bollinger bands over volume; pan, pinch and hold for a crosshair.     | `AreaRange`, `Bar`, `Candlestick`, `CartesianChart`, `CartesianChartRef`, `ChartPressState`, `ChartTransformConfig`, `ChartTransformState`, `Line`, `getTransformComponents`, `useChartPressState`, `useChartTransformState` |

## Animation

Entry animations, data morphs and an animated shader fill.

| Example                                                                                                                                                                  | What it shows                                                                                             | APIs                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| [Bars grow](/gallery/animation/bars-grow) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/bars-grow.tsx))          | A week of steps grows from the baseline with a spring or a timing curve; replay to grow again.            | `Bar`, `CartesianChart`                 |
| [Data morph](/gallery/animation/data-morph) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/data-morph.tsx))       | Monthly climate as an area and bars that morph between measures and y domains; replay the last morph.     | `Area`, `Bar`, `CartesianChart`, `Line` |
| [Line draw-on](/gallery/animation/line-draw-on) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/line-draw-on.tsx)) | A year of highs and lows drawn from left to right with a shared value; replay to draw again.              | `CartesianChart`, `Line`                |
| [Shader fill](/gallery/animation/shader) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/shader.tsx))              | Monthly rain as an area filled by an animated runtime shader: a rising water level; replay to fill again. | `Area`, `CartesianChart`, `Line`        |
| [Slices sweep](/gallery/animation/slices-sweep) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/slices-sweep.tsx)) | A donut whose slices sweep in from the top with Pie.Slice animate; replay to sweep again.                 | `Pie`, `PolarChart`                     |

## City & transport

Energy, transit, commuting, traffic and air quality for a synthetic city: the remaining chart types and tap targets.

| Example                                                                                                                                                                       | What it shows                                                                                              | APIs                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Air quality](/gallery/city/air-quality) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/air-quality.tsx))                   | Today's air quality index as a half-ring gauge over its color bands; pick a station.                       | `Pie`, `PolarChart`                                                       |
| [Commute share](/gallery/city/commute-share) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/commute-share.tsx))             | How residents get to work as labelled horizontal bars; tap inside a bar to select it.                      | `CartesianChart`, `HorizontalBar`, `useChartPressState`                   |
| [Energy mix](/gallery/city/energy-mix) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/energy-mix.tsx))                      | Electricity supply by source over a day as a stacked area; press and release to keep an hour.              | `CartesianChart`, `StackedArea`, `useChartPressState`                     |
| [Ridership targets](/gallery/city/ridership-targets) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/ridership-targets.tsx)) | Each line's weekday trips against its target as bullet bars with poor, fair and good bands.                | `CartesianChart`, `HorizontalBar`                                         |
| [Service hours](/gallery/city/service-hours) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/service-hours.tsx))             | First to last train on each line as horizontal range bars, labelled with the hours of service.             | `CartesianChart`, `HorizontalBar`                                         |
| [Station entries](/gallery/city/station-entries) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/station-entries.tsx))       | Weekday entries at 30 stations on a log scale; drag to pan, and the view snaps to a station.               | `Bar`, `CartesianChart`, `ChartTransformConfig`, `useChartTransformState` |
| [Traffic heatmap](/gallery/city/traffic-heatmap) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/traffic-heatmap.tsx))       | Road congestion by weekday and time of day as a grid of stacked cells; tap a cell to read it.              | `CartesianChart`, `StackedBar`, `useChartPressState`                      |
| [Transit by mode](/gallery/city/transit-modes) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/transit-modes.tsx))           | Weekday trips by mode and month as grouped bars; tap a month's bars, or the lane above them, to select it. | `BarGroup`, `CartesianChart`, `useChartPressState`                        |
| [Travel times](/gallery/city/travel-times) ([source](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/travel-times.tsx))                | Minutes by car and by transit to eight destinations as a dot plot, each pair joined by a line.             | `CartesianChart`, `Scatter`                                               |
