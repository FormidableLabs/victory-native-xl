/**
 * Seeded streams for the Live data examples. Each stream returns the next
 * sample on every `next()` call; a screen calls it from a timer. The same
 * seed gives the same sequence, so a run repeats.
 * Source: synthetic. Units: signal 0–100 (no unit), price in USD, ECG
 * amplitude in arbitrary units with bpm, metrics in %, requests per second
 * and ms. Size: unbounded, one sample per `next()`.
 */
import { createRandom } from "../seeded";

/** A sensor-style signal: a slow wave, a wandering drift and noise. */
export function createSignalStream(seed: number) {
  const random = createRandom(seed);
  let tick = 0;
  let drift = 0;
  return {
    next() {
      drift = drift * 0.97 + random.normal(0, 0.6);
      const value =
        50 + 18 * Math.sin(tick / 25) + 6 * Math.sin(tick / 7) + drift * 3;
      tick += 1;
      return { tick: tick - 1, value: Math.round(value * 100) / 100 };
    },
  };
}

/** A price: a random walk with a little pull back toward `start`. */
export function createPriceStream(
  seed: number,
  { start = 182.4, volatility = 0.0016 } = {},
) {
  const random = createRandom(seed);
  let price = start;
  let tick = 0;
  return {
    next() {
      const pull = ((start - price) / start) * 0.02;
      price *= 1 + pull + random.normal(0, volatility);
      tick += 1;
      return { tick: tick - 1, price: Math.round(price * 100) / 100 };
    },
  };
}

// One heartbeat as a sum of Gaussian bumps (P, Q, R, S, T waves), phase 0..1.
const WAVES = [
  { at: 0.2, width: 0.025, height: 0.12 },
  { at: 0.37, width: 0.01, height: -0.15 },
  { at: 0.4, width: 0.012, height: 1 },
  { at: 0.43, width: 0.012, height: -0.28 },
  { at: 0.66, width: 0.045, height: 0.3 },
] as const;

const beatShape = (phase: number) =>
  WAVES.reduce(
    (sum, wave) =>
      sum + wave.height * Math.exp(-(((phase - wave.at) / wave.width) ** 2)),
    0,
  );

/** An ECG-style trace sampled `sampleRate` times a second. */
export function createHeartbeatStream(seed: number, sampleRate = 60) {
  const random = createRandom(seed);
  let tick = 0;
  let phase = 0;
  let bpm = 72;
  return {
    next() {
      bpm = Math.min(96, Math.max(58, bpm + random.normal(0, 0.15)));
      phase += bpm / 60 / sampleRate;
      if (phase >= 1) phase -= 1;
      const value = beatShape(phase) + random.normal(0, 0.012);
      tick += 1;
      return {
        tick: tick - 1,
        value: Math.round(value * 1000) / 1000,
        bpm: Math.round(bpm),
      };
    },
  };
}

/** Service metrics: CPU and memory in %, requests per second, p95 latency. */
export function createMetricsStream(seed: number) {
  const random = createRandom(seed);
  let tick = 0;
  let load = 0.45;
  let memory = 52;
  return {
    next() {
      load += (0.45 - load) * 0.03 + random.normal(0, 0.04);
      load = Math.min(0.95, Math.max(0.1, load));
      memory += (55 - memory) * 0.02 + random.normal(0, 0.6);
      memory = Math.min(92, Math.max(35, memory));
      const requests = Math.round(800 * load + random.normal(0, 25));
      const latency = Math.round(60 + 220 * load ** 3 + random.range(0, 15));
      tick += 1;
      return {
        tick: tick - 1,
        cpu: Math.round(load * 1000) / 10,
        memory: Math.round(memory * 10) / 10,
        requests,
        latency,
      };
    },
  };
}
