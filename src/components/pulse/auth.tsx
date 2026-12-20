import { useEffect, useRef, useState, type ReactNode } from "react";
import { Fingerprint, ScanFace, Delete, X, Check, Trash2, Wifi, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BrandMark } from "./brand";
import { LoginBackdrop, LOGIN_GLASS, RefractDefs, refractionSupported } from "./login-scene";
import * as api from "@/data/api";
import { biometric, biometricSetupHint } from "@/lib/pulse/biometric";
/** The face-scan icon for Face ID, the fingerprint for everything else (Touch ID, Windows Hello, Android). */
export function BiometricIcon({ size = 24 }: { size?: number }) {
  return biometric().icon === "face" ? <ScanFace size={size} /> : <Fingerprint size={size} />;
}
export async function biometricAvailable() {
  try {
    return (
      typeof PublicKeyCredential !== "undefined" &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch {
    return false;
  }
}
export async function biometricSignIn() {
  return api.passkeyLogin();
}
export async function registerBiometric(pin?: string) {
  const b = biometric();
  await api.passkeyRegister(pin, b.deviceName);
  toast.success(`${b.label} is on`);
}
export function OfflineFirst({ retry }: { retry: () => void }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <BrandMark size="lg" />
        <div className="stitch-animation" aria-hidden="true">
          <span className="thread" />
          <Pencil className="needle" size={28} />
          <Wifi className="wifi" size={33} />
        </div>
        <h2>You’re offline</h2>
        <p className="auth-caption">Your numbers will appear as soon as you’re connected</p>
        <Button className="pulse-button" onClick={retry}>
          Try again
        </Button>
      </div>
    </div>
  );
}
/** Which keyboard key a keypad press maps to; null for keys the keypad ignores. */
export function pinKeyFor(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (/^[0-9]$/.test(e.key)) return e.key;
  if (e.key === "Backspace") return "delete";
  if (e.key === "Enter") return "enter";
  return null;
}
/** How long the wrong-PIN shake lasts before the digits clear (keep in step with `pin-shake` in styles.css). */
export const SHAKE_MS = 520;
/** A tiny tick under the finger where the device can do it (not iPhone Safari); never throws. */
const tick = () => {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* no vibration here */
  }
};
export function PinKeys({
  pin,
  onDigit,
  onDelete,
  onEnter,
  disabled = false,
  shake = 0,
  wrong = false,
  status,
}: {
  pin: string;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onEnter?: () => void;
  disabled?: boolean;
  /** Count of wrong tries: every change shakes the row of dots (only the dots, like Apple). */
  shake?: number;
  /** While true the dots show red (the typed PIN was wrong). */
  wrong?: boolean;
  /** A line under the dots (errors, lock countdown). Kept in its own reserved space so nothing jumps. */
  status?: ReactNode;
}) {
  const [pressed, setPressed] = useState("");
  const latest = useRef({ pin, onDigit, onDelete, onEnter, disabled });
  latest.current = { pin, onDigit, onDelete, onEnter, disabled };
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onKey = (e: KeyboardEvent) => {
      const key = pinKeyFor(e);
      if (!key || (e.repeat && key !== "delete")) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const cur = latest.current;
      if (cur.disabled) return;
      if (key === "enter") {
        if (cur.pin.length === 6) cur.onEnter?.();
        return;
      }
      e.preventDefault();
      setPressed(key);
      clearTimeout(timer);
      timer = setTimeout(() => setPressed(""), 90);
      tick();
      if (key === "delete") cur.onDelete();
      else cur.onDigit(key);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, []);
  return (
    <>
      <div
        key={shake}
        className={`pin-dots ${shake ? "pin-shake" : ""} ${wrong ? "wrong" : ""}`}
        aria-label={`${pin.length} of 6 digits entered`}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} className={i < pin.length ? "filled" : ""} />
        ))}
      </div>
      {status !== undefined && <div className="pin-status">{status}</div>}
      <div className="pin-keypad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "delete"].map((key, i) =>
          key === "" ? (
            <span key={i} />
          ) : (
            <Button
              key={key}
              variant="ghost"
              className={`pin-key ${pressed === key ? "pressed" : ""}`}
              disabled={disabled}
              aria-label={key === "delete" ? "Delete digit" : key}
              onClick={() => {
                tick();
                if (key === "delete") onDelete();
                else onDigit(key);
              }}
            >
              {key === "delete" ? <Delete /> : key}
            </Button>
          ),
        )}
      </div>
    </>
  );
}
export function Login({ onLogin }: { onLogin: (owner: api.Owner) => void }) {
  const glass = (() => {
    const q = new URLSearchParams(window.location.search).get("glass");
    return q === "frame" || q === "thick" ? q : LOGIN_GLASS;
  })();
  const [refract] = useState(() => refractionSupported());
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [lockUntil, setLockUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [available, setAvailable] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  // Round 9 (B): a device that has a saved passkey asks for it first, the PIN is the second way.
  //   "face" = the prompt is open · "tap" = the browser wanted a tap first (iOS Safari) · "pin" = the PIN pad
  const [mode, setMode] = useState<"pin" | "face" | "tap">(() =>
    api.faceIdHint() ? (api.noAutoFace() ? "tap" : "face") : "pin",
  );
  const [checked, setChecked] = useState(false);
  const autoRan = useRef(false);
  useEffect(() => {
    void Promise.all([biometricAvailable(), api.passkeysEnabled()]).then(([device, server]) => {
      setAvailable(device && server);
      setChecked(true);
    });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (lockUntil > 0 && now >= lockUntil) {
      setLockUntil(0);
      setError("");
    }
  }, [now, lockUntil]);
  const submit = async (value: string) => {
    if (busy || now < lockUntil) return;
    setBusy(true);
    try {
      const owner = await api.login(value);
      setError("");
      onLogin(owner);
    } catch (e) {
      let message: string;
      if (e instanceof api.ApiError && e.status === 423) {
        const minutes = Number(e.data["minutes"]) || 15;
        setLockUntil(Date.now() + minutes * 60_000);
        message = `Try again in ${minutes} min`;
      } else if (e instanceof api.ApiError && e.status === 401) {
        const left = Number(e.data["left"]);
        message = Number.isFinite(left) ? `Incorrect PIN · ${left} tries left` : "Incorrect PIN";
      } else message = e instanceof Error ? e.message : "Could not sign in";
      // Apple-style: the row of dots shakes red, the phone buzzes, then the digits clear
      setAttempts((n) => n + 1);
      setWrong(true);
      navigator.vibrate?.([40, 30, 40]);
      setError("");
      setTimeout(() => setError(message), 40); // cleared first, so a screen reader reads every wrong try again
      setTimeout(() => {
        setWrong(false);
        setPin("");
      }, SHAKE_MS);
    } finally {
      setBusy(false);
    }
  };
  const digit = (n: string) => {
    if (pin.length >= 6) return;
    const next = pin + n;
    setPin(next);
    if (next.length === 6) void submit(next);
  };
  /** The automatic prompt. A refusal within half a second is the browser asking for a tap; anything else means "PIN". */
  const autoFace = (fromTap = false) => {
    const t0 = performance.now();
    setMode("face");
    biometricSignIn().then(onLogin, (e) => {
      const quick = performance.now() - t0 < 500;
      const refused = e instanceof Error && /cancelled/i.test(e.message);
      setMode(!fromTap && quick && refused ? "tap" : "pin");
    });
  };
  useEffect(() => {
    if (!checked || autoRan.current) return;
    autoRan.current = true;
    const skip = api.noAutoFace();
    api.clearNoAutoFace(); // only the sign-in right after signing out is calm; the next one (lock, cold start) asks again
    if (!available || !api.faceIdHint() || Date.now() < lockUntil) setMode("pin");
    // after signing out on purpose the prompt does not open by itself, but the big "Unlock with Face ID" button comes first (never the bare keypad)
    else if (skip) setMode("tap");
    else autoFace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checked, available]);
  const face = async (recovery = false) => {
    try {
      const owner = await biometricSignIn();
      if (recovery) {
        setForgot(false);
        setReset(true);
      } else onLogin(owner);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `${biometric().label} unavailable`);
    }
  };
  return (
    <div className="auth-stage" data-glass={glass} data-refract={refract ? "on" : "off"}>
      <RefractDefs />
      <LoginBackdrop />
      <div className="lg-signin glass-lg">
        <BrandMark size="lg" />
        <h2>{now < lockUntil ? "A little pause" : "Welcome back"}</h2>
        {mode !== "pin" && now >= lockUntil ? (
          <div className="lg-face-first">
            <span className="lg-face-icon" aria-hidden="true">
              <BiometricIcon size={44} />
            </span>
            {mode === "tap" ? (
              <Button className="pulse-button lg-face-big" onClick={() => autoFace(true)}>
                Unlock with {biometric().label}
              </Button>
            ) : (
              <p role="status">Opening {biometric().label}…</p>
            )}
            <Button variant="link" size="sm" className="lg-forgot" onClick={() => setMode("pin")}>
              Use PIN
            </Button>
          </div>
        ) : (
          <>
            {available && (
              <Button
                variant="outline"
                className="pulse-button lg-face"
                onClick={() => void face()}
                disabled={now < lockUntil}
              >
                <BiometricIcon /> {biometric().label}
              </Button>
            )}
            <PinKeys
              pin={pin}
              onDigit={digit}
              onDelete={() => setPin((p) => p.slice(0, -1))}
              onEnter={() => void submit(pin)}
              disabled={busy || wrong || now < lockUntil || forgot || reset}
              shake={attempts}
              wrong={wrong}
              status={
                <span className="auth-error" aria-live="polite">
                  {error ||
                    (now < lockUntil
                      ? `Try again in ${Math.ceil((lockUntil - now) / 1000)} s`
                      : "")}
                </span>
              }
            />
            <Button variant="link" size="sm" className="lg-forgot" onClick={() => setForgot(true)}>
              Forgot PIN?
            </Button>
          </>
        )}
      </div>
      {forgot && (
        <Sheet title="Forgot your PIN?" onClose={() => setForgot(false)}>
          {api.faceIdHint() ? (
            <>
              <p>Use this device to confirm it’s you.</p>
              <Button className="pulse-button" onClick={() => void face(true)}>
                <BiometricIcon />
                Use {biometric().label}
              </Button>
            </>
          ) : (
            <>
              <p>Ask STL to reset your PIN</p>
              <Button variant="outline" className="pulse-button" disabled>
                WhatsApp · not connected
              </Button>
            </>
          )}
        </Sheet>
      )}
      {reset && (
        <ChangePin
          recovery
          onClose={() => {
            setReset(false);
            void api.logout();
          }}
          onComplete={() => {
            setReset(false);
            const owner = api.getSavedOwner();
            if (owner) onLogin(owner);
          }}
        />
      )}
    </div>
  );
}
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="auth-sheet" onClick={onClose}>
      <div
        className="auth-sheet-card"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          variant="ghost"
          size="icon"
          className="icon-button close"
          aria-label="Close"
          onClick={onClose}
        >
          <X />
        </Button>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
