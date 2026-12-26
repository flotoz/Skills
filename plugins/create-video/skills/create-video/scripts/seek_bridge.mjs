// Lets the renderer film a page written for a browser: CSS and Web Animations, or
// GSAP timelines registered on window.__timelines. A page with its own
// window.__setVideoTime is left alone. Both functions run inside the page.

// Before the page's scripts: keeps the animations that end before the first frame,
// which the browser and GSAP both forget once they are over.
export function rememberAnimations() {
  const animations = new Set();
  const tweens = new Set();
  const look = () => {
    // A transition follows the clock of the machine: it has no place in a film.
    for (const animation of document.getAnimations())
      if (!(animation instanceof CSSTransition)) animations.add(animation);
    for (const tween of window.gsap?.globalTimeline?.getChildren(false) ?? [])
      tweens.add(tween);
    return { animations: [...animations], tweens: [...tweens] };
  };
  const { animate } = Element.prototype;
  Element.prototype.animate = function (...args) {
    const animation = animate.apply(this, args);
    animations.add(animation);
    return animation;
  };
  window.__pageAnimations = look;
  document.addEventListener("DOMContentLoaded", look);
  // Again after the page's own load handlers, which run later than this one.
  window.addEventListener("load", () => {
    look();
    setTimeout(look);
  });
}

// After loading: { hook, warnings } says what drives the page, { error } why nothing can.
export function installSeekHook() {
  if (typeof window.__setVideoTime === "function")
    return { hook: "page", warnings: [] };
  const timed = [...document.querySelectorAll("[data-start]")];
  const inside = (element) =>
    element.parentElement?.closest("[data-composition-id], [data-start]");
  if (
    timed.some((element) => element.dataset.start !== "0" || inside(element)) ||
    document.querySelector("[data-composition-src]")
  )
    return {
      error:
        "this HyperFrames project has clips or nested compositions: render it with its own CLI",
    };
  const timelines = Object.values(window.__timelines ?? {});
  const advice =
    "build one gsap.timeline({ paused: true }) and set window.__timelines = { main: timeline }";
  if (window.gsap && timelines.length === 0)
    return {
      error: `GSAP is loaded but no timeline is registered: ${advice}`,
    };
  const found = window.__pageAnimations();
  // Outside the registered timelines: still on the global one, or already over.
  const stray = found.tweens.filter(
    (tween) =>
      !timelines.includes(tween) &&
      tween.duration() > 0 &&
      !tween.paused() &&
      (tween.parent === window.gsap.globalTimeline ||
        (!tween.parent && tween.totalProgress() === 1)),
  );
  if (stray.length > 0)
    return {
      error: `${stray.length} GSAP animation(s) run outside the registered timeline: ${advice}, with every animation in it`,
    };
  // "idle": cancelled by the page, for example with a loading class.
  const live = found.animations.filter(({ playState }) => playState !== "idle");
  const animations = live.filter(
    ({ timeline }) => timeline === document.timeline,
  );
  const warnings = [];
  if (animations.length < live.length)
    warnings.push(
      `${live.length - animations.length} animation(s) follow a scroll, not the time: they do not move in the film`,
    );
  if (timelines.length + animations.length === 0)
    return {
      error: [
        "Input HTML must expose window.__setVideoTime(elapsedMs) for deterministic frame stepping, or hold CSS/Web Animations or a GSAP timeline in window.__timelines",
        ...warnings,
      ].join("; "),
    };
  const videos = [...document.querySelectorAll("video")].filter(
    (video) => video.autoplay || !video.paused,
  );
  for (const video of document.querySelectorAll("video")) video.pause();
  const unread = videos.filter((video) => !Number.isFinite(video.duration));
  if (unread.length > 0)
    warnings.push(
      `${unread.length} video(s) cannot be read by the browser: they stay still`,
    );
  for (const animation of animations) animation.pause();
  for (const timeline of timelines) timeline.pause();

  const seekVideo = (video, seconds) => {
    if (!Number.isFinite(video.duration)) return null;
    const at = video.loop
      ? seconds % video.duration
      : Math.min(seconds, video.duration - 0.001);
    if (Math.abs(video.currentTime - at) < 0.001) return null;
    return new Promise((done) => {
      video.addEventListener("seeked", done, { once: true });
      video.currentTime = at;
    });
  };
  window.__setVideoTime = async (ms) => {
    for (const timeline of timelines) {
      // GSAP counts a delay and a speed outside the time of the timeline itself.
      const own =
        (ms / 1000 - (timeline.delay?.() ?? 0)) * (timeline.timeScale?.() ?? 1);
      // The callbacks stay on: counters and canvases are drawn in onUpdate.
      timeline.totalTime(Math.max(0, own), false);
    }
    for (const animation of animations) {
      const { playbackRate, effect } = animation;
      const from = playbackRate < 0 ? effect.getComputedTiming().endTime : 0;
      animation.currentTime = from + ms * playbackRate;
    }
    await Promise.all(videos.map((video) => seekVideo(video, ms / 1000)));
  };
  return {
    hook: [
      `${animations.length} CSS/Web animation(s)`,
      `${timelines.length} timeline(s)`,
      ...(videos.length ? [`${videos.length} video(s)`] : []),
    ].join(", "),
    warnings,
  };
}
