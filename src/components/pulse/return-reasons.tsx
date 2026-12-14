import { useState } from "react";
import { Ruler, Palette, BadgeAlert, Clock, Undo2, PackageX, CircleHelp } from "lucide-react";
import { NotLiveBlock } from "./not-live";
import type { FieldSource } from "@/lib/pulse/not-live";

export type ReasonRow = { reason: string; count: number; where: string };
type View = "city" | "product";

const ICONS: [RegExp, typeof Ruler][] = [
  [/size|fit|stitch/i, Ruler],
  [/colou?r|shade/i, Palette],
  [/quality|damage|defect|fabric/i, BadgeAlert],
  [/late|delay|slow/i, Clock],
  [/mind|refus|cancel|not want/i, Undo2],
  [/wrong|missing|item/i, PackageX],
];
const iconFor = (reason: string) => ICONS.find(([re]) => re.test(reason))?.[1] ?? CircleHelp;

/** Right 40% of the fulfilment screen: top return reasons by city or by product. Ready for PostEx rows; until then it says so. */
export function ReturnReasons({
  source,
  byCity = [],
  byProduct = [],
}: {
  source?: FieldSource | undefined;
  byCity?: ReasonRow[];
  byProduct?: ReasonRow[];
}) {
  const [view, setView] = useState<View>("city");
  const rows = (view === "city" ? byCity : byProduct).slice(0, 6);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <>
      <div className="seg" role="tablist" aria-label="Group reasons by">
        {(["city", "product"] as View[]).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={view === v}
            className={view === v ? "seg-on" : ""}
            onClick={() => setView(v)}
          >
            By {v}
          </button>
        ))}
      </div>
      {source?.status === "not_live" || rows.length === 0 ? (
        <NotLiveBlock
          source={source}
          what="Top return reasons by city and by product appear here once PostEx is connected."
        />
      ) : (
        <ul className="reason-list">
          {rows.map((r) => {
            const Icon = iconFor(r.reason);
            return (
              <li key={`${r.reason}-${r.where}`}>
                <Icon size={16} aria-hidden="true" />
                <span className="reason-name">
                  {r.reason}
                  <small>{r.where}</small>
                </span>
                <span className="reason-bar" aria-hidden="true">
                  <i style={{ width: `${(r.count / max) * 100}%` }} />
                </span>
                <b>{r.count}</b>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
