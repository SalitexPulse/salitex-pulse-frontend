// Daily reports: preview in the app, Excel from the server, PDF by printing the preview, and the history of stored days.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye, FileText, History as HistoryIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import * as api from "@/data/api";
import { getReport, reportQuery } from "@/data/report";
import { money } from "@/data/queries";
import { excel } from "@/lib/pulse/export";
import { Sheet } from "./auth";
import { PanelFrame } from "./panel-frame";
import { DayBody } from "./report-ui";
import { ScreenSkeleton } from "./skeleton";

const cell = (v: unknown, type: string) => {
  if (v == null || v === "") return "–";
  if (typeof v !== "number") return String(v);
  if (type === "rs") return money(v);
  if (type === "pct") return `${v.toFixed(1)}%`;
  if (type === "num") return v.toFixed(1);
  return Math.round(v).toLocaleString("en-PK");
};
const savedText = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

/** The preview is a large window (almost full screen) that grows from the tapped report and shrinks back (PanelFrame size="large"). */
export function ReportPreviewSheet({
  id,
  sample,
  open,
  onClose,
  onExcel,
}: {
  id: string;
  sample: boolean;
  open: boolean;
  onClose: () => void;
  onExcel: () => void;
}) {
  const q = useQuery({
    queryKey: ["report-preview", id],
    queryFn: () => api.reportPreview(id),
    staleTime: 60_000,
    enabled: open,
  });
  const p = q.data;
  return (
    <PanelFrame
      panel={open ? "report-preview" : undefined}
      row={undefined}
      title={p?.name ?? "Report"}
      tone="rose"
      root="Reports"
      crumb="Preview"
      subtitle={p ? `${p.day}${sample ? " · SAMPLE DATA" : ""}` : ""}
      source={sample ? "SAMPLE DATA" : "REPORT"}
      size="large"
      onBack={onClose}
      onClose={onClose}
    >
      {q.isPending ? (
        <ScreenSkeleton today />
      ) : !p ? (
        <p className="spark-empty">Could not load this report.</p>
      ) : (
        <div className="report-preview" id="report-print">
          <header className="print-head">
            <strong>Salitex Pulse · {p.name}</strong>
            <small>
              {p.day}
              {sample ? " · SAMPLE DATA" : ""}
              {p.note ? ` · ${p.note}` : ""}
            </small>
          </header>
          <div className="preview-scroll">
            <table>
              <thead>
                <tr>
                  {p.columns.map((c) => (
                    <th key={c.key}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.rows.slice(0, 200).map((r, i) => (
                  <tr key={i}>
                    {p.columns.map((c) => (
                      <td key={c.key}>{cell(r[c.key], c.type)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <footer className="print-foot">Saved from Salitex Pulse · {savedText(p.savedAt)}</footer>
          <div className="preview-actions no-print">
            <Button className="pulse-button" size="sm" onClick={onExcel}>
              <Download /> Excel
            </Button>
            <Button
              variant="outline"
              className="pulse-button"
              size="sm"
              onClick={() => window.print()}
            >
              <FileText /> PDF
            </Button>
          </div>
        </div>
      )}
    </PanelFrame>
  );
}

/** Stored daily reports: pick a day (calendar or chip) and open it from the database, never from Shopify again. */
export function ReportHistory({ onClose }: { onClose: () => void }) {
  const { data: latest } = useQuery(reportQuery);
  const days = latest?.days ?? [];
  const [day, setDay] = useState<string | undefined>(undefined);
  const q = useQuery({
    queryKey: ["report-day", day],
    queryFn: () => getReport(day),
    enabled: Boolean(day),
    staleTime: Infinity,
  });
  return (
    <Sheet title="Report history" onClose={onClose}>
      {days.length === 0 ? (
        <p className="spark-empty">No stored days yet. One is added every morning.</p>
      ) : (
        <>
          <label className="history-pick">
            <span>Day</span>
            <input
              type="date"
              min={days[days.length - 1]}
              max={days[0]}
              value={day ?? ""}
              onChange={(e) => setDay(days.includes(e.target.value) ? e.target.value : undefined)}
            />
          </label>
          <div className="history-chips" role="list">
            {days.slice(0, 14).map((d) => (
              <button
                key={d}
                role="listitem"
                className={d === day ? "chip-on" : ""}
                onClick={() => setDay(d)}
              >
                {new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                })}
              </button>
            ))}
          </div>
          {day &&
            (q.isPending ? (
              <ScreenSkeleton today />
            ) : q.data ? (
              <DayBody r={q.data} date={q.data.reportDate} />
            ) : (
              <p className="spark-empty">No stored report for this day.</p>
            ))}
        </>
      )}
    </Sheet>
  );
}

export function ReportActions({
  id,
  name,
  sample,
  ready,
}: {
  id: string;
  name: string;
  sample: boolean;
  ready: boolean;
}) {
  const [open, setOpen] = useState(false);
  const save = async () => {
    try {
      if (api.sampleMode()) await excel(await api.downloadReport(id), id);
      else await api.downloadServerReport(id);
      toast.success(sample ? "Sample report saved" : "Report saved");
    } catch {
      toast.error("Could not download report");
    }
  };
  const off = !ready && !sample;
  return (
    <>
      <Button
        variant="ghost"
        className="pulse-button"
        size="sm"
        disabled={off}
        data-zoom=""
        data-zoom-size="large"
        onClick={() => setOpen(true)}
        aria-label={`Preview ${name}`}
      >
        <Eye /> Preview
      </Button>
      <Button
        variant="outline"
        className="pulse-button"
        size="sm"
        disabled={off}
        onClick={() => void save()}
        aria-label={`Download ${name}`}
      >
        <Download /> Excel
      </Button>
      <ReportPreviewSheet
        id={id}
        sample={sample}
        open={open}
        onClose={() => setOpen(false)}
        onExcel={() => void save()}
      />
    </>
  );
}

export function HistoryButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" className="pulse-button" size="sm" onClick={() => setOpen(true)}>
        <HistoryIcon /> History
      </Button>
      {open && <ReportHistory onClose={() => setOpen(false)} />}
    </>
  );
}
