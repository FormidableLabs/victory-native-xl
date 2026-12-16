export function itemAt<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new RangeError(`No item at index ${index} of ${items.length}`);
  }
  return item;
}

export const firstItem = <T>(items: readonly T[]): T => itemAt(items, 0);

export const lastItem = <T>(items: readonly T[]): T =>
  itemAt(items, items.length - 1);

export function findItem<T>(
  items: readonly T[],
  predicate: (item: T) => boolean,
): T {
  const item = items.find(predicate);
  if (item === undefined) throw new Error("No item matches the predicate");
  return item;
}
