// Round 8 (R7): zoom on a time axis. Mouse wheel / trackpad pinch (Ctrl+wheel) and two-finger pinch zoom around the pointer,
// drag pans, double-click / double-tap resets, and a small Reset chip shows while zoomed. A drag never counts as a tap, so
// data points still open their window (rule 14). Used by every chart that has days on its axis (lines and bars).
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

const MIN_POINTS = 5;
/** true from a chart drag or pinch until the click that follows it has been handled (the zoom ghost must not start on it) */
let gesture_ = false;
export const chartGestureActive = () => gesture_;
type Range = [number, number]; // [start, end) as point indexes

export interface ChartZoom<T extends HTMLElement> {
  ref: RefObject<T | null>;
  /** first and last index shown (end exclusive) */
  start: number;
  end: number;
  zoomed: boolean;
  reset: () => void;
  /** spread on the chart box */
  bind: {
    onPointerDown: (e: PointerEvent) => void;
    onPointerMove: (e: PointerEvent) => void;
    onPointerUp: (e: PointerEvent) => void;
    onPointerCancel: (e: PointerEvent) => void;
    onDoubleClick: () => void;
    onClickCapture: (e: React.MouseEvent) => void;
  };
}

const clampRange = (s: number, e: number, n: number, min = MIN_POINTS): Range => {
  const len = Math.min(n, Math.max(Math.min(min, n), e - s));
  const start = Math.max(0, Math.min(n - len, s));
  return [start, start + len];
};

export function useChartZoom<T extends HTMLElement>(n: number, min = MIN_POINTS): ChartZoom<T> {
  const ref = useRef<T | null>(null);
  const [range, setRange] = useState<Range>([0, n]);
  const rangeRef = useRef<Range>([0, n]);
  const apply = useCallback((r: Range) => {
    rangeRef.current = r;
    setRange((old) => (old[0] === r[0] && old[1] === r[1] ? old : r));
  }, []);
  // new data (a different number of points) starts from the whole axis again
  useEffect(() => {
    apply([0, n]);
  }, [n, apply]);
  const [start, end] = range[1] > n ? [0, n] : range;

  /** scale the visible length by `factor` (>1 = zoom out) keeping the point under `frac` (0..1 across the chart) fixed */
  const zoomAt = useCallback(
    (factor: number, frac: number) => {
      const [s, e] = rangeRef.current;
      const len = e - s;
      let nextLen = Math.round(len * factor);
      // a small step must still move by a point
      if (nextLen === len && factor !== 1) nextLen = len + (factor < 1 ? -1 : 1);
      nextLen = Math.min(n, Math.max(Math.min(min, n), nextLen));
      const anchor = s + frac * len;
      apply(clampRange(anchor - frac * nextLen, anchor - frac * nextLen + nextLen, n, min));
    },
    [n, apply, min],
  );

  // wheel needs a non-passive listener to stop the page from scrolling while the chart zooms
  useEffect(() => {
    const el = ref.current;
    if (!el || n < MIN_POINTS + 1) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0 && e.deltaX !== 0) return;
      const box = el.getBoundingClientRect();
      e.preventDefault();
      const frac = Math.min(1, Math.max(0, (e.clientX - box.left) / Math.max(1, box.width)));
      // a trackpad pinch arrives as small Ctrl+wheel steps; a mouse wheel as big ones
      const k = e.ctrlKey ? 0.012 : 0.0016;
      zoomAt(Math.exp(e.deltaY * k), frac);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [n, zoomAt]);

  const pointers = useRef(new Map<number, { x: number }>());
  const gesture = useRef<{ dist: number; len: number; mid: number; startRange: Range } | null>(
    null,
  );
  const drag = useRef<{ x: number; range: Range; moved: number } | null>(null);
  const suppress = useRef(false);
  const mark = (v: boolean) => {
    suppress.current = v;
    gesture_ = v;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (n < MIN_POINTS + 1 || (e.pointerType === "mouse" && e.button !== 0)) return;
    pointers.current.set(e.pointerId, { x: e.clientX });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number }, { x: number }];
      const box = ref.current?.getBoundingClientRect();
      gesture.current = {
        dist: Math.max(10, Math.abs(a.x - b.x)),
        len: rangeRef.current[1] - rangeRef.current[0],
        mid: box ? ((a.x + b.x) / 2 - box.left) / Math.max(1, box.width) : 0.5,
        startRange: rangeRef.current,
      };
      drag.current = null;
      mark(true);
    } else {
      drag.current = { x: e.clientX, range: rangeRef.current, moved: 0 };
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    const p = pointers.current.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    if (gesture.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number }, { x: number }];
      const g = gesture.current;
      const ratio = g.dist / Math.max(10, Math.abs(a.x - b.x)); // fingers apart = fewer points
      const [s0, e0] = g.startRange;
      const len = Math.min(n, Math.max(Math.min(min, n), Math.round(g.len * ratio)));
      const anchor = s0 + g.mid * (e0 - s0);
      apply(clampRange(anchor - g.mid * len, anchor - g.mid * len + len, n, min));
      return;
    }
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    d.moved = Math.max(d.moved, Math.abs(dx));
    const [s0, e0] = d.range;
    if (d.moved > 4 && e0 - s0 < n) {
      mark(true);
      const shift = -(dx / Math.max(1, box.width)) * (e0 - s0);
      apply(clampRange(s0 + shift, e0 + shift, n, min));
    }
  };
  const end_ = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    if (pointers.current.size === 0) {
      drag.current = null;
      // the click that follows a drag or a pinch is not a tap on a data point
      window.setTimeout(() => mark(false), 0);
    }
  };
  return {
    ref,
    start: Math.round(start),
    end: Math.round(end),
    zoomed: end - start < n,
    reset: () => apply([0, n]),
    bind: {
      onPointerDown,
      onPointerMove,
      onPointerUp: end_,
      onPointerCancel: end_,
      onDoubleClick: () => apply([0, n]),
      onClickCapture: (e) => {
        if (suppress.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
    },
  };
}

/** the small chip shown while a chart is zoomed; its hit area is the full 44 px, the pill itself is small */
export function ResetChip({ reset }: { reset: () => void }) {
  return (
    <button
      type="button"
      className="zoom-reset"
      data-no-zoom=""
      aria-label="Reset zoom"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        reset();
      }}
    >
      <span>Reset</span>
    </button>
  );
}
