"""
TAM / Nervtek Wearable Patient Monitor — backend
================================================
Reads the wearable's data from Firebase Realtime Database and serves it to the
clinician dashboard. Built to the HTC Level 5 dashboard brief, and kept
backward-compatible with the existing App.jsx.

Firebase (per patient id):
    patients/{id}/readings/{pushId}  -> hr, spo2, temp, accelMag, battery/batteryPct, state, timestamp
    patients/{id}/events/{pushId}    -> type, reason, fromState, toState, lat, lon, smsSent, timestamp, acknowledged
    patients/{id}/device             -> batteryPct, lastSeen, online, firmwareVersion
    patients/{id}/profile (optional) -> name, condition, dob, location, bloodType, lat, lng

Endpoints:
    GET  /api/ward                                   -> triage-sorted overview (3.1)
    GET  /api/patients                               -> roster (compat with App.jsx)
    GET  /api/graph-data?patient_id=..               -> vitals series (compat with App.jsx)
    GET  /api/patients/<id>/vitals                   -> vitals series (RESTful alias)
    GET  /api/patients/<id>/events                   -> event timeline (3.3)
    GET  /api/patients/<id>/device                   -> device status (3.3)
    POST /api/patients/<id>/events/<eid>/acknowledge -> writes acknowledged:true (3.2)
    GET  /api/readings?patient_id=..                 -> raw readings log
    GET  /api/health

.env:
    FIREBASE_DATABASE_URL   (required)
    STALE_SECONDS           (optional, default 180)
"""

import os
import time
from datetime import datetime

import requests
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

load_dotenv()

FIREBASE_DATABASE_URL = os.getenv("FIREBASE_DATABASE_URL", "").rstrip("/")
if not FIREBASE_DATABASE_URL:
    raise RuntimeError("FIREBASE_DATABASE_URL is not set — check your .env file")

STALE_SECONDS = int(os.getenv("STALE_SECONDS", "180"))

app = Flask(__name__)
CORS(app)

METRIC_MAP = {"SpO2": "spo2", "Temperature": "temp", "Blood Rate": "hr"}
INVALID_VALUES = (-1, None, "")
MAX_POINTS = 60


# --------------------------------------------------------------------------
# Firebase + parsing helpers
# --------------------------------------------------------------------------
def firebase_get(path):
    resp = requests.get(f"{FIREBASE_DATABASE_URL}/{path}.json", timeout=10)
    resp.raise_for_status()
    return resp.json()


def firebase_patch(path, payload):
    resp = requests.patch(f"{FIREBASE_DATABASE_URL}/{path}.json", json=payload, timeout=10)
    resp.raise_for_status()
    return resp.json()


def now_ms():
    return int(time.time() * 1000)


def ms_to_iso(ts):
    try:
        return datetime.fromtimestamp(int(ts) / 1000).isoformat(timespec="seconds")
    except (ValueError, TypeError, OSError):
        return None


def ms_to_hhmm(ts):
    try:
        return datetime.fromtimestamp(int(ts) / 1000).strftime("%H:%M")
    except (ValueError, TypeError, OSError):
        return ""


def get_battery(record):
    if not isinstance(record, dict):
        return None
    return record.get("batteryPct", record.get("battery"))


def dict_to_list(node):
    if node is None:
        return []
    if isinstance(node, dict):
        out = []
        for key, value in node.items():
            value = dict(value or {})
            value.setdefault("id", key)
            out.append(value)
        return out
    return [x for x in node if x]


def sorted_readings(patient_node):
    readings = (patient_node or {}).get("readings") or {}
    items = list(readings.values()) if isinstance(readings, dict) else list(readings)
    items = [r for r in items if isinstance(r, dict)]
    items.sort(key=lambda r: r.get("timestamp", 0))
    return items


def latest_valid(readings, field):
    for r in reversed(readings):
        v = r.get(field)
        if v not in INVALID_VALUES:
            return v
    return None


def vitals_series(patient_node):
    """Shape a patient's readings into { 'SpO2': {'data':[...]}, ... }."""
    readings = sorted_readings(patient_node)
    shaped = {}
    for label, field in METRIC_MAP.items():
        series = [
            {"time": ms_to_hhmm(r.get("timestamp")), "value": r.get(field)}
            for r in readings
            if r.get(field) not in INVALID_VALUES
        ]
        shaped[label] = {"data": series[-MAX_POINTS:]}
    return shaped


def patient_summary(pid, pdata):
    """One roster row: id, name, latest valid vitals, battery, state."""
    pdata = pdata or {}
    readings = sorted_readings(pdata)
    latest = readings[-1] if readings else {}
    profile = pdata.get("profile") or {}
    row = {
        "id": pid,
        "name": profile.get("name") or pid.replace("patient", "Patient "),
        "spo2": latest_valid(readings, "spo2"),
        "hr": latest_valid(readings, "hr"),
        "temp": latest_valid(readings, "temp"),
        "battery": get_battery(latest),
        "state": latest.get("state"),
    }
    for k, v in profile.items():
        row.setdefault(k, v)
    return row


