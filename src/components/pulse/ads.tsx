// The Ads page infographics (Round 2 · T8): daily ad cost against the target, spend vs sales, and campaign ROAS.
import type { CSSProperties } from "react";
import { money } from "@/data/queries";
import { Sparkline } from "./graphics";
import { Tip } from "./tip";
import type { Pulse } from "./hooks";

type Ads = {
  target: number;
  perDay: { day: string; costPct: number | null; spend: number; net: number }[];
};
type CampaignAds = Pulse["ads"];
const dayName = (d: string) =>
  `${new Date(`${d}T12:00:00`).toLocaleDateString("en", { weekday: "short" })} ${Number(d.slice(8, 10))}`;

/** green-ish indigo when on target, amber when over, red when 3 or more points over */
export function costState(pct: number | null, target: number) {
  if (pct == null) return "none";
  if (pct >= target + 3) return "bad";
  if (pct > target) return "watch";
  return "ok";
}

export function AdsDaily({ ads, onClick }: { ads: Ads; onClick?: () => void }) {
  const target = ads.target;
  const maxCost = Math.max(target * 1.8, ...ads.perDay.map((d) => d.costPct ?? 0)) * 1.08;
  const maxNet = Math.max(...ads.perDay.map((d) => d.net), 1);
  const pos = (v: number) => `${Math.min(100, (v / maxCost) * 100)}%`;
  return (
    <div className="ads-daily" data-zoom="" onClick={onClick}>
      <div className="ads-trend">
        <p>Ad cost % · {ads.perDay.length} days</p>
        <Sparkline
          points={ads.perDay.map((d) => ({ day: d.day, value: d.costPct ?? 0 }))}
          color="var(--indigo)"
          height={56}
          format={(v) => `${v.toFixed(1)}%`}
          refValue={target}
        />
      </div>
      {ads.perDay.map((d, i) => {
        const state = costState(d.costPct, target);
        const over = d.costPct == null ? 0 : d.costPct - target;
        return (
          <div
            className="ads-row anim-in"
            key={d.day}
            style={{ "--i": Math.min(i, 8) } as CSSProperties}
          >
            <span className="ads-day">{dayName(d.day)}</span>
            <div className="ads-track" aria-label={`${d.costPct}% ad cost, target ${target}%`}>
              <span
                className={`ads-fill anim-grow ${state}`}
                style={{ width: pos(d.costPct ?? 0) }}
              />
              <i className="ads-target" style={{ left: pos(target) }} aria-hidden="true" />
            </div>
            <strong className={`ads-pct ${state}`}>
              {d.costPct}%{over > 0 && <small>+{over.toFixed(1)}</small>}
            </strong>
            <Tip
              className="ads-pair-tip"
              size="small"
              align="right"
              focusable={false}
              label={
                <>
                  <strong>{money(d.net)} net sales</strong>
                  <span>{money(d.spend)} ad spend · tap the row for details</span>
                </>
              }
            >
              <div className="ads-pair">
                <span className="pair-net" style={{ width: `${(d.net / maxNet) * 100}%` }} />
                <span className="pair-spend" style={{ width: `${(d.spend / maxNet) * 100}%` }} />
              </div>
            </Tip>
          </div>
        );
      })}
      <p className="ads-legend">
        <span>
          <i className="ads-target-key" /> target {target}%
        </span>
        <span>
          <i className="dot ok" /> on target
        </span>
        <span>
          <i className="dot watch" /> over
        </span>
        <span>
          <i className="dot bad" /> 3+ points over
        </span>
        <span>
          <i className="pair-key net" /> net sales
        </span>
        <span>
          <i className="pair-key spend" /> ad spend
        </span>
      </p>
    </div>
  );
}

/** Campaign ROAS: weak campaigns (under 3×) are amber. */
export function CampaignRoas({
  rows,
  onClick,
}: {
  rows: CampaignAds["byCampaign"];
  onClick: (key: string) => void;
}) {
  const max = Math.max(...rows.map((r) => r.roas ?? 0), 1);
  return (
    <div className="campaign-list">
      {rows.map((r) => {
        const weak = (r.roas ?? 0) < 3;
        return (
          <div className="bar-list-row" key={r.key} data-zoom="" onClick={() => onClick(r.key)}>
            <span>
              {r.key}
              {weak && <small className="returns-note">weak: under 3×</small>}
            </span>
            <div className="bar-list-track">
              <span
                className={weak ? "weak" : ""}
                style={{ width: `${((r.roas ?? 0) / max) * 100}%` }}
              />
            </div>
            <strong>{r.roas}×</strong>
          </div>
        );
      })}
    </div>
  );
}
