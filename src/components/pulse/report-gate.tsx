import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Hourglass, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScreenSkeleton } from "./skeleton";
import { reportMissing, reportQuery } from "@/data/report";
import { dbPaused, loadErrorText } from "@/data/api";

/** Screens drawn from Rasheed's daily report. They show nothing until the server has sent it. */
export const REPORT_SCREENS = ["today", "sales", "ads", "bestsellers", "stock"];

/** Waits for the daily report from the server. No report, no numbers: never an invented or old figure. */
export function ReportGate({ children }: { children: ReactNode }) {
  const q = useQuery(reportQuery);
  if (q.data) return <>{children}</>;
  if (q.isPending) return <ScreenSkeleton />;
  const empty = reportMissing(q.error);
  return (
    <div className="report-wait" role="status">
      <Hourglass size={26} aria-hidden="true" />
      <h3>
        {empty
          ? "Waiting for the daily report"
          : dbPaused(q.error)
            ? "Numbers paused"
            : "Could not load your numbers"}
      </h3>
      <p>
        {empty
          ? "It has not been loaded yet. It will appear here as soon as it is."
          : loadErrorText(q.error)}
      </p>
      <Button variant="outline" size="sm" className="pulse-button" onClick={() => void q.refetch()}>
        <RefreshCw size={13} /> Try again
      </Button>
    </div>
  );
}

/** "REPORT · 27 NOV" taken from the report itself. */
export function ReportChip() {
  const { data } = useQuery(reportQuery);
  const label = data
    ? new Date(`${data.reportDate}T12:00:00`)
        .toLocaleDateString("en-GB", { day: "numeric", month: "short" })
        .toUpperCase()
    : null;
  return (
    <span className="chip src-chip">{label ? `REPORT · ${label}` : "WAITING FOR REPORT"}</span>
  );
}
