/**
 * Replaces react-native-web's Appearance on the docs site: the color
 * scheme follows the site's light/dark switch (`<html data-theme>`), not
 * only the system setting, so `useColorScheme()` in an example matches the
 * page around it.
 */
const listeners = new Set();
let observer;

function read() {
  if (typeof document === "undefined") {
    return "light";
  }
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function observe() {
  if (observer || typeof MutationObserver === "undefined") {
    return;
  }
  let last = read();
  observer = new MutationObserver(() => {
    const next = read();
    if (next !== last) {
      last = next;
      listeners.forEach((listener) => listener({ colorScheme: next }));
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
}

const Appearance = {
  getColorScheme: read,
  addChangeListener(listener) {
    listeners.add(listener);
    observe();
    return { remove: () => listeners.delete(listener) };
  },
};

export default Appearance;
