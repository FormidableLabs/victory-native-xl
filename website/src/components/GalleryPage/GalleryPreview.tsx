import {
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
  Suspense,
  lazy,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  type ThemeFamily,
  ThemeProvider,
  familyNames,
  themeFamilies,
  useThemeControls,
} from "../../../../example/design";
import ErrorBoundary from "../LiveExample/ErrorBoundary";
import { useNearViewport, useReducedMotion } from "../LiveExample/LivePreview";
import { useCanvasNames } from "../LiveExample/canvasNames";
import { loadSkia } from "../LiveExample/skia";
import liveStyles from "../LiveExample/styles.module.css";
import styles from "./styles.module.css";

export type Load = () => Promise<{ default: ComponentType }>;

type Props = {
  load: Load;
  placeholder: ReactNode;
  /** Accessible name of the example's charts. */
  label: string;
  /** Id of the element that describes the example. */
  describedBy: string;
  /** The theme families the example supports. */
  themes: readonly string[];
};

// One lazy component per example module, so Reset remounts at once instead
// of loading again. A failed load is dropped, so Reset can retry it.
const examples = new WeakMap<Load, LazyExoticComponent<ComponentType>>();

function lazyExample(load: Load) {
  let Example = examples.get(load);
  if (!Example) {
    Example = lazy(async () => {
      try {
        await loadSkia();
        return await load();
      } catch (error) {
        examples.delete(load);
        throw error;
      }
    });
    examples.set(load, Example);
  }
  return Example;
}

// The reader's theme choice carries over to the next example they open.
const FAMILY_KEY = "victory-native-gallery-theme";

const isThemeFamily = (value: string | null): value is ThemeFamily =>
  themeFamilies.some((family) => family === value);

function readFamily(): ThemeFamily {
  try {
    const stored = window.localStorage.getItem(FAMILY_KEY);
    return isThemeFamily(stored) ? stored : "default";
  } catch {
    return "default";
  }
}

function storeFamily(family: ThemeFamily) {
  try {
    window.localStorage.setItem(FAMILY_KEY, family);
  } catch {
    // Storage can be off (private windows, blocked site data).
  }
}

/** Keeps the Gallery theme's family in step with the page's picker. */
function SyncFamily({ family }: { family: ThemeFamily }) {
  const { family: current, setFamily } = useThemeControls();
  useEffect(() => {
    if (current !== family) {
      setFamily(family);
    }
  }, [current, family, setFamily]);
  return null;
}

/**
 * Client only. Loads CanvasKit and the Gallery example's own file, then
 * renders it in the Gallery theme. The theme's light or dark mode follows
 * the site's; the picker chooses its family.
 */
export default function GalleryPreview({
  load,
  placeholder,
  label,
  describedBy,
  themes,
}: Props) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref);
  useCanvasNames(ref, label, describedBy);
  const reducedMotion = useReducedMotion();
  const [family, setFamily] = useState(readFamily);
  const [resetKey, setResetKey] = useState(0);
  const Example = lazyExample(load);
  const families = themeFamilies.filter((option) => themes.includes(option));

  const choose = (next: ThemeFamily) => {
    setFamily(next);
    storeFamily(next);
  };

  return (
    <>
      <div className={liveStyles.toolbar}>
        <fieldset className={styles.themes}>
          <legend className={liveStyles.srOnly}>Theme</legend>
          <span className={styles.themesLabel} aria-hidden="true">
            Theme
          </span>
          <div className={liveStyles.tabs}>
            {families.map((option) => (
              <label key={option} className={styles.themeOption}>
                <input
                  type="radio"
                  name={`${id}-theme`}
                  value={option}
                  checked={family === option}
                  onChange={() => choose(option)}
                  className={styles.themeInput}
                />
                <span
                  className={`${liveStyles.tab} ${
                    family === option ? liveStyles.tabActive : ""
                  }`}
                >
                  {familyNames[option]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          className={liveStyles.action}
          onClick={() => setResetKey((key) => key + 1)}
          title="Start the example again"
        >
          Reset
        </button>
      </div>
      <div ref={ref} className={liveStyles.stage}>
        {near ? (
          <ErrorBoundary detail="It needs WebAssembly and WebGL. The source is on GitHub.">
            <Suspense fallback={placeholder}>
              <ThemeProvider initialFamily={family}>
                <SyncFamily family={family} />
                <GestureHandlerRootView key={resetKey}>
                  <Example />
                </GestureHandlerRootView>
              </ThemeProvider>
            </Suspense>
          </ErrorBoundary>
        ) : (
          placeholder
        )}
      </div>
      {reducedMotion && (
        <p className={`${liveStyles.notice} ${styles.notice}`}>
          Reduce motion is on, so chart animations jump to their end.
        </p>
      )}
    </>
  );
}
