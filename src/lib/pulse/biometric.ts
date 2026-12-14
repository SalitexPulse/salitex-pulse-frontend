// What to call the device's biometric sign-in. A web page cannot know which biometric a device really uses
// (Windows Hello may ask for a fingerprint, a face or a PIN), so the wording follows the device family.
export type BiometricKind = "face" | "touch" | "hello" | "fingerprint" | "generic";
export type Biometric = {
  kind: BiometricKind;
  /** the name used in sentences and on the sign-in button */
  label: string;
  /** which icon to draw */
  icon: "face" | "finger";
  /** what the server shows in the device list */
  deviceName: string;
};

const FACE: Biometric = { kind: "face", label: "Face ID", icon: "face", deviceName: "iPhone" };
const TOUCH: Biometric = { kind: "touch", label: "Touch ID", icon: "finger", deviceName: "Mac" };
const HELLO: Biometric = {
  kind: "hello",
  label: "Windows Hello",
  icon: "finger",
  deviceName: "Windows laptop",
};
const FINGER: Biometric = {
  kind: "fingerprint",
  label: "Fingerprint",
  icon: "finger",
  deviceName: "Android phone",
};
const GENERIC: Biometric = {
  kind: "generic",
  label: "Biometric sign-in",
  icon: "finger",
  deviceName: "This device",
};

type Hints = { platform?: string | undefined; maxTouchPoints?: number | undefined };

/**
 * userAgentData.platform wins when the browser gives it; otherwise the user agent text.
 * An iPhone's text contains "Mac OS X", and an iPad in desktop mode says "Macintosh", so those are checked first.
 */
export function biometricFor(ua: string, hints: Hints = {}): Biometric {
  const platform = (hints.platform ?? "").toLowerCase();
  const touch = (hints.maxTouchPoints ?? 0) > 1;
  // Apple phones and tablets first: Safari gives no platform hint, and their text also says "Mac OS X"
  if (/iphone|ipod/.test(ua.toLowerCase())) return FACE;
  if (/ipad/i.test(ua) || (/Macintosh/.test(ua) && touch && platform === "")) {
    return { ...FACE, deviceName: "iPad" };
  }
  // then the browser's own platform hint, which is more reliable than the text
  if (platform === "windows") return HELLO;
  if (platform === "android") return FINGER;
  if (platform === "macos") return TOUCH;
  if (platform !== "") return GENERIC;
  // no hint: read the text
  if (/Windows/.test(ua)) return HELLO;
  if (/Android/.test(ua)) return FINGER;
  if (/Macintosh/.test(ua)) return TOUCH;
  return GENERIC;
}

/** The biometric of the device running this page. */
export function biometric(): Biometric {
  if (typeof navigator === "undefined") return GENERIC;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return biometricFor(navigator.userAgent, {
    platform: nav.userAgentData?.platform,
    maxTouchPoints: navigator.maxTouchPoints,
  });
}

/** What to tell the owner when the device's prompt fails. The browser's error name says why; "unavailable" for everything hid the cause. */
export function biometricError(name: string, b: Biometric = biometric()): string {
  if (name === "NotAllowedError" || name === "AbortError") return `${b.label} cancelled`;
  if (name === "InvalidStateError") return `${b.label} is already added on this device`;
  if (name === "SecurityError") return `${b.label} can't be used from this address`;
  if (name === "NotSupportedError") return `${b.label} is not set up on this device`;
  return `${b.label} failed${name ? ` (${name})` : ""}`;
}

/** Shown under the sign-in and in Settings when the device cannot offer the prompt at all. */
export function biometricSetupHint(b: Biometric = biometric()): string {
  switch (b.kind) {
    case "hello":
      return "Set up Windows Hello (PIN, face or fingerprint) in Windows Settings, then reopen this page.";
    case "face":
      return "Open in Safari, turn on Face ID and iCloud Keychain in Settings.";
    case "touch":
      return "Turn on Touch ID in System Settings.";
    case "fingerprint":
      return "Set a screen lock with fingerprint in Settings.";
    default:
      return "This browser has no device sign-in.";
  }
}
