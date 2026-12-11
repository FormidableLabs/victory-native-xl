---
"victory-native": patch
---

Make chart presses robust to data changes and multiple fingers. A chart's press states are now owned by one state machine on the UI thread instead of being written from both the gesture and a JS effect (`handleTouch` on a press state that is not one of the chart's still writes it directly):

- A press stays active when `data` changes while you scrub; the press re-reads the point under the finger instead of resetting (#561).
- `isActive` can no longer stay `true` after a finger lifts or is cancelled before the press activates (#656).
- With several press states, each finger keeps its press state for as long as it is down; when one lifts, its press state goes to the next new finger instead of shifting between fingers.
- A press re-reads its point when the chart's layout or pan/zoom transform changes mid-press.
- Unmounting the chart, or passing different press states, deactivates a press that is still held.
- `ref.actions.handleTouch` (now `selectAt`) and `actionsRef` drive the current chart after a re-render instead of the first render's data.
