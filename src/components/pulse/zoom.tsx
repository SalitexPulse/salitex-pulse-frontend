// One zoom for everything you tap (Round 7). A tapped thing remembers its own shape; the glass window grows from it and shrinks back into it.
// Every tappable thing that shows data is a <Zoomable> (Card is one already). Controls (buttons, links, steppers, inputs) are not.
import { createElement, type ElementType, type HTMLAttributes, type ReactNode } from "react";
import { chartGestureActive } from "./chart-zoom";

/** All durations and the easing live here, so they can be tuned in one place. */
export const ZOOM = {
  open: 0.38,
  close: 0.3,
  ease: [0.2, 0.9, 0.25, 1] as const,
  /** the page behind the window */
  behindScale: 0.97,
  behindDim: 0.25,
};

export type Origin = { el: HTMLElement; rect: DOMRect; radius: number; sy: number; sx: number };
let origin: Origin | null = null;

/** Remember what was tapped. Called by <Zoomable> and by the document listener below. */
export function markOrigin(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const radius = 18;
  origin = { el, rect, radius, sy: window.scrollY, sx: window.scrollX };
}
export const takeOrigin = () => origin;
/** true when the last thing the person used was the keyboard (focus is only handed back, and a ring only drawn, then) */
let keyboard = false;
export const lastInputWasKeyboard = () => keyboard;
export const clearOrigin = () => {
  origin = null;
};
/** Where the origin is now (it may have scrolled); null when it is gone or off screen. */
export function originRectNow(): DOMRect | null {
  if (!origin?.el.isConnected) return null;
  const r = origin.el.getBoundingClientRect();
  const inView =
    r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  return inView && r.width > 0 ? r : null;
}

/** Where the finished window sits (mirrors the CSS of .zoom-window; `large` = .zoom-large: almost the whole screen). */
export function finalBox(large = false) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (large) {
    const gap = vw <= 760 ? 12 : 24;
    return {
      left: gap,
      top: gap,
      width: vw - gap * 2,
      height: vh - gap * 2,
      radius: vw <= 760 ? "24px" : "28px",
    };
  }
  if (vw <= 760) return { left: 0, top: 12, width: vw, height: vh - 12, radius: "24px 24px 0 0" };
  const width = Math.min(920, vw - 32);
  return { left: (vw - width) / 2, top: vh * 0.06, width, height: vh * 0.88, radius: "28px" };
}

/**
 * The ghost: an empty glass frame that starts growing on the very frame of the tap, before the page has re-rendered.
 * The real window takes over from wherever the ghost is (same geometry, same material), so nothing jumps.
 */
