import { usePrismTheme } from "@docusaurus/theme-common";
import { Highlight } from "prism-react-renderer";
import {
  type ComponentType,
  Fragment,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Editor from "react-simple-code-editor";
import ErrorBoundary from "./ErrorBoundary";
import { useCanvasNames } from "./canvasNames";
import { loadSkia } from "./skia";
import styles from "./styles.module.css";

type Runtime = typeof import("./editor/runtime");

type Props = {
  code: string;
  onChange: (code: string) => void;
  height: number;
  placeholder: ReactNode;
  /** Accessible name of the chart's canvas. */
  label: string;
  /** Id of the element that describes the chart. */
  describedBy: string;
};

/** Client only: an editable copy of the example above its live preview. */
export default function LiveEditor({
  code,
  onChange,
  height,
  placeholder,
  label,
  describedBy,
}: Props) {
  const prismTheme = usePrismTheme();
  const textareaId = useId();
  const helpRef = useRef<HTMLParagraphElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  useCanvasNames(stageRef, label, describedBy);
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [settled, setSettled] = useState(code);
  const [lastGood, setLastGood] = useState<{
    Component: ComponentType;
    version: string;
  } | null>(null);

  useEffect(() => {
    let live = true;
    loadSkia()
      .then(() => import("./editor/runtime"))
      .then(
        (module) => live && setRuntime(module),
        (error: Error) => live && setLoadError(error),
      );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(code), 350);
    return () => window.clearTimeout(timer);
  }, [code]);

  const result = useMemo(() => {
    if (!runtime) {
      return null;
    }
    try {
      return { Component: runtime.compile(settled), error: null };
    } catch (error) {
      return {
        Component: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }, [runtime, settled]);

  useEffect(() => {
    if (result?.Component) {
      setLastGood({ Component: result.Component, version: settled });
    }
  }, [result, settled]);

  const highlight = (text: string) => (
    <Highlight theme={prismTheme} code={text} language="tsx">
      {({ tokens, getTokenProps }) => (
        <>
          {tokens.map((line, lineIndex) => (
            <Fragment key={lineIndex}>
              {line.map((token, tokenIndex) =>
                token.empty ? null : (
                  <span key={tokenIndex} {...getTokenProps({ token })} />
                ),
              )}
              {lineIndex < tokens.length - 1 ? "\n" : null}
            </Fragment>
          ))}
        </>
      )}
    </Highlight>
  );

  let preview: ReactNode = placeholder;
  if (loadError) {
    preview = (
      <div className={styles.error} role="alert">
        <strong>The editor could not start.</strong>
        <code>{loadError.message}</code>
      </div>
    );
  } else if (lastGood) {
    const { Component, version } = lastGood;
    preview = (
      <ErrorBoundary
        key={version}
        title="The edited example threw an error."
        detail="Change the code to try again, or press Reset code."
      >
        <GestureHandlerRootView style={{ height }}>
          <Component />
        </GestureHandlerRootView>
      </ErrorBoundary>
    );
  }

  return (
    <>
      <div className={styles.preview}>
        <div ref={stageRef} className={styles.stage}>
          {preview}
        </div>
        {result?.error && (
          <pre className={styles.compileError} role="alert">
            {result.error.message}
          </pre>
        )}
      </div>
      <div
        className={styles.editor}
        style={{ backgroundColor: prismTheme.plain.backgroundColor }}
      >
        <label htmlFor={textareaId} className={styles.srOnly}>
          Example code. Tab indents. Press Esc, then Tab, to leave the editor.
        </label>
        <Editor
          textareaId={textareaId}
          value={code}
          onValueChange={onChange}
          highlight={highlight}
          padding={16}
          tabSize={2}
          insertSpaces
          onKeyDown={(event) => {
            // Esc leaves the editor onto the help line, so focus stays
            // visible and the next Tab moves past the editor.
            if (event.key === "Escape") {
              event.preventDefault();
              helpRef.current?.focus();
            }
          }}
          textareaClassName={styles.editorTextarea}
          preClassName={styles.editorPre}
          style={{
            color: prismTheme.plain.color,
            fontFamily: "var(--ifm-font-family-monospace)",
            fontSize: "0.8125rem",
            lineHeight: 1.6,
          }}
        />
      </div>
      <p ref={helpRef} className={styles.editorHelp} tabIndex={-1}>
        Tab indents. Press Esc, then Tab, to leave the editor.
      </p>
    </>
  );
}
