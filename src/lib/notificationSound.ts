const SOUND_PREF_KEY = "healthkiosk-sound-enabled";

let sharedAudioContext: AudioContext | null = null;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioContext) {
    try {
      sharedAudioContext = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioContext;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Unlocks Web Audio on first user interaction so incoming message chimes can
 * play reliably on mobile Safari, iOS WebViews, and Android Chrome.
 */
export function unlockNotificationAudio(): () => void {
  if (typeof window === "undefined" || unlockBound) return () => {};
  unlockBound = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  };

  const events = ["pointerdown", "keydown", "touchstart"] as const;
  events.forEach((evt) =>
    window.addEventListener(evt, unlock, { passive: true, once: true }),
  );

  return () => {
    events.forEach((evt) => window.removeEventListener(evt, unlock));
    unlockBound = false;
  };
}

/**
 * Plays a gentle, zero-dependency clinical chime via Web Audio API.
 * Never fails if audio hardware or autoplay policies block playback.
 */
export function playNotificationChime(kind: "message" | "alert" = "message"): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const notes =
      kind === "alert"
        ? [
            { freq: 659.25, start: 0, dur: 0.14 }, // E5
            { freq: 880.0, start: 0.14, dur: 0.22 }, // A5
          ]
        : [
            { freq: 587.33, start: 0, dur: 0.11 }, // D5
            { freq: 783.99, start: 0.11, dur: 0.16 }, // G5
          ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.09, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
    }
  } catch {
    // Ignore autoplay/device audio errors
  }
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

/**
 * Displays a native OS/phone notification when permission is granted.
 * Callers must pass only generic non-PHI copy (never symptoms or diagnoses).
 */
export async function showBrowserNotification(params: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<void> {
  if (getNotificationPermission() !== "granted") return;

  const targetUrl = params.url || "/consultation";
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body: params.body,
    icon: "/icon-192.png",
    badge: "/favicon-32x32.png",
    tag: params.tag,
    renotify: Boolean(params.tag),
    silent: !isSoundEnabled(),
    data: { url: targetUrl },
  };

  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && "showNotification" in registration) {
        await registration.showNotification(params.title, options);
        return;
      }
    }
    const notif = new Notification(params.title, options);
    notif.onclick = () => {
      window.focus();
      window.location.href = targetUrl;
      notif.close();
    };
  } catch {
    // Ignore OS notification errors in restricted webviews
  }
}
