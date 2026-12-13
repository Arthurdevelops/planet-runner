/** Whether the browser lets the page go full screen (not on iPhone, nor in some embedded frames). */
export function canGoFullscreen(): boolean {
  return document.fullscreenEnabled;
}

export function isFullscreen(): boolean {
  return document.fullscreenElement !== null;
}

/** Puts the whole page (canvas and UI) in full screen, or leaves it. */
export function toggleFullscreen(): void {
  const request = isFullscreen() ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: "hide" });
  // Refused (no user gesture, policy): the page simply stays as it is.
  request.catch(() => {});
}

/** Calls `listener` whenever the page enters or leaves full screen (button, Échap, browser UI); returns the unsubscribe. */
export function onFullscreenChange(listener: (fullscreen: boolean) => void): () => void {
  const handler = () => listener(isFullscreen());
  document.addEventListener("fullscreenchange", handler);
  return () => document.removeEventListener("fullscreenchange", handler);
}
