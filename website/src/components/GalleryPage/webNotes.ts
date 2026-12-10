/** Examples that work only in part on this site, keyed by example id. */
const WEB_NOTES: Readonly<Record<string, string>> = {
  "finance/trading-chart":
    "On a desktop browser, pinch to zoom needs a trackpad or a touch screen.",
  "city/transit-modes":
    "On a wide screen, the first and last months' bars can run past the chart's edges. A narrower window shows them in full.",
};

export function webNote(id: string): string | undefined {
  return WEB_NOTES[id];
}
