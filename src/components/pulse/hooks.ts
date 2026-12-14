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

/** Opening and closing, with no subscription: a card that only opens a window does not re-render when a window opens. */
export function useLayerActions() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const prefetch = () => void queryClient.prefetchQuery(pulseQuery);
  const update = (next: PulseSearch, delayMs?: number) => {
    // a zoom ghost is growing: its first frame goes to the screen first, then the (hidden) window is built behind it,
    // and the page re-render (the address change) waits until the zoom is over
    const moving = peekGhostDim() !== null;
    if (moving) requestAnimationFrame(() => setTimeout(() => setPending(next), 0));
    else setPending(next);
    const wait = delayMs ?? (moving ? ZOOM.open * 1000 + 60 : 0);
    window.setTimeout(() => {
      void router.navigate({ to: ".", search: next as never }).finally(() => {
        if (pending === next) setPending(null);
      });
    }, wait);
  };
  const open = (panel: string, row?: string) => {
    prefetch();
    update(row ? { panel, row } : { panel });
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
