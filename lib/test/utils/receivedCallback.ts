/** A `vi.fn()` mock, as far as these helpers read it. */
type MockCalls = { mock: { calls: readonly (readonly unknown[])[] } };

/** A callback as a test calls it, with test events. */
export type TestCallback = (...args: unknown[]) => unknown;

/** `value` as a callback. Throws when `value` is not a function. */
export const asCallback = (value: unknown, what: string): TestCallback => {
  if (typeof value !== "function")
    throw new Error(`${what} is not a function.`);
  return (...args) => value(...args);
};

// A mock that stands in for a gesture builder method receives the library's
// callback as its first argument.
const received = (mock: MockCalls | undefined) => {
  const callback: unknown = mock?.mock.calls[0]?.[0];
  if (typeof callback !== "function") {
    throw new Error("The mock received no callback.");
  }
  return callback;
};

/** The callback a mock received first, to call with test events. */
export const receivedCallback = (mock: MockCalls | undefined) =>
  asCallback(received(mock), "The mock's first argument");

/** The source text of the callback a mock received first. */
export const receivedSource = (mock: MockCalls | undefined) =>
  String(received(mock));
