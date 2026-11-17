"""
Quick connection check. Run:  python check_connection.py
Prints whether Firebase is reachable, and the top-level shape of your data,
so you can confirm the backend will find `patients` and `vitals`.
"""
import os
import json
import requests
from dotenv import load_dotenv

load_dotenv()
URL = os.getenv("FIREBASE_DATABASE_URL", "").rstrip("/")

if not URL:
    raise SystemExit("FIREBASE_DATABASE_URL is not set — check your .env file")

print(f"Testing: {URL}\n")
resp = requests.get(f"{URL}/.json", timeout=10)
print(f"HTTP {resp.status_code}")

data = resp.json()
if data is None:
    print("Database is empty (root returned null).")
else:
    print("Top-level keys:", list(data.keys()) if isinstance(data, dict) else type(data).__name__)
    for key in ("patients", "vitals"):
        node = data.get(key) if isinstance(data, dict) else None
        if node is None:
            print(f"  - '{key}': MISSING")
        else:
            sample = next(iter(node)) if isinstance(node, dict) else "0"
            print(f"  - '{key}': found (e.g. key '{sample}')")
    print("\nFull data:")
    print(json.dumps(data, indent=2)[:2000])