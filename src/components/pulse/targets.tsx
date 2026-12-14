// Basit's targets: the numbers HE decides (daily sales, ad cost, when a best-seller is "low", delivery promise).
// Same smooth steppers as Ahmed's rules, as quiet rows on one glass card. The cards elsewhere follow them at once.
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveEcomSettings, type EcomSettings } from "@/data/api";
import { pulseQuery } from "@/data/queries";
import { FEATURES } from "@/lib/pulse/features";
import { usePulse } from "./hooks";
import { Stepper } from "./owner";

const LAKH = 100_000;

export function BasitTargets() {
  const { data } = usePulse();
  const queryClient = useQueryClient();
  const saved = data.settings.settings;
  const [s, setS] = useState<EcomSettings>(saved);
  const [orig, setOrig] = useState<EcomSettings>(saved);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const dirty = JSON.stringify(s) !== JSON.stringify(orig);
  const put = <K extends keyof EcomSettings>(k: K, v: EcomSettings[K]) =>
    setS((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await saveEcomSettings(s);
      setS(r.settings);
      setOrig(r.settings);
      await queryClient.invalidateQueries({ queryKey: pulseQuery.queryKey });
      toast.success("Saved. Your cards use the new targets.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not save";
      setErr(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section
        className="glass-card settings-card"
        aria-label="Targets"
        data-offline={online ? undefined : "true"}
      >
        <div className="settings-row">
          <p>Monthly sales target</p>
          <Stepper
            value={Math.round(s.monthlySalesTarget / LAKH)}
            onChange={(n) => put("monthlySalesTarget", n * LAKH)}
            label="Monthly sales target"
            min={10}
            max={10000}
            unit="lakh"
            units="lakh"
            places={4}
          />
        </div>
        <div className="settings-row">
          <p>Daily sales target</p>
          <Stepper
            value={Math.round(s.dailySalesTarget / LAKH)}
            onChange={(n) => put("dailySalesTarget", n * LAKH)}
            label="Daily sales target"
            min={1}
            max={100}
            unit="lakh"
            units="lakh"
          />
        </div>
        <div className="settings-row">
          <p>Ad cost target</p>
          <Stepper
            value={s.adCostTargetPct}
            onChange={(n) => put("adCostTargetPct", n)}
            label="Ad cost target"
            min={1}
            max={50}
            unit="%"
            units="%"
            places={2}
          />
        </div>
        <div className="settings-row">
          <p>A best-seller is low under</p>
          <Stepper
            value={s.coverRedDays}
            onChange={(n) => put("coverRedDays", n)}
            label="A best-seller is low under"
            min={1}
            max={90}
            places={2}
          />
        </div>
        <div className="settings-row">
          <p>Delivery promise</p>
          <Stepper
            value={s.deliveryPromiseDays}
            onChange={(n) => put("deliveryPromiseDays", n)}
            label="Delivery promise"
            min={1}
            max={30}
            places={2}
          />
        </div>
        {FEATURES.quietHours && (
          <div className="settings-row">
            <p>Quiet hours</p>
            <div className="time-row">
              <label>
                From
                <input
                  type="time"
                  value={s.quietStart}
                  onChange={(e) => put("quietStart", e.target.value)}
                />
              </label>
              <label>
                to
                <input
                  type="time"
                  value={s.quietEnd}
                  onChange={(e) => put("quietEnd", e.target.value)}
                />
              </label>
            </div>
          </div>
        )}
      </section>
      <div className={`save-bar ${dirty ? "show" : ""}`} role="region" aria-label="Unsaved changes">
        <span>{!online ? "Connect to save" : err || "Unsaved changes"}</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setS(orig);
            setErr("");
          }}
        >
          Undo
        </Button>
        <Button
          size="sm"
          className="pulse-button"
          onClick={() => void save()}
          disabled={busy || !online}
        >
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </>
  );
}
