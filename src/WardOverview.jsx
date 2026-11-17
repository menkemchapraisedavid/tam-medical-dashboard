import React, { useState, useEffect } from "react";

const API_BASE = "/api";

/**
 * Ward overview (dashboard brief 3.1).
 * Shows every patient, sorted with silent/stale devices first, then the
 * ones actively measuring. Driven entirely by /api/ward — no hardcoded data.
 *
 * Props:
 *   onSelectPatient(id) - called when a card is clicked (open detail view)
 *   refreshMs           - poll interval, default 10s
 */
export default function WardOverview({ onSelectPatient, refreshMs = 10000 }) {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      fetch(`${API_BASE}/ward`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (!cancelled) {
            setPatients(data.patients || []);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err.message);
            setLoading(false);
          }
        });
    };

    load();
    const timer = refreshMs > 0 ? setInterval(load, refreshMs) : null;
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [refreshMs]);

  const fmt = (v, suffix = "") =>
    v === -1 || v === null || v === undefined ? "—" : `${v}${suffix}`;

  const ago = (s) => {
    if (s === null || s === undefined) return "no data";
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  };

  const STATUS = {
    stale:     { label: "No signal", className: "ward-stale" },
    measuring: { label: "Live",      className: "ward-live" },
    idle:      { label: "Idle",      className: "ward-idle" },
  };

  if (loading) return <p className="ward-status">Loading ward…</p>;
  if (error) return <p className="ward-status">Could not load ward: {error}</p>;
  if (patients.length === 0) return <p className="ward-status">No patients found.</p>;

  return (
    <div className="ward-grid">
      {patients.map((p) => {
        const s = STATUS[p.status] || STATUS.idle;
        const lowBattery = typeof p.battery === "number" && p.battery <= 20;
        return (
          <button
            key={p.id}
            className={`ward-card ${s.className}`}
            onClick={() => onSelectPatient && onSelectPatient(p.id)}
          >
            <div className="ward-card-head">
              <span className="ward-name">{p.name}</span>
              <span className={`ward-badge ${s.className}`}>{s.label}</span>
            </div>

            <div className="ward-vitals">
              <div><span className="ward-metric">SpO₂</span>{fmt(p.vitals.spo2, "%")}</div>
              <div><span className="ward-metric">HR</span>{fmt(p.vitals.hr)}</div>
              <div><span className="ward-metric">Temp</span>{fmt(p.vitals.temp, "°")}</div>
            </div>

            <div className="ward-card-foot">
              <span>{ago(p.secondsSinceReading)}</span>
              <span className={lowBattery ? "ward-batt-low" : ""}>
                {p.battery == null ? "" : `🔋 ${p.battery}%`}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}