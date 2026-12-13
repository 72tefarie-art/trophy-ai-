import { useState } from "react";
import type { Sync } from "../state/useSync";
import { appsScriptSource } from "../sync/script";
import { draftKey } from "../sync/storage";
import { decodeConnection } from "../sync/code";

export function SyncPanel({ sync }: { readonly sync: Sync }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState("");
  const script = appsScriptSource(draftKey());

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Couldn't copy automatically. Open “Show the script” below and copy it by hand.");
    }
  };

  if (sync.connected) {
    const { status, message, lastSyncedAt } = sync.snapshot;
    return (
      <>
        <h3>☁️ Google Sheets sync</h3>
        <p className="status">
          {status === "syncing" ? "Syncing…" : status === "offline" ? "📴 Offline" : status === "error" ? "⚠️ Problem" : status === "conflict" ? "⚠️ Needs your choice" : "✅ Connected"}
          {message !== "" && <> · {message}</>}
        </p>
        {lastSyncedAt !== null && <p className="muted">Last synced {new Date(lastSyncedAt.slice(0, 24)).toLocaleString()}.</p>}
        <div className="range">
          <button onClick={sync.syncNow}>Sync now</button>
          <button className="ghost" onClick={() => window.confirm("Disconnect from the sheet? Your data stays here and in the sheet.") && sync.disconnect()}>Disconnect</button>
        </div>
        <details>
          <summary>📱 Add another phone</summary>
          <p className="muted">On the other phone, open Settings, then “Already set this up?”, and paste this code. Treat it like a password.</p>
          <textarea readOnly rows={3} value={sync.connectionCode() ?? ""} aria-label="Connection code" onFocus={(e) => e.currentTarget.select()} />
        </details>
        <p className="muted">Your data is saved to the “Trophy Glow data” tab after every change. The Habits, Checks, To-dos and Summary tabs are there for reading.</p>
      </>
    );
  }

  return (
    <>
      <h3>☁️ Google Sheets sync</h3>
      <p className="muted">Save everything to a Google Sheet you own, and load it on any phone. One-time setup, about 3 minutes.</p>
      <ol className="steps">
        <li>Open a new Google Sheet (<a href="https://sheets.new" target="_blank" rel="noreferrer">sheets.new</a>), then choose <b>Extensions → Apps Script</b>.</li>
        <li>
          Delete what's there, then paste this script (it has your private key in it).{" "}
          <button className="primary small" onClick={() => void copy()}>{copied ? "Copied ✓" : "Copy script"}</button>
          <details>
            <summary>Show the script</summary>
            <textarea readOnly rows={8} value={script} aria-label="Apps Script" onFocus={(e) => e.currentTarget.select()} />
          </details>
        </li>
        <li>Click <b>Deploy → New deployment</b>, pick type <b>Web app</b>. Set <b>Execute as: Me</b> and <b>Who has access: Anyone</b>. Click Deploy and approve Google's permission screens.</li>
        <li>Copy the <b>Web app URL</b> it shows and paste it here:</li>
      </ol>
      <div className="add">
        <input value={url} onChange={(e) => { setUrl(e.target.value); setError(""); }} placeholder="https://script.google.com/macros/s/…/exec" aria-label="Web app URL" />
        <button disabled={url.trim() === ""} onClick={() => setError(sync.connect(url) ?? "")}>Connect</button>
      </div>
      {error !== "" && <p className="warn" role="alert">{error}</p>}
      <details>
        <summary>📱 Already set this up on another phone?</summary>
        <p className="muted">Open Settings on that phone, then “Add another phone”, copy the code and paste it here.</p>
        <div className="add">
          <input value={code} onChange={(e) => { setCode(e.target.value); setError(""); }} placeholder="TGS1.…" aria-label="Connection code to paste" />
          <button
            disabled={code.trim() === ""}
            onClick={() => {
              const decoded = decodeConnection(code);
              setError(decoded ? (sync.connect(decoded.url, decoded.key) ?? "") : "That code isn't valid. Copy it again from the other phone.");
            }}
          >
            Link
          </button>
        </div>
      </details>
      <details>
        <summary>🔒 How private is this?</summary>
        <p className="muted">
          The sheet is yours, and the script only answers requests that include the secret key in it. “Anyone” just means no Google login is needed to reach the address; without the key it returns nothing. The key is saved in this browser, so anyone who unlocks this phone and opens the app can use it. If you ever want to cut access, open the script and change the key, or delete the deployment.
        </p>
      </details>
    </>
  );
}
