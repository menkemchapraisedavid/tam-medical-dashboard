import os
import requests
from dotenv import load_dotenv
from flask import Flask

load_dotenv()

app = Flask(__name__)

FIREBASE_URL = os.getenv("FIREBASE_DATABASE_URL")


@app.route("/data")
def get_firebase_data():

    url = FIREBASE_URL + "/.json"

    response = requests.get(url)

    print("\n---------------- FIREBASE ----------------")
    print("STATUS:", response.status_code)
    print("CONTENT TYPE:", response.headers.get("Content-Type"))
    print("RESPONSE:", response.text)


    if response.status_code != 200:
        print("ERROR: Firebase request failed")
        return "Check the terminal for Firebase data."

    try:
        data = response.json()

        print("FIREBASE DATA:")
        print(data)

    except ValueError:
        print("ERROR: Firebase did not return valid JSON")
        print("Raw response:", response.text)

    return "Data printed in terminal."


if __name__ == "__main__":
    app.run(debug=True)