# TAM Medical Dashboard

A medical monitoring dashboard: a **React (Vite)** frontend that displays a
patient roster and live-style vitals (SpO2, temperature, blood rate), backed
by a **Flask** API that reads from a **Firebase Realtime Database**.

```
Firebase Realtime DB  ->  Flask backend (/api/*)  ->  React dashboard
```

## Project structure

```
tam-medical-dashboard/
├── src/                  # React frontend (App.jsx, etc.)
├── public/
├── backend/
│   └── flask/
│       ├── app.py             # the API (reads Firebase, serves /api/*)
│       ├── requirements.txt
│       ├── check_connection.py  # utility to test the Firebase connection
│       ├── .env.example
│       └── .env               # you create this (gitignored)
├── package.json
└── vite.config.js        # proxies /api -> localhost:5000 in dev
```

## Prerequisites

- Node.js 18+ and npm
- Python 3.10+
- A Firebase project with a Realtime Database

## 1. Firebase setup

1. In the [Firebase console](https://console.firebase.google.com), open your
   project and go to **Realtime Database**.
2. Copy the database URL at the top of the data panel, e.g.
   `https://tangoma-default-rtdb.europe-west1.firebasedatabase.app`.
3. Open the **Rules** tab and make sure reads are allowed:

   ```json
   {
     "rules": {
       ".read": true,
       ".write": false
     }
   }
   ```

   > `.read: true` is fine for development with sample data. Before using real
   > patient data, lock this down and switch the backend to a service-account
   > key (Firebase Admin SDK).

### Expected data shape

The backend reads two top-level nodes. It is tolerant of minor variations, but
this is the shape it targets:

```json
{
  "patients": {
    "p1": { "name": "Ngozi Ashu", "condition": "Cancer", "dob": "27/11/09",
            "location": "Bokwai/Buea", "bloodType": "AB", "lat": 4.16, "lng": 9.25 }
  },
  "vitals": {
    "p1": {
      "SpO2":        [ { "time": "08:00", "value": 98 } ],
      "Temperature": [ { "time": "08:00", "value": 36.8 } ],
      "Blood Rate":  [ { "time": "08:00", "value": 76 } ]
    }
  }
}
```

## 2. Backend setup

From `backend/flask/`:

```bash
# 1. create your .env from the template
cp .env.example .env
# then edit .env and set FIREBASE_DATABASE_URL to your real URL

# 2. install dependencies (a virtualenv is recommended)
pip install -r requirements.txt

# 3. verify the Firebase connection and see your data shape
python check_connection.py

# 4. run the API
python app.py     # -> http://localhost:5000
```

Test it: open <http://localhost:5000/api/patients> — you should get your
patient list back as JSON.

## 3. Frontend setup

From the project root:

```bash
npm install
npm run dev       # -> http://localhost:5173
```

`vite.config.js` proxies `/api` to `http://localhost:5000`, so the frontend
talks to Flask automatically in development. Keep both running.

## API reference

| Method | Endpoint | Returns |
| ------ | -------- | ------- |
| GET | `/api/patients` | Array of patient objects |
| GET | `/api/graph-data?patient_id=p1` | That patient's vitals, per metric |
| GET | `/api/health` | `{"status": "ok"}` if Firebase is reachable |

## Troubleshooting

- **`/api/patients` returns `[]`** — the `patients` node is empty or named
  differently in your database. Run `python check_connection.py` to see the
  real structure.
- **`Permission denied`** — reads are blocked; set `".read": true` in Rules.
- **Frontend shows "Start Flask…" error** — the backend isn't running, or not
  on port 5000.
- **Charts are empty for a patient** — that patient has no `vitals/<id>` node,
  or the readings aren't `{time, value}` objects.

## Notes

- `debug=True` in `app.py` is for local development only — turn it off before
  deploying.
- The old `take.py` is replaced by `app.py`; delete it.