// The glass window used by every detail panel (Basit's and Ahmed's): it grows from the card, bar, slice or row that was tapped
// and shrinks back into it. Toolbar, close ways (✕, Esc, scrim, back, swipe down) and focus handling live here.
import {
  Suspense,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { AnimatePresence, animate, usePresence, useReducedMotion } from "framer-motion";
import { ArrowLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { label, pulseQuery } from "@/data/queries";
import { useLayerActions } from "./hooks";
import {
  ZOOM,
  clearOrigin,
  lastInputWasKeyboard,
  takeGhost,
  takeNestedTap,
  takeOrigin,
  takeSnap,
} from "./zoom";

export function PanelFrame({
  panel,
  row,
  title,
  tone,
  root,
  subtitle,
  source,
  crumb,
  onBack,
  size,
  onClose,
  children,
}: {
  panel: string | undefined;
  row: string | undefined;
  title: string;
  tone: string;
  root: string;
  subtitle?: string;
  source?: string;
  crumb?: string;
  onBack: () => void;
  /** "large" = almost the whole screen (24 px gap, 12 px on a phone), for previews */
  size?: "large";
  /** a window that is not driven by the address (a local preview) closes through this */
  onClose?: () => void;
  children: ReactNode;
}) {
  const { close: closeLayer } = useLayerActions();
  const close = onClose ?? closeLayer;
  // only reads what Basit's screens already loaded (Ahmed's panels never fetch Basit's numbers)
  const { data: pulse } = useQuery({ ...pulseQuery, enabled: false });
  const dayText = pulse
    ? new Date(`${pulse.board.day}T12:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Yesterday";
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!panel) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button,a,input,[tabindex="0"]',
        );
        const first = elements?.[0];
        const last = elements?.[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel]);
  return (
    <AnimatePresence>
      {panel && (
        <ZoomWindow
          key="window"
          boxRef={ref}
          tone={tone}
          title={title}
          reduced={Boolean(reduced)}
          layerKey={`${panel}|${row ?? ""}`}
          large={size === "large"}
          onClose={close}
        >
          <div className="panel-toolbar" data-swipe-handle>
            <div className="flex items-center gap-2">
              {row && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="icon-button"
                  aria-label="Back to summary"
                  onClick={onBack}
                >
                  <ArrowLeft />
                </Button>
              )}
              <span className="breadcrumb">
                <i className="title-marker" /> {root} › {crumb ?? label(panel)}
                {row ? ` › ${label(row)}` : ""}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="icon-button"
              aria-label="Close details"
              onClick={close}
            >
              <X />
            </Button>
          </div>
          <h2>{title}</h2>
          <p className="panel-subtitle win-meta">
            {source ? (
              <span className="chip src-chip">{source}</span>
            ) : pulse && !pulse.board.sample ? (
              <span className="chip src-chip">SHOPIFY · LIVE</span>
            ) : (
              <span className="chip sample-chip">SAMPLE DATA</span>
            )}
            <span>
              {subtitle ?? `${dayText} · ${row ? "Selected records" : "Yesterday’s numbers"}`}
            </span>
          </p>
          <Suspense fallback={null}>
            <Ready />
            {children}
            {HOW[panel] && (
              <p className="win-foot">
                <i />
                {HOW[panel]}
              </p>
            )}
          </Suspense>
        </ZoomWindow>
      )}
    </AnimatePresence>
  );
}

/** "How it's made" in one line (definitions proven against Rasheed's sheet; see Plans/Rasheed_Calculations.md). */
const HOW: Record<string, string> = {
  sales: "Net sale = Shopify total sales. Orders = Shopify orders minus Sanaullah and Daraz.",
  orders: "Orders = Shopify orders minus Sanaullah and Daraz.",
  aov: "Average order = net sale ÷ orders.",
  conversion: "Conversion = orders ÷ Shopify sessions.",
  ads: "Spend comes from Meta Ads. Cost of sales = spend ÷ net sale.",
  bestsellers: "Per day = pieces sold ÷ days in the window. Cover = on hand ÷ per day.",
  stock: "From Shopify inventory at every location: one complete snapshot a day.",
  fulfilment: "Journey from Shopify order status. Returns and reasons need PostEx.",
  complaints: "From the complaints sheet, once it is connected.",
  "r-target": "Forecast = month so far ÷ days gone × days in the month.",
  "r-days": "Net sale = Shopify total sales for that day.",
  "r-channels": "Market Places = Sanaullah + Daraz orders. LAAM is shown on its own.",
  "r-collections": "Collection sales from Shopify product data; Not live until vendors are stored.",
  "r-stock": "From Shopify inventory at every location: one complete snapshot a day.",
};
/** The window's content fades in once, together, when everything it needs is there: it tells the frame by mounting this. */
const ReadyCtx = createContext<() => void>(() => {});
function Ready() {
  const ready = useContext(ReadyCtx);
  useEffect(() => ready(), [ready]);
  return null;
}
const matrix = (dx: number, dy: number, sx: number, sy: number) =>
  `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
const REST = "translate(0px, 0px) scale(1, 1)";

/**
 * The window is built at its final size and kept hidden while the ghost frame (see zoom.tsx) does the moving on the compositor.
 * As soon as the window and everything it needs are there, it takes over from wherever the ghost is and carries on to the end,
 * and its content fades in from 20% to 60% of the move (never blank, never piece by piece). Blur turns on only after landing.
 * The tapped card is never hidden or removed; the glass grows over it and shrinks back onto it.
 * Only transform and opacity animate. Reduced motion = a 150 ms cross-fade.
 */
function ZoomWindow({
  boxRef,
  tone,
  title,
  reduced,
  layerKey,
  large,
  onClose,
  children,
}: {
  boxRef: RefObject<HTMLDivElement | null>;
  tone: string;
  title: string;
  reduced: boolean;
  /** which layer of the window is showing; a change = a deeper layer grew from a tapped item, or Back shrank one onto it */
  layerKey: string;
  large: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const glass = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const sub = useRef<HTMLDivElement>(null);
  const [present, safeToRemove] = usePresence();
  const origin = useRef(takeOrigin());
  const swiped = useRef(false);
  const isReady = useRef(false);
  const ghostRef = useRef<ReturnType<typeof takeGhost>>(null);
  const takeOver = useRef<() => void>(() => {});
  const ready = useRef(() => {});
  ready.current = () => {
    isReady.current = true;
    takeOver.current();
  };
  const readyCb = useRef(() => ready.current()).current;
  const ms = (s: number) => s * 1000;
  const ease = `cubic-bezier(${ZOOM.ease.join(",")})`;

  useLayoutEffect(() => {
    const box = boxRef.current;
    const g = glass.current;
    const c = content.current;
    const sc = scrim.current;
    const o = origin.current;
    if (!box || !g || !c || !sc) return;
    document.documentElement.setAttribute("data-zoom-open", "");
    c.style.opacity = "0";
    g.style.opacity = "0";
    sc.style.opacity = "0";
    const landed = () => {
      g.style.transform = "";
      g.style.opacity = "1";
      sc.style.opacity = "1";
      g.classList.add("is-landed"); // blur only after landing (a 100 ms fade, see the CSS)
      box.focus({ preventScroll: true });
    };
    const fadeContent = (after: number) =>
      c.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: ms(ZOOM.open) * 0.4,
        delay: Math.max(0, after),
        easing: "ease-out",
        fill: "forwards",
      });
    // calm modes, or no tapped shape: a short cross-fade
    if (reduced || !o) {
      sc.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: "forwards" });
      g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: "forwards" });
      takeOver.current = () => {
        if (!isReady.current) return;
        c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: "forwards" });
        landed();
      };
      return;
    }
    const gh = takeGhost();
    ghostRef.current = gh;
    const f = box.getBoundingClientRect();
    const full = matrix(
      o.rect.left + o.rect.width / 2 - (f.left + f.width / 2),
      o.rect.top + o.rect.height / 2 - (f.top + f.height / 2),
      o.rect.width / f.width,
      o.rect.height / f.height,
    );
    let done = false;
    // the ghost has been moving since the tap (or, with no ghost, the window starts the move itself when it is ready)
    takeOver.current = () => {
      if (!isReady.current || done) return;
      done = true;
      let from = full;
      let fill = 0;
      let dim = 0;
      let elapsed = 0;
      if (gh) {
        // how far the ghost got: wall time since the tap for the clock (its animation clock can read 0 while the page was busy),
        // and the transform it shows right now for the picture
        elapsed = Math.min(ZOOM.open, (performance.now() - gh.start) / 1000);
        const cs = getComputedStyle(gh.glass).transform;
        from = cs === "none" ? REST : cs;
        fill = Math.min(1, elapsed / (ZOOM.open * 0.3));
        dim = Math.min(1, elapsed / (ZOOM.open * 0.8));
        gh.glass.remove();
        gh.dim.remove();
      }
      const left = Math.max(0, ZOOM.open - elapsed);
      g.style.transform = from;
      g.style.opacity = "1";
      g.style.willChange = "transform";
      if (fill < 1)
        g.animate([{ opacity: fill }, { opacity: 1 }], {
          duration: ms(Math.max(0.05, ZOOM.open * 0.3 - elapsed)),
          fill: "forwards",
        });
      sc.animate([{ opacity: dim }, { opacity: 1 }], {
        duration: ms(Math.max(0.05, left)),
        easing: "ease-out",
        fill: "forwards",
      });
      if (left > 0.02) {
        g.animate([{ transform: from }, { transform: REST }], {
          duration: ms(left),
          easing: ease,
          fill: "forwards",
        }).finished.then(() => {
          g.style.willChange = "";
          landed();
        }, landed);
      } else landed();
      // the content crosses over from 20% of the move, and is never earlier than the first frame it exists
      fadeContent(ms(ZOOM.open * 0.2 - elapsed));
    };
    // no ghost (a keyboard open): the window itself makes the move from the first frame
    if (!gh) {
      g.style.transform = full;
      takeOver.current();
    }
    // the ghost landed before the window was ready: hold the empty frame at rest, then take over
    gh?.glass.getAnimations()[0]?.finished.then(
      () => takeOver.current(),
      () => takeOver.current(),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nested layers (Round 10 · 7h): a bar, point or row inside the window grows a new layer from its own shape; Back shrinks it onto that shape.
  // The window below stays put: on the way in it is a picture of the parent under the growing glass, on the way out the parent is live
  // underneath and a picture of the child shrinks away. Same ZOOM timings, same easing, the content fades in once.
  const prevKey = useRef(layerKey);
  const stack = useRef<{ key: string; rect: DOMRect; scroll: number }[]>([]);
  useLayoutEffect(() => {
    if (prevKey.current === layerKey) return;
    const before = prevKey.current;
    prevKey.current = layerKey;
    const box = boxRef.current;
    const sc = scroller.current;
    const u = under.current;
    const g = sub.current;
    if (!box || !sc || !u || !g) return;
    const tap = takeNestedTap();
    const picture = takeSnap();
    const frame = (host: HTMLDivElement, snap: { node: HTMLElement; scroll: number }) => {
      const wrap = document.createElement("div");
      wrap.className = "zoom-snap";
      wrap.style.transform = `translateY(${-snap.scroll}px)`;
      wrap.append(snap.node);
      host.replaceChildren(wrap);
    };
    const clear = () => {
      for (const a of sc.getAnimations()) a.cancel();
      sc.style.opacity = "";
      u.replaceChildren();
      u.style.display = "none";
      g.replaceChildren();
      g.style.display = "none";
      g.style.transform = "";
    };
    const ease = `cubic-bezier(${ZOOM.ease.join(",")})`;
    const fadeIn = (delay: number) =>
      sc.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: ms(ZOOM.open) * 0.4,
        delay: Math.max(0, delay),
        easing: "ease-out",
        fill: "forwards",
      });
    // deeper: a nested tap just happened
    if (tap) {
      stack.current.push({ key: before, rect: tap.rect, scroll: picture?.scroll ?? 0 });
      sc.scrollTop = 0;
      if (reduced) {
        fadeIn(0).finished.then(clear, clear);
        return;
      }
      if (picture) {
        frame(u, picture);
        u.style.display = "block";
      }
      sc.style.opacity = "0";
      const f = box.getBoundingClientRect();
      let from = matrix(
        tap.rect.left + tap.rect.width / 2 - (f.left + f.width / 2),
        tap.rect.top + tap.rect.height / 2 - (f.top + f.height / 2),
        tap.rect.width / f.width,
        tap.rect.height / f.height,
      );
      let elapsed = 0;
      const gh = takeGhost();
      if (gh) {
        elapsed = Math.min(ZOOM.open, (performance.now() - gh.start) / 1000);
        const cs = getComputedStyle(gh.glass).transform;
        from = cs === "none" ? REST : cs;
        gh.glass.remove();
        gh.dim.remove();
      }
      g.style.display = "block";
      g.style.transform = from;
      const left = Math.max(0, ZOOM.open - elapsed);
      fadeIn(ms(ZOOM.open * 0.2 - elapsed));
      if (left > 0.02)
        g.animate([{ transform: from }, { transform: REST }], {
          duration: ms(left),
          easing: ease,
          fill: "forwards",
        }).finished.then(clear, clear);
      else clear();
      return;
    }
    // shallower: Back to the layer the stack remembers
    const top = stack.current[stack.current.length - 1];
    if (top && top.key === layerKey) {
      stack.current.pop();
      sc.scrollTop = top.scroll;
      if (reduced || !picture) {
        fadeIn(0).finished.then(clear, clear);
        return;
      }
      frame(g, picture);
      g.style.display = "block";
      g.style.transform = REST;
      const f = box.getBoundingClientRect();
      const end = matrix(
        top.rect.left + top.rect.width / 2 - (f.left + f.width / 2),
        top.rect.top + top.rect.height / 2 - (f.top + f.height / 2),
        top.rect.width / f.width,
        top.rect.height / f.height,
      );
      g.animate(
        [
          { transform: REST, opacity: 1 },
          { transform: end, opacity: 0.5 },
        ],
        { duration: ms(ZOOM.close), easing: ease, fill: "forwards" },
      ).finished.then(clear, clear);
      return;
    }
    // any other change (a different window entirely): no animation, the stack starts again
    stack.current = [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layerKey]);

  // close: the content cross-fades back while the glass shrinks onto the card, which was never hidden
  useEffect(() => {
    if (present) return;
    const box = boxRef.current;
    const g = glass.current;
    const c = content.current;
    const sc = scrim.current;
    const o = origin.current;
    const finish = () => {
      document.documentElement.removeAttribute("data-zoom-open");
      clearOrigin();
      safeToRemove?.();
    };
    ghostRef.current?.glass.remove();
    if (!box || !g || !c || !sc) return finish();
    document.documentElement.removeAttribute("data-zoom-open"); // (kept for older styles; the page no longer scales)
    g.classList.remove("is-landed");
    if (swiped.current) {
      sc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(ZOOM.close), fill: "forwards" });
      box
        .animate(
          [
            { transform: "translateY(0)", opacity: 1 },
            { transform: "translateY(100%)", opacity: 0 },
          ],
          { duration: 250, easing: ease, fill: "forwards" },
        )
        .finished.then(finish, finish);
      return;
    }
    const fadeOnly = () => {
      sc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" });
      c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" });
      g.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 180,
        fill: "forwards",
      }).finished.then(finish, finish);
    };
    // shrink onto the card where it is NOW (it may have moved since the tap: refresh, data update, resize)
    const shrinkTo = (to: DOMRect) => {
      const f = box.getBoundingClientRect();
      const end = matrix(
        to.left + to.width / 2 - (f.left + f.width / 2),
        to.top + to.height / 2 - (f.top + f.height / 2),
        to.width / f.width,
        to.height / f.height,
      );
      sc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(ZOOM.close), fill: "forwards" });
      c.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: ms(ZOOM.close) * 0.3,
        fill: "forwards",
      });
      g.style.willChange = "transform";
      g.animate(
        [
          { transform: REST, opacity: 1 },
          { transform: end, opacity: 0.55 },
        ],
        { duration: ms(ZOOM.close), easing: ease, fill: "forwards" },
      ).finished.then(finish, finish);
    };
    const el = o?.el;
    const visible = (r: DOMRect) =>
      r.width > 0 &&
      r.height > 0 &&
      r.bottom > 0 &&
      r.top < window.innerHeight &&
      r.right > 0 &&
      r.left < window.innerWidth;
    // no tap at all (the page was refreshed with the window open): fade, never a made-up origin
    if (reduced || !o) return fadeOnly();
    // the card was re-created while the window was open (data refresh): go back to where it was tapped, corrected for any scroll since
    if (!el?.isConnected) {
      const moved = new DOMRect(
        o.rect.left - (window.scrollX - o.sx),
        o.rect.top - (window.scrollY - o.sy),
        o.rect.width,
        o.rect.height,
      );
      return visible(moved) ? shrinkTo(moved) : fadeOnly();
    }
    const now = el.getBoundingClientRect();
    if (visible(now)) return shrinkTo(now);
    // the card is off screen (the page scrolled): bring it into view smoothly first, then shrink into it
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    let tries = 0;
    let last = "";
    const wait = window.setInterval(() => {
      const r = el.getBoundingClientRect();
      const key = `${Math.round(r.top)}:${Math.round(r.left)}`;
      tries++;
      // scrolling is over when the card stopped moving (or after ~1 s)
      if ((key === last && visible(r)) || tries > 20) {
        window.clearInterval(wait);
        if (visible(r)) shrinkTo(r);
        else fadeOnly();
      }
      last = key;
    }, 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [present]);

  // when the window goes away, the page comes back and focus is handed back only to a keyboard user (no ring after a tap)
  useEffect(() => {
    const o = origin.current;
    return () => {
      document.documentElement.removeAttribute("data-zoom-open");
      if (o?.el.isConnected) {
        if (lastInputWasKeyboard()) o.el.focus({ preventScroll: true });
        else (o.el as HTMLElement).blur?.();
      }
    };
  }, []);
  // phone: drag the top bar down to close (follows the finger; past 25% of the height or a quick flick closes)
  const drag = useRef<{ y: number; t: number } | null>(null);
  const down = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement;
    if (!t.closest("[data-swipe-handle]") || t.closest("button") || window.innerWidth > 760) return;
    drag.current = { y: e.clientY, t: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d && boxRef.current)
      boxRef.current.style.transform = `translateY(${Math.max(0, e.clientY - d.y)}px)`;
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const box = boxRef.current;
    if (!d || !box) return;
    const dy = e.clientY - d.y;
    if (dy > box.offsetHeight * 0.25 || dy / Math.max(1, performance.now() - d.t) > 0.5) {
      swiped.current = true;
      onClose();
    } else void animate(box, { transform: "translateY(0px)" }, { duration: 0.2, ease: ZOOM.ease });
  };
  return (
    <>
      <div ref={scrim} className="sheet-scrim" onClick={onClose} />
      <div
        ref={boxRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`detail-panel zoom-window ${large ? "zoom-large" : ""} ${tone}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div ref={glass} className="zoom-glass" aria-hidden="true" />
        <div ref={under} className="zoom-snapframe zoom-under" aria-hidden="true" />
        <div ref={sub} className="zoom-snapframe zoom-sub" aria-hidden="true" />
        <div ref={scroller} className="zoom-scroll">
          <div ref={content} className="zoom-content">
            <ReadyCtx.Provider value={readyCb}>{children}</ReadyCtx.Provider>
          </div>
        </div>
      </div>
    </>
  );
}
