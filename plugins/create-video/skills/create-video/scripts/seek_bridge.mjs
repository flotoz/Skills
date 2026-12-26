// Lets the renderer film a page written for a browser: CSS and Web Animations, or
// GSAP timelines registered on window.__timelines. A page with its own
// window.__setVideoTime is left alone. Both functions run inside the page.

// Before the page's scripts: keeps the animations that end before the first frame,
// which document.getAnimations() forgets when they have no forwards fill.
export function rememberAnimations() {
  const seen = new Set();
  window.__pageAnimations = () => {
    // A transition follows the clock of the machine: it has no place in a film.
    for (const animation of document.getAnimations())
      if (!(animation instanceof CSSTransition)) seen.add(animation);
    return [...seen];
  };
  document.addEventListener("DOMContentLoaded", window.__pageAnimations);
  window.addEventListener("load", window.__pageAnimations);
}

// After loading: { hook } says what drives the page, { error } why nothing can.
export function installSeekHook() {
  if (typeof window.__setVideoTime === "function") return { hook: "page" };
  const late = [...document.querySelectorAll("[data-start]")].some(
    (element) => element.dataset.start !== "0",
  );
  if (late || document.querySelector("[data-composition-src]"))
    return {
      error:
        "this HyperFrames project has clips or nested compositions: render it with its own CLI",
    };
  const timelines = Object.values(window.__timelines ?? {});
  if (window.gsap && timelines.length === 0)
    return {
      error:
        "GSAP is loaded but no timeline is registered: build one gsap.timeline({ paused: true }) and set window.__timelines = { main: timeline }",
    };
  const animations = window.__pageAnimations();
  if (timelines.length + animations.length === 0)
    return {
      error:
        "Input HTML must expose window.__setVideoTime(elapsedMs) for deterministic frame stepping, or hold CSS/Web Animations or a GSAP timeline in window.__timelines",
    };
  for (const animation of animations) animation.pause();
  for (const timeline of timelines) timeline.pause();
  window.__setVideoTime = (ms) => {
    // The callbacks stay on: counters and canvases are drawn in onUpdate.
    for (const timeline of timelines) timeline.totalTime(ms / 1000, false);
    for (const animation of animations) animation.currentTime = ms;
  };
  return {
    hook: `${animations.length} CSS/Web animation(s), ${timelines.length} timeline(s)`,
  };
}
