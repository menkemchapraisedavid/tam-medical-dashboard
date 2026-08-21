import React, { useState, useEffect } from "react";

// Uses the same "/api" base as the rest of the app (Vite proxies it to Flask).
const API_BASE = "/api";

/**
 * A live table of a patient's readings, pulled from Firebase via the backend.
 * Nothing here is hardcoded — every row comes from /api/readings.
 *
 * Props:
 *   patientId  - which patient to show (default "patient01")
 *   limit      - how many recent readings to show (default 50)
 *   refreshMs  - optional auto-refresh interval in ms (0 = off)
 */
export default function ReadingsTable({ patientId = "patient01", limit = 50, refreshMs = 0 }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      fetch(`${API_BASE}/readings?patient_id=${patientId}&limit=${limit}`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (!cancelled) {
            setRows(data.readings || []);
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

    setLoading(true);
    setError(null);
    load();

    let timer;
    if (refreshMs > 0) timer = setInterval(load, refreshMs);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [patientId, limit, refreshMs]);

  // -1 is the device's "no reading" sentinel — show it as a dash.
  const fmt = (v) => (v === -1 || v === null || v === undefined ? "—" : v);

  if (loading) return <p className="readings-status">Loading readings…</p>;
  if (error) return <p className="readings-status">Could not load readings: {error}</p>;
  if (rows.length === 0) return <p className="readings-status">No readings yet.</p>;

  return (
    <div className="readings-table-wrap">
      <table className="readings-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>SpO₂ (%)</th>
            <th>Heart Rate (bpm)</th>
            <th>Temp (°C)</th>
            <th>Battery (%)</th>
            <th>State</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.timestamp ?? i}>
              <td>{r.datetime || r.time}</td>
              <td>{fmt(r.spo2)}</td>
              <td>{fmt(r.hr)}</td>
              <td>{fmt(r.temp)}</td>
              <td>{r.battery ?? "—"}</td>
              <td>{r.state === "1" ? "Measuring" : "Idle"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}