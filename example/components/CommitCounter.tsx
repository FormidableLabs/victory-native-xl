import * as React from "react";

type CommitLog = Record<string, number[]>;

declare global {
  // Read from a debugger and by the debug screens.
  // eslint-disable-next-line no-var -- Only `var` adds a property to `globalThis`.
  var __vnxlCommits: CommitLog | undefined;
}

/**
 * Records the time (Date.now()) of every React commit that renders anything
 * under it, in `globalThis.__vnxlCommits[id]`, for measuring render cadence
 * from a debugger (development builds only; React calls onRender there).
 */
export function CommitCounter({
  id,
  children,
}: React.PropsWithChildren<{ id: string }>) {
  return (
    <React.Profiler id={id} onRender={recordCommit}>
      {children}
    </React.Profiler>
  );
}

const recordCommit = (id: string) => {
  const log = (globalThis.__vnxlCommits ??= {});
  (log[id] ??= []).push(Date.now());
};