export function BiometricPrompt({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={`Open with ${biometric().label} next time?`} onClose={onClose}>
      <p>Just you. Just this device.</p>
      <Button
        className="pulse-button w-full"
        onClick={() =>
          void registerBiometric()
            .then(onClose)
            .catch((e) =>
              toast.error(
                e instanceof Error ? e.message : `Could not turn on ${biometric().label}`,
              ),
            )
        }
      >
        <BiometricIcon />
        Yes, turn on {biometric().label}
      </Button>
      <Button
        variant="link"
        className="mt-3"
        onClick={() => {
          localStorage.setItem("pulse-no-biometric", "1");
          onClose();
        }}
      >
        Not now
      </Button>
    </Sheet>
  );
}
export function ChangePin({
  onClose,
  onComplete,
  recovery = false,
}: {
  onClose: () => void;
  onComplete: () => void;
  recovery?: boolean;
}) {
  const owner = api.getSavedOwner();
  const skip = recovery || (owner?.method === "passkey" && api.withinTenMinutes(owner.signedAt));
  const [stage, setStage] = useState(skip ? "new" : "old");
  const [pin, setPin] = useState("");
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!recovery) return;
    const timer = setInterval(() => {
      const session = api.getSavedOwner();
      if (!session || !api.withinTenMinutes(session.signedAt)) {
        void api.logout();
        onClose();
        toast.error("Sign in again");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [recovery, onClose]);
  const next = async (value: string) => {
    if (stage === "old") {
      try {
        await api.verifyCurrentPin(value);
      } catch (e) {
        const left = e instanceof api.ApiError ? Number(e.data["left"]) : NaN;
        setError(
          e instanceof api.ApiError && e.status === 423
            ? e.message
            : Number.isFinite(left)
              ? `Incorrect current PIN · ${left} tries left`
              : e instanceof Error
                ? e.message
                : "Could not check your PIN",
        );
        setPin("");
        return;
      }
      setOldPin(value);
      setStage("new");
      setPin("");
      setError("");
    } else if (stage === "new") {
      if (!api.validateNewPin(value)) {
        setError("Choose a unique, non-pattern PIN");
        setPin("");
        return;
      }
      setNewPin(value);
      setStage("confirm");
      setPin("");
      setError("");
    } else {
      if (value !== newPin) {
        setError("PINs don’t match");
        setPin("");
        return;
      }
      try {
        await api.changePin(oldPin ? { oldPin, newPin } : { newPin });
        toast.success("New PIN saved");
        onComplete();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not save PIN");
        setPin("");
      }
    }
  };
  return (
    <Sheet
      title={
        stage === "old" ? "Current PIN" : stage === "new" ? "Set a new PIN" : "Confirm your PIN"
      }
      onClose={onClose}
    >
      <PinKeys
        pin={pin}
        onDigit={(d) => {
          const value = pin + d;
          setPin(value);
          if (value.length === 6) void next(value);
        }}
        onDelete={() => setPin((p) => p.slice(0, -1))}
        onEnter={() => void next(pin)}
      />
      {stage === "new" && (
        <div className="pin-checks">
          <span className={pin.length === 6 ? "valid" : ""}>
            <Check size={12} />6 digits
          </span>
          <span className={pin.length === 6 && !api.simplePin(pin) ? "valid" : ""}>
            <Check size={12} />
            Not a simple pattern
          </span>
        </div>
      )}
      <div className="auth-error">{error}</div>
    </Sheet>
  );
}
export function Security() {
  const [list, setList] = useState<api.Device[]>([]);
  const [available, setAvailable] = useState(false);
  const [change, setChange] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pin, setPin] = useState("");
  const owner = api.getSavedOwner();
  useEffect(() => {
    setList(api.devices());
    void biometricAvailable().then(setAvailable);
  }, []);
  const add = async (currentPin?: string) => {
    try {
      await registerBiometric(currentPin);
      setList(api.devices());
      setAdding(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add device");
      setPin("");
    }
  };
  const signOut = async () => {
    await api.logout();
    window.dispatchEvent(new Event("pulse:signed-out"));
  };
  return (
    <>
      <div className="settings-row">
        <strong>{owner?.name}</strong>
        <Button variant="outline" size="sm" className="pulse-button" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
      <div className="settings-row">
        <p>PIN</p>
        <Button
          variant="outline"
          size="sm"
          className="pulse-button"
          onClick={() => setChange(true)}
        >
          Change PIN
        </Button>
      </div>
      {list
        .filter((d) => d.owner === owner?.name)
        .map((d) => (
          <div className="settings-row" key={d.id}>
            <div className="settings-text">
              <strong>{d.name}</strong>
              <small>
                Added{" "}
                {new Date(d.addedAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                })}
              </small>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${d.name}`}
              onClick={() => void api.removeDevice(d.id).then(() => setList(api.devices()))}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      {!available && (
        <div className="settings-row">
          <div className="settings-text">
            <strong>{biometric().label}</strong>
            <small>{biometricSetupHint()}</small>
          </div>
        </div>
      )}
      {available && (
        <div className="settings-row">
          <p>{biometric().label}</p>
          <Button
            variant="outline"
            size="sm"
            className="pulse-button"
            onClick={() => {
              if (owner && api.withinTenMinutes(owner.signedAt)) void add();
              else setAdding(true);
            }}
          >
            Add this device
          </Button>
        </div>
      )}
      {change && <ChangePin onClose={() => setChange(false)} onComplete={() => setChange(false)} />}
      {adding && (
        <Sheet title="Confirm your PIN" onClose={() => setAdding(false)}>
          <PinKeys
            pin={pin}
            onDelete={() => setPin((p) => p.slice(0, -1))}
            onDigit={(d) => {
              const value = pin + d;
              setPin(value);
              if (value.length === 6) void add(value);
            }}
          />
        </Sheet>
      )}
    </>
  );
}