export type Ghost = { glass: HTMLElement; dim: HTMLElement; start: number; timer: number };
let ghost: Ghost | null = null;
export const takeGhost = () => {
  const g = ghost;
  ghost = null;
  if (g) window.clearTimeout(g.timer);
  return g;
};
/** How dim the ghost already is, so the real scrim carries on from there (null = no ghost). */
export const peekGhostDim = () => (ghost ? Number(getComputedStyle(ghost.dim).opacity) || 0 : null);
const REST = "translate(0px, 0px) scale(1, 1)";
type Prepared = {
  el: HTMLElement;
  rect: DOMRect;
  glass: HTMLElement;
  dim: HTMLElement;
  nested: boolean;
};
let prepared: Prepared | null = null;
/** On finger/mouse down (before the tap completes) the empty frame is built and parked, so the tap itself only has to move it. */
function prepareGhost(el: HTMLElement, nested = false) {
  dropPrepared();
  const rect = el.getBoundingClientRect(); // read before the frame is added, so the tap itself needs no layout
  const f = finalBox(el.dataset["zoomSize"] === "large");
  const dim = document.createElement("div");
  dim.className = "zoom-ghost-dim";
  dim.style.visibility = "hidden";
  const glass = document.createElement("div");
  glass.className = "zoom-ghost";
  glass.setAttribute("aria-hidden", "true");
  glass.style.cssText = `left:${f.left}px;top:${f.top}px;width:${f.width}px;height:${f.height}px;border-radius:${f.radius};visibility:hidden`;
  document.body.append(dim, glass);
  prepared = { el, rect, glass, dim, nested };
}
function dropPrepared() {
  prepared?.glass.remove();
  prepared?.dim.remove();
  prepared = null;
}
function startGhost(o: Origin, t0: number, nested = false) {
  takeGhost()?.glass.remove();
  if (!prepared || prepared.el !== o.el) prepareGhost(o.el, nested);
  const { glass, dim } = prepared!;
  prepared = null;
  const f = finalBox(o.el.dataset["zoomSize"] === "large");
  const from = `translate(${o.rect.left + o.rect.width / 2 - (f.left + f.width / 2)}px, ${o.rect.top + o.rect.height / 2 - (f.top + f.height / 2)}px) scale(${o.rect.width / f.width}, ${o.rect.height / f.height})`;
  glass.style.transform = from;
  glass.style.visibility = "";
  // inside an open window there is no second scrim: the window below stays put
  if (!nested) dim.style.visibility = "";
  glass.animate([{ transform: from }, { transform: REST }], {
    duration: ZOOM.open * 1000,
    easing: `cubic-bezier(${ZOOM.ease.join(",")})`,
    fill: "forwards",
  });
  // the card face is covered by the growing glass: the glass comes in over the first 30%, the card itself is never touched
  glass.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: ZOOM.open * 300,
    easing: "ease-out",
    fill: "forwards",
  });
  if (!nested)
    dim.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: ZOOM.open * 800,
      easing: "ease-out",
      fill: "forwards",
    });
  const sync = Math.round(performance.now() - t0);
  (window as unknown as { __zoomSync?: number }).__zoomSync = sync;
  // tap -> first frame of movement, for "?zoomtime"
  requestAnimationFrame(() => {
    const ms = Math.round(performance.now() - t0);
    (window as unknown as { __zoomMs?: number }).__zoomMs = ms;
    if (location.search.includes("zoomtime")) {
      const b = document.createElement("div");
      b.textContent = `tap to movement: ${ms} ms`;
      b.style.cssText =
        "position:fixed;left:8px;bottom:8px;z-index:99999;padding:6px 10px;border-radius:8px;background:#231f20;color:#fff;font:12px monospace";
      document.body.append(b);
      window.setTimeout(() => b.remove(), 4000);
    }
  });
  // if no window ever takes over (the tap did not open one), take the ghost away again
  const timer = window.setTimeout(() => {
    glass
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" })
      .finished.then(
        () => glass.remove(),
        () => glass.remove(),
      );
    dim
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" })
      .finished.then(
        () => dim.remove(),
        () => dim.remove(),
      );
    if (ghost && ghost.glass === glass) ghost = null;
  }, 1500);
  ghost = { glass, dim, start: performance.now(), timer };
}

/**
 * Nested windows (Round 10 · 7h): a bar, point or row INSIDE an open window grows a new layer from its own shape over the window,
 * and Back shrinks it onto that shape. These keep what ZoomWindow needs: where the tap was, and a picture (a copy of the content)
 * of the window as it was when the finger went down.
 */
export type NestedTap = { el: HTMLElement; rect: DOMRect; t: number };
let nestedTap: NestedTap | null = null;
export function takeNestedTap(): NestedTap | null {
  const n = nestedTap;
  nestedTap = null;
  return n && performance.now() - n.t < 1500 ? n : null;
}
export type Snap = { node: HTMLElement; scroll: number; t: number };
let snap: Snap | null = null;
export function takeSnap(): Snap | null {
  const s = snap;
  snap = null;
  return s && performance.now() - s.t < 1500 ? s : null;
}
function captureSnap(win: Element) {
  const content = win.querySelector<HTMLElement>(".zoom-content");
  const scroller = win.querySelector<HTMLElement>(".zoom-scroll");
  if (!content || !scroller) return;
  snap = {
    node: content.cloneNode(true) as HTMLElement,
    scroll: scroller.scrollTop,
    t: performance.now(),
  };
}

