
from flask import Flask, render_template

app = Flask(__name__)

@app.route("/")
def index():
    # default parameters passed to the page; JS reads and can override
    params = {
        "L1": 0.35,
        "L2": 0.25,
        "theta1": 20.0,
        "theta2": 40.0,
        "z": 0.12,
        "t1_min": -150.0,
        "t1_max": 150.0,
        "t2_min": -150.0,
        "t2_max": 150.0,
        "speed_deg_s": 40.0
    }
    return render_template("index.html", params=params)

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
