import React, { useEffect, useRef } from "react";

/* A short beep via the Web Audio API — no audio file needed. Browsers may
   block it until the user has interacted with the page; that's fine. */
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch (e) {
    /* ignore — sound is a nice-to-have, not required */
  }
}

/**
 * Emergency banner (brief 3.2). Interrupts on any EMERGENCY patient, showing
 * what triggered it, an optional location link, and an Acknowledge button.
 *
 * Props:
 *   emergencies    - array of ward patients currently at EMERGENCY (unacked)
 *   onAcknowledge(id)
 *   onView(id)
 */
export default function EmergencyBanner({ emergencies, onAcknowledge, onView }) {
  const prevCount = useRef(0);

  useEffect(() => {
    if (emergencies.length > prevCount.current) beep();
    prevCount.current = emergencies.length;
  }, [emergencies.length]);

  if (!emergencies.length) return null;

  const top = emergencies[0];
  const more = emergencies.length - 1;
  const t = top.trigger || {};
  const loc = top.location; // present only on real device events with GPS

  return (
    <div className="emergency-banner" role="alert" aria-live="assertive">
      <span className="eb-pulse" aria-hidden="true" />
      <div className="eb-body">
        <div className="eb-title">
          🚨 EMERGENCY — {top.name}
          {more > 0 && <span className="eb-more"> (+{more} more)</span>}
        </div>
        <div className="eb-reason">
          {t.type ? `${t.type}: ` : ""}{t.reason || "Critical vitals"}
        </div>
      </div>

      {loc && loc.lat != null && loc.lon != null && (
        <a
          className="eb-btn eb-map"
          href={`https://www.openstreetmap.org/?mlat=${loc.lat}&mlon=${loc.lon}#map=17/${loc.lat}/${loc.lon}`}
          target="_blank"
          rel="noreferrer"
        >
          Location
        </a>
      )}
      <button className="eb-btn eb-view" onClick={() => onView(top.id)}>Open</button>
      <button className="eb-btn eb-ack" onClick={() => onAcknowledge(top.id)}>Acknowledge</button>
    </div>
  );
}