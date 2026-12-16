import {
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
  type RefObject,
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
} from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import ErrorBoundary from "./ErrorBoundary";
import { useCanvasNames } from "./canvasNames";
import { loadSkia } from "./skia";
import styles from "./styles.module.css";

type Load = () => Promise<{ default: ComponentType }>;

type Props = {
  load: Load;
  height: number;
  placeholder: ReactNode;
  /** Accessible name of the chart's canvas. */
  label: string;
  /** Id of the element that describes the chart. */
  describedBy: string;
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

/**
 * Client only. Waits until the example is near the viewport, loads
 * CanvasKit (once per page view), then the example module, then renders it.
 */
export default function LivePreview({
  load,
  height,
  placeholder,
  label,
  describedBy,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref);
  useCanvasNames(ref, label, describedBy);
  const reducedMotion = useReducedMotion();
  const Example = lazyExample(load);

  return (
    <div ref={ref} className={styles.stage}>
      {near ? (
        <ErrorBoundary>
          <Suspense fallback={placeholder}>
            <GestureHandlerRootView style={{ height }}>
              <Example />
            </GestureHandlerRootView>
          </Suspense>
        </ErrorBoundary>
      ) : (
        placeholder
      )}
      {reducedMotion && (
        <p className={styles.notice}>
          Reduce motion is on, so chart animations jump to their end.
        </p>
      )}
    </div>
  );
}

export function useNearViewport(ref: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return near;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
