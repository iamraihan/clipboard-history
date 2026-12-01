import { listen } from "@tauri-apps/api/event";
import { useEffect, useState, type ReactNode } from "react";
import { errorText, ipc } from "../lib/ipc";
import type { Capabilities, Settings, SettingsChange } from "../lib/types";
import { Button, Dialog } from "./Dialog";
import { formToLimits, limitsToForm, type LimitsForm } from "./form";

const INPUT = "h-8 rounded-md border border-line bg-bg px-2 text-fg disabled:opacity-60";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</h2>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Toggle({
  label,
  checked,
  disabled,
  note,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  note?: string | undefined;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2">
      <input
        type="checkbox"
        className="mt-1 accent-accent"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="text-fg">{label}</span>
        {note && <span className="block text-xs text-muted">{note}</span>}
      </span>
    </label>
  );
}

/** The Settings window's main view. Every change is validated and saved by Rust. */
export default function SettingsHome() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const [limits, setLimits] = useState<LimitsForm | null>(null);
  const [apps, setApps] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const show = (s: Settings): void => {
    setSettings(s);
    setLimits(limitsToForm(s.limits));
    setApps(s.excludedApps.join("\n"));
  };

  useEffect(() => {
    let alive = true;
    // The tray's "Pause history" changes settings while this window is open.
    const unlisten = listen<Settings>("settings-changed", (e) => setSettings(e.payload));
    Promise.all([ipc.getSettings(), ipc.capabilities()]).then(
      ([s, c]) => {
        if (!alive) return;
        show(s);
        setCaps(c);
      },
      (e: unknown) => alive && setError(errorText(e)),
    );
    return () => {
      alive = false;
      void unlisten.then((f) => f());
    };
  }, []);

  const change = async (c: SettingsChange, done?: string): Promise<void> => {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const next = await ipc.updateSettings(c);
      if (c.kind === "paused" || c.kind === "autoPaste") setSettings(next);
      else show(next);
      if (done) setSaved(done);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const saveLimits = (): void => {
    if (!limits) return;
    const parsed = formToLimits(limits);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    void change({ kind: "limits", value: parsed.limits }, "History limits saved");
  };

  const close = (): void => {
    ipc.hideSettings().catch((e: unknown) => setError(errorText(e)));
  };

  if (!settings || !limits) {
    return (
      <Dialog role="dialog" title="Settings" actions={<Button onClick={close}>Close</Button>}>
        {error ? (
          <p role="alert" className="mt-3 rounded-md bg-warn-bg px-3 py-1.5 text-xs text-warn-fg">
            {error}
          </p>
        ) : (
          <p className="mt-2 text-muted">Loading…</p>
        )}
      </Dialog>
    );
  }

  const setField = (patch: Partial<LimitsForm>): void => setLimits({ ...limits, ...patch });
  const autoPasteNote =
    caps && !caps.autoPaste ? "This session can't paste for you; picking an item copies it." : undefined;
  const sourceAppKnown = caps?.sourceApp ?? false;

  return (
    <Dialog role="dialog" title="Settings" actions={<Button primary onClick={close}>Done</Button>}>
      <Section title="Recording">
        <Toggle
          label="Pause history"
          note="While paused, nothing you copy is saved."
          checked={settings.paused}
          disabled={busy}
          onChange={(v) => void change({ kind: "paused", value: v })}
        />
        <Toggle
          label="Paste the picked item into the previous window"
          note={autoPasteNote}
          checked={settings.autoPaste}
          disabled={busy || (caps !== null && !caps.autoPaste)}
          onChange={(v) => void change({ kind: "autoPaste", value: v })}
        />
      </Section>

      <Section title="History">
        <label className="flex items-center gap-2">
          <span className="w-40 text-fg">Keep up to</span>
          <input
            className={`${INPUT} w-24`}
            inputMode="numeric"
            value={limits.maxItems}
            disabled={busy}
            onChange={(e) => setField({ maxItems: e.target.value })}
          />
          <span className="text-muted">items (pinned don&apos;t count)</span>
        </label>
        <label className="flex items-center gap-2">
          <span className="w-40 text-fg">Delete items after</span>
          <input
            className={`${INPUT} w-24`}
            inputMode="numeric"
            value={limits.maxAgeDays}
            disabled={busy || limits.keepForever}
            onChange={(e) => setField({ maxAgeDays: e.target.value })}
          />
          <span className="text-muted">days</span>
        </label>
        <Toggle
          label="Keep items forever"
          checked={limits.keepForever}
          disabled={busy}
          onChange={(v) => setField({ keepForever: v })}
        />
        <label className="flex items-center gap-2">
          <span className="w-40 text-fg">Skip items larger than</span>
          <input
            className={`${INPUT} w-24`}
            inputMode="decimal"
            value={limits.maxItemMb}
            disabled={busy}
            onChange={(e) => setField({ maxItemMb: e.target.value })}
          />
          <span className="text-muted">MB</span>
        </label>
        <div>
          <Button disabled={busy} onClick={saveLimits}>
            Save history limits
          </Button>
        </div>
      </Section>

      <Section title="Ignored apps">
        <p className="text-xs text-muted">
          {sourceAppKnown
            ? "Copies from these apps are never saved. One process name per line, e.g. keepassxc."
            : "This session can't tell which app copied something, so this list has no effect here."}
        </p>
        <textarea
          aria-label="Ignored apps, one per line"
          className={`${INPUT} h-20 py-1`}
          value={apps}
          disabled={busy || !sourceAppKnown}
          onChange={(e) => setApps(e.target.value)}
        />
        <div>
          <Button
            disabled={busy || !sourceAppKnown}
            onClick={() => void change({ kind: "excludedApps", value: apps.split("\n") }, "Ignored apps saved")}
          >
            Save ignored apps
          </Button>
        </div>
      </Section>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-warn-bg px-3 py-1.5 text-xs text-warn-fg">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="mt-4 text-xs text-muted">
          {saved}
        </p>
      )}
    </Dialog>
  );
}
