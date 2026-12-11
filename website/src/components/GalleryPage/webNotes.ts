/** Examples that work only in part on this site, keyed by example id. */
const WEB_NOTES: Readonly<Record<string, string>> = {
  "finance/trading-chart":
    "On a desktop browser, pinch to zoom needs a trackpad or a touch screen.",
};

export function webNote(id: string): string | undefined {
  return WEB_NOTES[id];
}