# --------------------------------------------------------------------------
# 3.1  Ward overview
# --------------------------------------------------------------------------
@app.route("/api/ward")
def ward_overview():
    try:
        patients_node = firebase_get("patients") or {}
    except requests.RequestException as exc:
        return jsonify({"error": "firebase_unreachable", "detail": str(exc)}), 502

    now = now_ms()
    ward = []
    for pid, pdata in (patients_node.items() if isinstance(patients_node, dict) else []):
        pdata = pdata or {}
        readings = sorted_readings(pdata)
        latest = readings[-1] if readings else {}
        profile = pdata.get("profile") or {}

        last_ts = latest.get("timestamp")
        secs_since = round((now - last_ts) / 1000) if last_ts else None
        stale = secs_since is None or secs_since > STALE_SECONDS
        measuring = str(latest.get("state")) == "1"
        status = "stale" if stale else ("measuring" if measuring else "idle")

        ward.append({
            "id": pid,
            "name": profile.get("name") or pid.replace("patient", "Patient "),
            "status": status,
            "measuring": measuring,
            "stale": stale,
            "vitals": {
                "hr": latest_valid(readings, "hr"),
                "spo2": latest_valid(readings, "spo2"),
                "temp": latest_valid(readings, "temp"),
            },
            "battery": get_battery(latest),
            "secondsSinceReading": secs_since,
            "lastReadingAt": ms_to_iso(last_ts),
            "severity": None,  # reserved for future firmware states (0-3)
        })

    rank = {"stale": 2, "measuring": 1, "idle": 0}
    ward.sort(key=lambda p: (rank[p["status"]], p["secondsSinceReading"] or 0), reverse=True)
    return jsonify({"staleThresholdSeconds": STALE_SECONDS, "patients": ward})


# --------------------------------------------------------------------------
# Compatibility endpoints used by the current App.jsx
# --------------------------------------------------------------------------
@app.route("/api/patients")
def get_patients():
    try:
        node = firebase_get("patients") or {}
    except requests.RequestException as exc:
        return jsonify({"error": "firebase_unreachable", "detail": str(exc)}), 502
    rows = [patient_summary(pid, pdata)
            for pid, pdata in (node.items() if isinstance(node, dict) else [])]
    return jsonify(rows)


@app.route("/api/graph-data")
def graph_data():
    pid = request.args.get("patient_id", "patient01")
    try:
        patient_node = firebase_get(f"patients/{pid}") or {}
    except requests.RequestException as exc:
        return jsonify({"error": "firebase_unreachable", "detail": str(exc)}), 502
    return jsonify(vitals_series(patient_node))


# --------------------------------------------------------------------------
# 3.3  Patient detail
# --------------------------------------------------------------------------
@app.route("/api/patients/<pid>/vitals")
def patient_vitals(pid):
    try:
        patient_node = firebase_get(f"patients/{pid}") or {}
    except requests.RequestException as exc:
        return jsonify({"error": "firebase_unreachable", "detail": str(exc)}), 502
    return jsonify(vitals_series(patient_node))


@app.route("/api/patients/<pid>/events")
def patient_events(pid):
    try:
        events = dict_to_list(firebase_get(f"patients/{pid}/events"))
    except requests.RequestException as exc:
        return jsonify({"error": "firebase_unreachable", "detail": str(exc)}), 502
    for e in events:
        e["acknowledged"] = bool(e.get("acknowledged", False))
        e["at"] = ms_to_iso(e.get("timestamp"))
    events.sort(key=lambda e: e.get("timestamp", 0), reverse=True)
    return jsonify({"patient_id": pid, "events": events})


@app.route("/api/patients/<pid>/device")
def patient_device(pid):
    try:
        device = firebase_get(f"patients/{pid}/device") or {}
    except requests.RequestException as exc:
        return jsonify({"error": "firebase_unreachable", "detail": str(exc)}), 502
    last_seen = device.get("lastSeen")
    return jsonify({
        "battery": get_battery(device),
        "online": device.get("online"),
        "firmwareVersion": device.get("firmwareVersion"),
        "lastSeenAt": ms_to_iso(last_seen),
        "secondsSinceSeen": round((now_ms() - last_seen) / 1000) if last_seen else None,
    })


# --------------------------------------------------------------------------
# 3.2  Emergency — acknowledge (the one write-back)
# --------------------------------------------------------------------------
@app.route("/api/patients/<pid>/events/<eid>/acknowledge", methods=["POST"])
def acknowledge_event(pid, eid):
    try:
        firebase_patch(f"patients/{pid}/events/{eid}", {"acknowledged": True})
        return jsonify({"ok": True, "patient_id": pid, "event_id": eid, "acknowledged": True})
    except requests.HTTPError as exc:
        return jsonify({"ok": False, "error": "write_failed", "detail": str(exc)}), 502
    except requests.RequestException as exc:
        return jsonify({"ok": False, "error": "firebase_unreachable", "detail": str(exc)}), 502


# --------------------------------------------------------------------------
# Raw readings log
# --------------------------------------------------------------------------
@app.route("/api/readings")
def get_readings():
    pid = request.args.get("patient_id", "patient01")
    try:
        limit = int(request.args.get("limit", 50))
    except ValueError:
        limit = 50
    try:
        patient_node = firebase_get(f"patients/{pid}") or {}
    except requests.RequestException as exc:
        return jsonify({"error": "firebase_unreachable", "detail": str(exc)}), 502
    rows = [{
        "time": ms_to_hhmm(r.get("timestamp")),
        "datetime": ms_to_iso(r.get("timestamp")),
        "timestamp": r.get("timestamp"),
        "hr": r.get("hr"), "spo2": r.get("spo2"), "temp": r.get("temp"),
        "accelMag": r.get("accelMag"),
        "battery": get_battery(r), "state": r.get("state"),
    } for r in sorted_readings(patient_node)]
    rows.reverse()
    return jsonify({"patient_id": pid, "count": len(rows), "readings": rows[:limit]})


@app.route("/api/health")
def health():
    try:
        firebase_get("patients")
        return jsonify({"status": "ok"})
    except Exception as exc:  # noqa: BLE001
        return jsonify({"status": "error", "detail": str(exc)}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)