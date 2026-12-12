/**
 * Local development demo mode gate.
 *
 * Strictly restricted to local Vite development (`import.meta.env.DEV`) and
 * requires explicit opt-in via `VITE_LOCAL_DEMO=true`. In production builds
 * (`vite build`), `import.meta.env.DEV` is statically `false`, so demo mode
 * can never activate in production.
 */
export function isLocalDemoEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  if (typeof process !== "undefined" && process.env["NODE_ENV"] === "production") {
    return false;
  }
  const flag =
    import.meta.env["VITE_LOCAL_DEMO"] ??
    (typeof process !== "undefined" ? process.env["VITE_LOCAL_DEMO"] : undefined);
  return flag === "true";
}
