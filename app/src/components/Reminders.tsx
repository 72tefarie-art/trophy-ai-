import { useEffect, useState } from "react";

const VAPID_PUBLIC = "BHV6EWpxJqDUR9quzlzS0uNKqeTHhD6Op_EEbbMtAaFRf-ob3gQo2-BFhEgVDSM8u9GgZ7MlKfOf62FrWSCzuaQ";

function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), "=").replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type Support = "checking" | "yes" | "no";

/** Subscribes this device to the 7 AM / 12 PM / 9 PM reminders. The sender is the GitHub Action in this repo. */
export function Reminders() {
  const [support, setSupport] = useState<Support>("checking");
  const [subscription, setSubscription] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setSupport("no");
      return;
    }
    setSupport("yes");
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => sub && setSubscription(JSON.stringify(sub)))
      .catch(() => undefined);
  }, []);

  const turnOn = async () => {
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setNote("Notifications are blocked. Turn them on for this app in your phone settings.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) });
      setSubscription(JSON.stringify(sub));
      setNote("");
    } catch {
      setNote("Couldn't turn on reminders here. On iPhone, add the app to your Home Screen first and open it from there.");
    }
  };

  return (
    <>
      <h3>🔔 Reminders</h3>
      {support === "no" ? (
        <p className="muted">This browser can't do reminders. On iPhone, install the app to your Home Screen first.</p>
      ) : (
        <>
          <p className="muted">Morning, midday and night nudges with the day's affirmation (7 AM, 12 PM, 9 PM Eastern).</p>
          <button className="primary" onClick={() => void turnOn()}>{subscription === "" ? "Turn on reminders" : "Refresh this device"}</button>
          {note !== "" && <p className="muted" role="status">{note}</p>}
          {subscription !== "" && (
            <>
              <p className="muted">✅ This device is subscribed. To send reminders, copy this into a GitHub secret named <code>PUSH_SUBSCRIPTION</code> (see the README).</p>
              <textarea readOnly rows={4} value={subscription} aria-label="Push subscription" onFocus={(e) => e.currentTarget.select()} />
            </>
          )}
        </>
      )}
    </>
  );
}
