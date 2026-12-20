import { useSyncExternalStore } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearch } from "@tanstack/react-router";
import { pulseQuery, ownerQuery, type PulseSearch } from "@/data/queries";
import { reportQuery } from "@/data/report";
import { ZOOM, peekGhostDim } from "./zoom";
export const usePulse = () => useSuspenseQuery(pulseQuery);
export type Pulse = ReturnType<typeof usePulse>["data"];
/** Ahmed's numbers (only his screens call this). */
export const useOwner = () => useSuspenseQuery(ownerQuery);
/** Rasheed's E-Commerce Sale Report (Basit's screens only). */
export const useReport = () => useSuspenseQuery(reportQuery);
/**
 * Windows open from this store at once (a tiny local render of the window only); the address bar catches up AFTER the zoom has finished,
 * because changing the address re-renders the whole page (about 200 ms) and nothing may stall the movement.
 * `pending` is what the window should show; null = follow the address.
 */
let pending: PulseSearch | null = null;
const listeners = new Set<() => void>();
const setPending = (v: PulseSearch | null) => {
  pending = v;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const getPending = () => pending;
/** Where the page was scrolled when a window opened; closing (any way) puts it back, whatever the router does. */
let scrollAtOpen: number | null = null;

/** Opening and closing, with no subscription: a card that only opens a window does not re-render when a window opens. */
export function useLayerActions() {
  const router = useRouter();
  const queryClient = useQueryClient();
  // Only when nothing is loaded yet: hovering or touching never asks the server again (the answers are built once a day).
  const prefetch = () => {
    if (!queryClient.getQueryData(pulseQuery.queryKey)) void queryClient.prefetchQuery(pulseQuery);
  };
  const update = (next: PulseSearch, delayMs?: number) => {
    // a zoom ghost is growing: its first frame goes to the screen first, then the (hidden) window is built behind it,
    // and the page re-render (the address change) waits until the zoom is over
    if (next.panel && scrollAtOpen === null) scrollAtOpen = window.scrollY;
    const moving = peekGhostDim() !== null;
    if (moving) requestAnimationFrame(() => setTimeout(() => setPending(next), 0));
    else setPending(next);
    const wait = delayMs ?? (moving ? ZOOM.open * 1000 + 60 : 0);
    window.setTimeout(() => {
      void router.navigate({ to: ".", search: next as never, resetScroll: false }).finally(() => {
        if (pending === next) setPending(null);
        if (!next.panel && scrollAtOpen !== null) {
          const y = scrollAtOpen;
          scrollAtOpen = null;
          if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
        }
      });
    }, wait);
  };
  const open = (panel: string, row?: string, from?: string) => {
    prefetch();
    update({ panel, ...(row ? { row } : {}), ...(from ? { from } : {}) });
  };
  const close = () => update({}, ZOOM.close * 1000 + 40);
  return { open, update, close, prefetch };
}

/** Same, plus what the window should show now (the windows themselves use this one). */
export function useLayers() {
  const actions = useLayerActions();
  const url = useSearch({ strict: false });
  const local = useSyncExternalStore(subscribe, getPending, getPending);
  return { search: (local ?? url) as PulseSearch, ...actions };
}