/** Controls never zoom: they stay instant. */
const CONTROL =
  "[data-no-zoom], .pulse-button, .icon-button, nav a, .bottom-nav a, .sidebar a, input, select, textarea, [role=tab]";
let installed = false;
/** Taps on anything marked data-zoom (or its children) record their shape and start the ghost at once; the click handler then opens the window. */
export function installZoomOrigin() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("keydown", () => (keyboard = true), true);
  // where the finger / mouse went down: a click that ends far from there is the end of a drag (pan, swipe), never a tap
  let downAt = { x: 0, y: 0 };
  document.addEventListener(
    "pointerdown",
    (e) => {
      keyboard = false;
      downAt = { x: e.clientX, y: e.clientY };
    },
    true,
  );
  const zoomTarget = (e: Event) => {
    const t = e.target as HTMLElement | null;
    if (!t?.closest) return null;
    // a control stays instant, unless it is marked as a zoom source itself (the report "Preview" button)
    const control = t.closest(CONTROL);
    if (control && !control.hasAttribute("data-zoom")) return null;
    // inside an open window only a deeper layer (data-inner) zooms, from its own shape; anything else has no frame to grow
    const win = t.closest(".zoom-window");
    if (win) {
      const inner = t.closest<HTMLElement>("[data-inner]");
      return inner && win.contains(inner) ? inner : null;
    }
    const z = t.closest<HTMLElement>("[data-zoom]");
    // a chart mark zooms from its own dot, not from its whole hit area
    return z?.querySelector<HTMLElement>(":scope > [data-zoom-origin]") ?? z;
  };
  const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // down: build the empty frame now; cancelled by a scroll, a drag or a tap that ends elsewhere
  document.addEventListener(
    "pointerdown",
    (e) => {
      const win = (e.target as HTMLElement | null)?.closest?.(".zoom-window");
      if (win) captureSnap(win);
      const z = zoomTarget(e);
      if (z && !reduced()) prepareGhost(z, Boolean(win));
    },
    true,
  );
  for (const name of ["pointercancel", "scroll"])
    document.addEventListener(name, dropPrepared, { capture: true, passive: true });
  document.addEventListener(
    "click",
    (e) => {
      const t0 = e.timeStamp || performance.now();
      (window as unknown as { __zoomQueue?: number }).__zoomQueue = Math.round(
        performance.now() - t0,
      );
      const z = zoomTarget(e);
      const me = e as MouseEvent;
      const dragged = Math.hypot(me.clientX - downAt.x, me.clientY - downAt.y) > 10;
      // the click that ends a chart drag or pinch is not a tap on a data point: nothing may open
      if (z && dragged) {
        e.stopPropagation();
        e.preventDefault();
        return dropPrepared();
      }
      if (!z || chartGestureActive()) return dropPrepared();
      if (z.closest(".zoom-window")) {
        // a nested open: the top-level origin (the first card) stays as it is
        const rect = prepared?.el === z ? prepared.rect : z.getBoundingClientRect();
        nestedTap = { el: z, rect, t: performance.now() };
        if (!reduced())
          startGhost({ el: z, rect, radius: 18, sy: window.scrollY, sx: window.scrollX }, t0, true);
        return;
      }
      if (prepared?.el === z)
        origin = { el: z, rect: prepared.rect, radius: 18, sy: window.scrollY, sx: window.scrollX };
      else markOrigin(z);
      if (origin && !reduced()) startGhost(origin, t0);
    },
    true,
  );
}

type ZoomableProps<T extends ElementType> = { as?: T; children?: ReactNode } & Omit<
  HTMLAttributes<HTMLElement>,
  "children"
>;
/** The one wrapper for a tappable shape: card, bar, slice, point, row, chip, tile. */
export function Zoomable<T extends ElementType = "div">({
  as,
  children,
  ...rest
}: ZoomableProps<T>) {
  return createElement(as ?? "div", { "data-zoom": "", ...rest }, children);
}
