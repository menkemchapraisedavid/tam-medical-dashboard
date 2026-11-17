import React, { useState, useEffect } from "react";
import "./styles.css";
import ReadingsTable from "./ReadingsTable";
import WardOverview from "./WardOverview";
import EmergencyBanner from "./EmergencyBanner";

const API_BASE = "/api";

async function fetchPatients() {
  const res = await fetch(`${API_BASE}/patients`);
  if (!res.ok) throw new Error("Failed to load patients");
  return res.json();
}

async function fetchGraphData(patientId) {
  const url = patientId
    ? `${API_BASE}/graph-data?patient_id=${encodeURIComponent(patientId)}`
    : `${API_BASE}/graph-data`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Graph request failed (${res.status})`);
  const graph = await res.json();

  const vitals = {
    spo2: graph.SpO2?.data ?? [],
    temperature: graph.Temperature?.data ?? [],
    bloodRate: graph["Blood Rate"]?.data ?? [],
  };

  if (!vitals.spo2.length && !vitals.temperature.length && !vitals.bloodRate.length) {
    throw new Error("The backend returned no graph readings");
  }

  return vitals;
}

/*  Fallback placeholder patients (used only until the backend answers */
/*  or if a fetch fails, so the UI never renders empty).               */
const FALLBACK_PATIENTS = [
  { id: "patient01", name: "Patient 01", condition: "—", dob: "—", location: "—", bloodType: "—", lat: null, lng: null },
];

/*  Small inline icon set (no external icon library required)          */
const Icon = {
  Home: () => (
    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg>
  ),
  Bell: () => (
    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 22a2.2 2.2 0 0 0 2.2-2.2H9.8A2.2 2.2 0 0 0 12 22Zm7-5.4V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5.6L3 18.6V20h18v-1.4Z"/></svg>
  ),
  Pulse: () => (
    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M2 12h4l2 7 4-14 2 7h8"/></svg>
  ),
  Settings: () => (
    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 0 0 .1-1 7.6 7.6 0 0 0-.1-1l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.7 7.7 0 0 0-1.7-1L14.4 2a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4l-.4 2.6a7.7 7.7 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.5 11a7.6 7.6 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5a.5.5 0 0 0 .6.2l2.5-1a7.7 7.7 0 0 0 1.7 1l.4 2.6a.5.5 0 0 0 .5.4h4a.5.5 0 0 0 .5-.4l.4-2.6a7.7 7.7 0 0 0 1.7-1l2.5 1a.5.5 0 0 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6ZM12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5Z"/></svg>
  ),
  Logout: () => (
    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M10 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-8v-2h8V5h-8Zm-1 5-1.4 1.4L9.2 11H2v2h7.2l-1.6 1.6L9 16l4-4Z"/></svg>
  ),
  Search: () => (
    <svg viewBox="0 0 24 24" width="18" height="18"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="m21 21-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z"/></svg>
  ),
  Expand: () => (
    <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M14 3h7v7h-2V6.4l-5.3 5.3-1.4-1.4L17.6 5H14Zm-4 18H3v-7h2v4.6l5.3-5.3 1.4 1.4L6.4 19H10Z"/></svg>
  ),
  Pin: () => (
    <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 14.5 9 2.5 2.5 0 0 1 12 11.5Z"/></svg>
  ),
  Nurse: () => (
    <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M12 2a4 4 0 1 1-4 4 4 4 0 0 1 4-4Zm0 10c4.4 0 8 2.2 8 5v3H4v-3c0-2.8 3.6-5 8-5Zm1 1.5h-2V15h-1.5v2H8v1.5h1.5V20H11v-1.5h1.5V17H14v-1.5Z"/></svg>
  ),
  Back: () => (
    <svg viewBox="0 0 24 24" width="18" height="18"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6"/></svg>
  ),
  Close: () => (
    <svg viewBox="0 0 24 24" width="18" height="18"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M6 6l12 12M18 6 6 18"/></svg>
  ),
};

/*  Sparkline: the small in-card preview chart (no axes)               */
function Sparkline({ data, color }) {
  if (!data || data.length === 0) return <div className="spark-empty">No data</div>;
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 220;
  const h = 70;
  const step = w / (data.length - 1 || 1);

  const points = data.map((d, i) => {
    const x = i * step;
    const y = h - ((d.value - min) / range) * (h - 10) - 5;
    return [x, y];
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;
  const gradId = `grad-${color.replace("#", "")}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="sparkline" preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/*  DetailChart: the full X/Y chart shown inside the modal             */
function DetailChart({ data, color, unit }) {
  const w = 640;
  const h = 320;
  const padL = 46;
  const padB = 34;
  const padT = 16;
  const padR = 16;

  const [hover, setHover] = useState(null);

  if (!data || data.length === 0) {
    return <div className="detail-empty">No readings returned by the backend yet.</div>;
  }

  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const step = innerW / (data.length - 1 || 1);

  const points = data.map((d, i) => {
    const x = padL + i * step;
    const y = padT + innerH - ((d.value - min) / range) * innerH;
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const yTicks = 4;

  return (
    <div className="detail-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="detail-chart">
        {Array.from({ length: yTicks + 1 }).map((_, i) => {
          const val = max - (range / yTicks) * i;
          const y = padT + (innerH / yTicks) * i;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} className="grid-line" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="axis-label">
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}
        {points.map((p, i) => {
          const showEvery = Math.ceil(points.length / 6) || 1;
          if (i % showEvery !== 0 && i !== points.length - 1) return null;
          return (
            <text key={i} x={p.x} y={h - padB + 18} textAnchor="middle" className="axis-label">
              {p.time}
            </text>
          );
        })}
        <path d={linePath} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={hover === i ? 6 : 4}
            fill="#fff"
            stroke={color}
            strokeWidth="2.5"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            className="point-dot"
          />
        ))}
        {hover !== null && (
          <g>
            <rect
              x={Math.min(Math.max(points[hover].x - 34, padL), w - padR - 68)}
              y={points[hover].y - 34}
              width="68"
              height="24"
              rx="6"
              className="tooltip-box"
            />
            <text
              x={Math.min(Math.max(points[hover].x, padL + 34), w - padR - 34)}
              y={points[hover].y - 17}
              textAnchor="middle"
              className="tooltip-text"
            >
              {points[hover].value}{unit}
            </text>
          </g>
        )}
      </svg>

      <div className="reading-table">
        <div className="reading-row reading-head">
          <span>Time (x)</span>
          <span>Reading (y)</span>
        </div>
        <div className="reading-scroll">
          {data.map((d, i) => (
            <div className="reading-row" key={i}>
              <span>{d.time}</span>
              <span>{d.value}{unit}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/*  VitalCard: SpO2 / Temperature / Blood Rate small cards             */
function VitalCard({ title, icon, color, data, unit, onExpand }) {
  return (
    <div className="vital-card" style={{ "--accent": color }}>
      <div className="vital-card-head">
        <span className="vital-title">
          <span className="vital-icon">{icon}</span> {title}
        </span>
        <button className="expand-btn" onClick={onExpand} aria-label={`Expand ${title}`}>
          <Icon.Expand />
        </button>
      </div>
      <Sparkline data={data} color={color} />
    </div>
  );
}

/*  Modal                                                              */
function VitalModal({ metric, onClose }) {
  if (!metric) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head" style={{ "--accent": metric.color }}>
          <h3>{metric.title} — detailed readings</h3>
          <button className="close-btn" onClick={onClose} aria-label="Close">
            <Icon.Close />
          </button>
        </div>
        <DetailChart data={metric.data} color={metric.color} unit={metric.unit} />
      </div>
    </div>
  );
}

/*  MapCard                                                            */
function MapCard({ patient }) {
  if (!patient || patient.lat == null || patient.lng == null) {
    return (
      <div className="map-card">
        <div className="map-placeholder">
          <Icon.Pin />
          <span>No location on file for this patient</span>
        </div>
      </div>
    );
  }

  const { lat, lng } = patient;
  const delta = 0.01;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta].join("%2C");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`;

  return (
    <div className="map-card">
      <iframe
        title={`Map location for ${patient.name}`}
        className="map-frame"
        src={src}
        style={{ width: "100%", height: "100%", border: 0, borderRadius: "inherit" }}
        loading="lazy"
      />
    </div>
  );
}

/*  Patient detail view — your original dashboard, now a sub-view      */
function PatientDetail({ patient, vitals, loadingVitals, graphError, onOpenMetric, onBack }) {
  const metrics = vitals
    ? [
        { key: "spo2", title: "SpO2", color: "#3fae55", unit: "%", data: vitals.spo2 },
        { key: "temperature", title: "Temperature", color: "#b13fd1", unit: "°C", data: vitals.temperature },
        { key: "bloodRate", title: "Blood Rate", color: "#e0453f", unit: " bpm", data: vitals.bloodRate },
      ]
    : [];

  return (
    <>
      <main className="main-col">
        <div className="detail-topbar">
          <button className="back-btn" onClick={onBack}>
            <Icon.Back /> Back to ward
          </button>
        </div>

        <div className="greeting-banner">
          <div>
            <span className="greeting-date">Patient detail</span>
            <h2>{patient?.name ?? "—"}</h2>
            <p>Live vitals from the wearable</p>
          </div>
          <div className="doctor-avatar" aria-hidden="true">🧑🏾‍⚕️</div>
        </div>

        <div className="vitals-row">
          <VitalCard title="SpO2" icon="🫁" color="#3fae55" unit="%"
            data={vitals?.spo2} onExpand={() => vitals && onOpenMetric(metrics[0])} />
          <VitalCard title="Temperature" icon="🌡️" color="#b13fd1" unit="°C"
            data={vitals?.temperature} onExpand={() => vitals && onOpenMetric(metrics[1])} />
          <VitalCard title="Blood Rate" icon="❤️" color="#e0453f" unit=" bpm"
            data={vitals?.bloodRate} onExpand={() => vitals && onOpenMetric(metrics[2])} />
        </div>

        {loadingVitals && <div className="vitals-status">Loading readings…</div>}
        {!loadingVitals && graphError && (
          <div className="vitals-status">
            {graphError}. Start Flask with <code>python app.py</code> from <code>backend/flask</code>.
          </div>
        )}

        <div className="readings-card">
          <div className="readings-head">Readings log</div>
          <ReadingsTable patientId={patient?.id} refreshMs={5000} />
        </div>

        <div className="bottom-row">
          <MapCard patient={patient} />

          <div className="nurse-card">
            <div className="nurse-head">
              <span className="nurse-icon"><Icon.Nurse /></span>
              <h3>Appoint a Nurse/Care taker</h3>
            </div>
            <div className="nurse-list">
              {["Praise David jr", "Ache Blessing", "Nkeng Patrick", "Diallo Fatima", "Ojong Bertrand", "Sama Linda"].map((name) => (
                <div className="nurse-row" key={name}>
                  <span className="nurse-avatar">🩺</span>
                  <span className="nurse-name">{name}</span>
                  <button className="appoint-btn">Appoint</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <aside className="right-col">
        <div className="profile-card">
          <div className="profile-head">
            <h3>User Profile</h3>
            <button className="edit-btn" aria-label="Edit profile">✎</button>
          </div>
          <div className="profile-body">
            <span className="profile-avatar">🧑🏾</span>
            <div>
              <div className="profile-name">{patient?.name ?? "—"}</div>
              <div className="profile-condition">{patient?.condition ?? "—"}</div>
            </div>
          </div>
          <div className="profile-stats">
            <div>
              <span className="stat-label">Date of birth</span>
              <span className="stat-value">{patient?.dob ?? "—"}</span>
            </div>
            <div>
              <span className="stat-label">Location</span>
              <span className="stat-value">{patient?.location ?? "—"}</span>
            </div>
            <div>
              <span className="stat-label">Blood type</span>
              <span className="stat-value">{patient?.bloodType ?? "—"}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

/*  Main App — switches between the ward overview and a patient detail */
export default function App() {
  const [view, setView] = useState("ward");        // "ward" | "detail"
  const [patients, setPatients] = useState(FALLBACK_PATIENTS);
  const [selectedId, setSelectedId] = useState(null);
  const [vitals, setVitals] = useState(null);
  const [loadingVitals, setLoadingVitals] = useState(false);
  const [graphError, setGraphError] = useState("");
  const [openMetric, setOpenMetric] = useState(null);
  const [ward, setWard] = useState([]);
  const [ackedIds, setAckedIds] = useState({}); // locally dismissed emergencies

  /* Load the roster once, so the detail view has profile info to show. */
  useEffect(() => {
    fetchPatients()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setPatients(list);
      })
      .catch(() => { /* keep fallback on failure */ });
  }, []);

  const selectedPatient =
    patients.find((p) => p.id === selectedId) ||
    (selectedId ? { id: selectedId, name: selectedId } : null);

  /* Load vitals whenever we open a patient's detail view. */
  useEffect(() => {
    if (view !== "detail" || !selectedId) return;
    let cancelled = false;
    setLoadingVitals(true);
    setGraphError("");
    fetchGraphData(selectedId)
      .then((v) => { if (!cancelled) setVitals(v); })
      .catch((error) => {
        if (!cancelled) { setVitals(null); setGraphError(error.message); }
      })
      .finally(() => { if (!cancelled) setLoadingVitals(false); });
    return () => { cancelled = true; };
  }, [view, selectedId]);

  const openPatient = (id) => {
    setSelectedId(id);
    setView("detail");
  };

  /* Poll the ward for EMERGENCY patients so the banner works on any screen. */
  useEffect(() => {
    let cancelled = false;
    const poll = () => {
      fetch(`${API_BASE}/ward`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (!cancelled && d) setWard(d.patients || []); })
        .catch(() => {});
    };
    poll();
    const timer = setInterval(poll, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  /* Re-arm: once a patient leaves EMERGENCY, clear their acknowledgement so a
     new emergency for them will alert again. */
  useEffect(() => {
    setAckedIds((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const id of Object.keys(next)) {
        const p = ward.find((w) => w.id === id);
        if (!p || p.severity !== 2) { delete next[id]; changed = true; }
      }
      return changed ? next : prev;
    });
  }, [ward]);

  const emergencies = ward.filter((p) => p.severity === 2 && !ackedIds[p.id]);

  return (
    <div className="tam-app">
      <EmergencyBanner
        emergencies={emergencies}
        onAcknowledge={(id) => setAckedIds((prev) => ({ ...prev, [id]: true }))}
        onView={openPatient}
      />

      {/* ---------------- Sidebar ---------------- */}
      <aside className="sidebar">
        <div className="logo">TAM</div>
        <nav className="side-nav">
          <button
            className={`side-icon ${view === "ward" ? "active" : ""}`}
            aria-label="Ward"
            onClick={() => setView("ward")}
          >
            <Icon.Home />
          </button>
          <button className="side-icon" aria-label="Notifications"><Icon.Bell /></button>
          <button className="side-icon" aria-label="Vitals"><Icon.Pulse /></button>
        </nav>
        <div className="side-bottom">
          <button className="side-icon" aria-label="Settings"><Icon.Settings /></button>
          <button className="side-icon" aria-label="Logout"><Icon.Logout /></button>
        </div>
      </aside>

      {view === "ward" ? (
        <main className="main-col ward-main">
          <div className="search-bar">
            <input type="text" placeholder="Search" />
            <Icon.Search />
          </div>

          <div className="greeting-banner">
            <div>
              <span className="greeting-date">Ward overview</span>
              <h2>Patient Monitor</h2>
              <p>Most urgent at the top — silent devices first</p>
            </div>
            <div className="doctor-avatar" aria-hidden="true">🏥</div>
          </div>

          <WardOverview onSelectPatient={openPatient} refreshMs={10000} />
        </main>
      ) : (
        <PatientDetail
          patient={selectedPatient}
          vitals={vitals}
          loadingVitals={loadingVitals}
          graphError={graphError}
          onOpenMetric={setOpenMetric}
          onBack={() => setView("ward")}
        />
      )}

      <VitalModal metric={openMetric} onClose={() => setOpenMetric(null)} />
    </div>
  );
}