import BrowserOnly from "@docusaurus/BrowserOnly";
import CodeBlock from "@theme/CodeBlock";
import clsx from "clsx";
import {
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  Suspense,
  lazy,
  useId,
  useState,
} from "react";
import { canEdit } from "./editor/canEdit";
import { galleryExample } from "./gallery";
import styles from "./styles.module.css";

/** What `import example from "./Example.tsx?live"` gives. */
export type LiveExampleModule = {
  /** The example file's text, exactly as it runs. */
  source: string;
  /** The file's path in the repository, for the GitHub link. */
  path: string;
  /** The chart's accessible name: the first line of its doc comment. */
  title: string;
  /** The chart's accessible description: the rest of its doc comment. */
  summary: string;
  /** Imports the example; called in the browser only. */
  load: () => Promise<{ default: ComponentType }>;
};

type Tab = "preview" | "code";

type Props = {
  example: LiveExampleModule;
  /** Height of the preview in pixels; the example should fill it. */
  height?: number;
  /** A short line under the preview: what to try. */
  hint?: ReactNode;
  /** A Gallery example id, for example "finance/trading-chart". */
  gallery?: string;
  /** Open on the code instead of the preview. */
  defaultTab?: Tab;
  /**
   * Allow editing in the browser. On by default for examples whose own
   * code defines no worklets (the editor does not run the worklets plugin).
   */
  editable?: boolean;
};

const TABS: { id: Tab; label: string }[] = [
  { id: "preview", label: "Preview" },
  { id: "code", label: "Code" },
];

const REPO = "https://github.com/FormidableLabs/victory-native-xl/blob/main";

// Separate chunks: React Native Web, Reanimated, Skia and the editor load
// only on pages that render a live example, and only in the browser.
// The `live-` chunk names keep that runtime out of the site's common chunk
// (see plugins/react-native-web.js).
const LivePreview = lazy(
  () => import(/* webpackChunkName: "live-preview" */ "./LivePreview"),
);
const LiveEditor = lazy(
  () => import(/* webpackChunkName: "live-editor" */ "./LiveEditor"),
);

// Without JavaScript there is no live chart: show the code instead.
const NO_SCRIPT_CSS =
  "[data-live-code][hidden]{display:block!important}[data-live-preview]{display:none!important}";

type CopyState = "idle" | "copied" | "failed";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Some browsers and embedded views refuse the async clipboard.
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (!copied) {
    throw new Error("Copy failed");
  }
}

export default function LiveExample({
  example,
  height = 300,
  hint,
  gallery,
  defaultTab = "preview",
  editable = true,
}: Props) {
  const id = useId();
  const [tab, setTab] = useState<Tab>(defaultTab);
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(example.source);
  const canEditCode = editable && canEdit(example.source);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [resetKey, setResetKey] = useState(0);
  const galleryEntry = gallery ? galleryExample(gallery) : undefined;
  const summaryId = `${id}-summary`;

  const copy = async () => {
    try {
      await copyText(editing ? code : example.source);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    window.setTimeout(() => setCopyState("idle"), 1600);
  };

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const next: Tab = tab === "preview" ? "code" : "preview";
    setTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  // Same name and description as the chart's canvas, which replaces it.
  const placeholder = (
    <div
      className={styles.placeholder}
      style={{ height }}
      role="img"
      aria-label={example.title}
      aria-describedby={summaryId}
      aria-busy="true"
    >
      <span className={styles.placeholderLabel}>Loading live chart…</span>
    </div>
  );

  return (
    <figure className={styles.card}>
      <div className={styles.toolbar}>
        {editing ? (
          <span className={styles.editingLabel}>Editing</span>
        ) : (
          <div
            className={styles.tabs}
            role="tablist"
            aria-label={`Example view: ${example.title}`}
          >
            {TABS.map(({ id: tabId, label }) => (
              <button
                key={tabId}
                id={`${id}-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={tab === tabId}
                aria-controls={`${id}-panel-${tabId}`}
                tabIndex={tab === tabId ? 0 : -1}
                className={clsx(styles.tab, tab === tabId && styles.tabActive)}
                onClick={() => setTab(tabId)}
                onKeyDown={onTabKey}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className={styles.actions}>
          {editing ? (
            <button
              type="button"
              className={styles.action}
              onClick={() => setCode(example.source)}
              disabled={code === example.source}
              title="Go back to the original code"
            >
              Reset code
            </button>
          ) : (
            tab === "preview" && (
              <button
                type="button"
                className={styles.action}
                onClick={() => setResetKey((key) => key + 1)}
                title="Start the example again"
              >
                Reset
              </button>
            )
          )}
          <button
            type="button"
            className={styles.action}
            onClick={copy}
            title="Copy the code"
          >
            <span aria-live="polite">
              {copyState === "copied"
                ? "Copied"
                : copyState === "failed"
                  ? "Copy failed"
                  : "Copy"}
            </span>
          </button>
          {canEditCode && (
            <button
              type="button"
              className={clsx(styles.action, editing && styles.actionPrimary)}
              onClick={() => setEditing((value) => !value)}
              aria-pressed={editing}
              title={
                editing
                  ? "Close the editor. Your edits stay until you reset them or leave the page."
                  : "Edit the code and see the chart change"
              }
            >
              {editing ? "Close" : "Edit"}
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <BrowserOnly fallback={placeholder}>
          {() => (
            <Suspense fallback={placeholder}>
              <LiveEditor
                code={code}
                onChange={setCode}
                height={height}
                placeholder={placeholder}
                label={
                  code === example.source
                    ? example.title
                    : `${example.title}, edited`
                }
                describedBy={summaryId}
              />
            </Suspense>
          )}
        </BrowserOnly>
      ) : null}

      <div
        hidden={editing || tab !== "preview"}
        id={`${id}-panel-preview`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-preview`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={styles.preview}
        data-live-preview
      >
        <BrowserOnly fallback={placeholder}>
          {() => (
            <Suspense fallback={placeholder}>
              <LivePreview
                key={resetKey}
                load={example.load}
                height={height}
                placeholder={placeholder}
                label={example.title}
                describedBy={summaryId}
              />
            </Suspense>
          )}
        </BrowserOnly>
      </div>

      <div
        id={`${id}-panel-code`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-code`}
        hidden={editing || tab !== "code"}
        className={styles.code}
        data-live-code
      >
        <CodeBlock language="tsx">{example.source.trimEnd()}</CodeBlock>
      </div>

      <span id={summaryId} hidden>
        {example.summary}
      </span>
      <figcaption className={styles.footer}>
        <span className={styles.hint} id={`${id}-hint`}>
          {hint}
        </span>
        <span className={styles.links}>
          {galleryEntry && (
            <a
              href={`${REPO}/${galleryEntry.file}`}
              title={galleryEntry.summary}
            >
              Gallery: {galleryEntry.title}
            </a>
          )}
          <a href={`${REPO}/${example.path}`}>Source</a>
        </span>
      </figcaption>
      <noscript>
        <style>{NO_SCRIPT_CSS}</style>
      </noscript>
    </figure>
  );
}
