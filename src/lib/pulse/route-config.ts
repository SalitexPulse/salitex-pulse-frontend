import { validatePulseSearch } from "@/data/queries";
import { reportQuery } from "@/data/report";
import type { QueryClient } from "@tanstack/react-query";
export const routeSearch = validatePulseSearch;
/**
 * Nothing is loaded for a page before sign-in: the numbers come from the server with the session cookie, so they are
 * fetched by the screens after sign-in (and never during server rendering).
 */
export const loadPulse = ({ context }: { context: { queryClient: QueryClient } }) =>
  Promise.all([
    // the report needs the signed-in cookie, so it is only fetched in the browser, and a missing report never breaks the page
    typeof window === "undefined"
      ? undefined
      : context.queryClient.ensureQueryData(reportQuery).catch(() => undefined),
  ]);
export function pulseHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} · Salitex Pulse` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} · Salitex Pulse` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  };
}
