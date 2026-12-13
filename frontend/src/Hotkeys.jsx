import { useEffect, useRef } from "react";
import { keyLabel } from "./hotkeys.js";

// Small key cap shown on a button whose shortcut works right now. Hidden on touch-only devices (CSS).
export function Kbd({ id, mac }) {
  return <kbd className="kbd" aria-hidden="true" data-hotkey={id}>{keyLabel(id, mac)}</kbd>;
}

// Alt+/ opens this list of the shortcuts that work on the current page.
export function HotkeyHelp({ tabs, actions, mac, tr, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  const row = (r) => (
    <li key={r.id} className="hk-row">
      <span>{r.name}</span>
      <kbd className="kbd" data-hotkey={r.id}>{keyLabel(r.id, mac)}</kbd>
    </li>
  );
  return (
    <div className="hk-layer" role="presentation" onClick={onClose}>
      <div className="hk-card panel" role="dialog" aria-modal="true" aria-labelledby="hk-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="hk-title">{tr("hkTitle")}</h2>
        <p className="hk-hint">{tr("hkHint").replace("{k}", keyLabel("help", mac))}</p>
        {tabs.length ? (
          <>
            <h3>{tr("hkTabs")}</h3>
            <ul className="hk-list hk-tabs">{tabs.map(row)}</ul>
          </>
        ) : null}
        <h3>{tr("hkHere")}</h3>
        <ul className="hk-list">{actions.map(row)}</ul>
        <p className="hk-hint">{tr("hkSpace")}</p>
        <p className="hk-hint">{tr("hkOnlyHere")}</p>
        <button type="button" ref={closeRef} className="btn btn-primary w-full mt-3" onClick={onClose}>{tr("hkClose")}</button>
      </div>
    </div>
  );
}
