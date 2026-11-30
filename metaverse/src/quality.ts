// Test builds only: `?lowgfx=1` draws the world cheaply (no shadows, 1x pixels, no antialiasing) so the
// browser tests, which render in software, run faster. The live site never reads this (the flag only
// exists in VITE_MV_DEBUG builds), and screenshots meant for people leave it off.
// (the headless sim imports this outside Vite, where import.meta.env is missing)
export const LOW_GFX =
  typeof location !== "undefined" && import.meta.env?.VITE_MV_DEBUG === "1" && new URLSearchParams(location.search ?? "").has("lowgfx");
/** Canvas pixel ratio for a wanted range. */
export const dprFor = (want: [number, number]): number | [number, number] => (LOW_GFX ? 1 : want);
