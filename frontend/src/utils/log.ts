/**
 * Dev-only debug log. In production (`__DEV__ === false`) this is a no-op,
 * so debug data never reaches end-user devtools or release builds.
 *
 * Replaces direct `console.debug(...)` usage across the app.
 */
export const dlog: (...args: unknown[]) => void = __DEV__
  ? // eslint-disable-next-line no-console
    (...args) => console.debug(...args)
  : () => {};
