"""
TAM backend
-----------
Serves two endpoints the React dashboard (App.jsx) already calls:

  GET /api/patients     -> roster, each patient now includes lat/lng
  GET /api/graph-data    -> SpO2 / Temperature / Blood Rate time series
                            (optionally scoped to ?patient_id=p1)

Run:
    pip install -r requirements.txt
    python take.py

The server listens on http://localhost:5000. Point the React app's
API_BASE at it directly (e.g. API_BASE = "http://localhost:5000/api")
or proxy /api/* to it from your dev server / nginx config.
"""

import random
from datetime import datetime, timedelta

from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # the React dev server runs on a different port, so allow it

# ---------------------------------------------------------------------------
# Patient roster
# ---------------------------------------------------------------------------
# Only the first 3 patients are "wired" on the frontend (ACTIVE_PATIENT_SLOTS),
# so only they get real coordinates + vitals. The rest are placeholders,
# same as your FALLBACK_PATIENTS list (deduped — the original had "p1"
# repeated five times).

PATIENTS = [
    {"id": "p1", "name": "Ngozi Ashu", "condition": "Cancer",
     "dob": "27/11/09", "location": "Bokwai/Buea", "bloodType": "AB",
     "lat": 4.1596, "lng": 9.2531},
    {"id": "p2", "name": "Tabe Divine", "condition": "Diabetes",
     "dob": "14/03/95", "location": "Molyko/Buea", "bloodType": "O+",
     "lat": 4.1450, "lng": 9.2820},
    {"id": "p3", "name": "Ebot Marcel", "condition": "Hypertension",
     "dob": "02/09/88", "location": "Great Soppo/Buea", "bloodType": "B+",
     "lat": 4.1508, "lng": 9.2668},
    {"id": "p4", "name": "Njoya Aicha", "condition": "—",
     "dob": "—", "location": "—", "bloodType": "—", "lat": None, "lng": None},
    {"id": "p5", "name": "Beri Solange", "condition": "—",
     "dob": "—", "location": "—", "bloodType": "—", "lat": None, "lng": None},
    {"id": "p6", "name": "Mbua Fritz", "condition": "—",
     "dob": "—", "location": "—", "bloodType": "—", "lat": None, "lng": None},
    {"id": "p7", "name": "Achu Delphine", "condition": "—",
     "dob": "—", "location": "—", "bloodType": "—", "lat": None, "lng": None},
    {"id": "p8", "name": "Fon Roland", "condition": "—",
     "dob": "—", "location": "—", "bloodType": "—", "lat": None, "lng": None},
]

# ---------------------------------------------------------------------------
# Simulated vitals
# ---------------------------------------------------------------------------
# In a real deployment this would read from a monitor / IoT feed / DB.
# Here we keep an in-memory random-walk stream per patient so repeated
# polling looks like a live monitor instead of static noise.

HISTORY_LENGTH = 20
READING_INTERVAL_MINUTES = 15

METRIC_CONFIG = {
    "SpO2":         {"min": 94,   "max": 100,  "start": 98,   "step": 0.6,  "decimals": 0},
    "Temperature":  {"min": 35.5, "max": 39.0, "start": 36.8, "step": 0.15, "decimals": 1},
    "Blood Rate":   {"min": 55,   "max": 120,  "start": 76,   "step": 3,    "decimals": 0},
}

_streams = {}  # patient_id -> {metric_name: [{"time": "...", "value": ...}, ...]}


def _walk(value, cfg):
    value += random.uniform(-cfg["step"], cfg["step"])
    return max(cfg["min"], min(cfg["max"], value))


def _seed_patient_stream(patient_id):
    now = datetime.now()
    streams = {}
    for metric, cfg in METRIC_CONFIG.items():
        value = cfg["start"]
        readings = []
        for i in range(HISTORY_LENGTH, 0, -1):
            t = now - timedelta(minutes=READING_INTERVAL_MINUTES * i)
            value = _walk(value, cfg)
            readings.append({"time": t.strftime("%H:%M"), "value": round(value, cfg["decimals"])})
        streams[metric] = readings
    _streams[patient_id] = streams


def _advance_patient_stream(patient_id):
    streams = _streams[patient_id]
    now = datetime.now()
    for metric, cfg in METRIC_CONFIG.items():
        last_value = streams[metric][-1]["value"]
        new_value = _walk(last_value, cfg)
        streams[metric].append({"time": now.strftime("%H:%M"), "value": round(new_value, cfg["decimals"])})
        streams[metric] = streams[metric][-HISTORY_LENGTH:]


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/api/patients")
def get_patients():
    return jsonify(PATIENTS)


@app.route("/api/graph-data")
def get_graph_data():
    patient_id = request.args.get("patient_id", PATIENTS[0]["id"])

    if patient_id not in _streams:
        _seed_patient_stream(patient_id)
    else:
        _advance_patient_stream(patient_id)

    # Match the shape App.jsx expects: { "SpO2": {"data": [...]}, ... }
    return jsonify({metric: {"data": readings} for metric, readings in _streams[patient_id].items()})


if __name__ == "__main__":
    for p in PATIENTS[:3]:
        _seed_patient_stream(p["id"])
    app.run(debug=True, port=5000)
