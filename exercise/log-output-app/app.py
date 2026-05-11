from flask import Flask, jsonify
import psycopg2
import os
import time
import threading
import uuid
from datetime import datetime, timezone

app = Flask(__name__)

def get_db():
    return psycopg2.connect(
        host=os.getenv("POSTGRES_HOST", "postgres"),
        database=os.getenv("POSTGRES_DB", "pingpong"),
        user=os.getenv("POSTGRES_USER", "pingpong"),
        password=os.getenv("POSTGRES_PASSWORD", "pingpong123")
    )

def init_db():
    for attempt in range(10):
        try:
            conn = get_db()
            cur = conn.cursor()
            cur.execute("""
                CREATE TABLE IF NOT EXISTS logs (
                    id SERIAL PRIMARY KEY,
                    hash TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
            """)
            conn.commit()
            cur.close()
            conn.close()
            print("Database initialized successfully")
            return
        except Exception as e:
            print(f"DB not ready (attempt {attempt + 1}/10): {e}")
            time.sleep(3)
    print("WARNING: Could not initialize database after 10 attempts")

def log_writer():
    """Write a random hash + timestamp to DB every 5 seconds."""
    while True:
        try:
            conn = get_db()
            cur = conn.cursor()
            random_hash = str(uuid.uuid4())
            cur.execute(
                "INSERT INTO logs (hash, created_at) VALUES (%s, %s);",
                (random_hash, datetime.now(timezone.utc))
            )
            conn.commit()
            cur.close()
            conn.close()
            print(f"{datetime.now(timezone.utc).isoformat()}: {random_hash}")
        except Exception as e:
            print(f"Log writer error: {e}")
        time.sleep(5)

@app.route("/", methods=["GET"])
def index():
    """Return the latest log entry."""
    try:
        conn = get_db()
        cur = conn.cursor()
        cur.execute("SELECT hash, created_at FROM logs ORDER BY id DESC LIMIT 1;")
        row = cur.fetchone()
        cur.close()
        conn.close()
        if row:
            return jsonify({
                "hash": row[0],
                "timestamp": row[1].isoformat()
            })
        return jsonify({"message": "No logs yet"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/healthz", methods=["GET"])
def healthz():
    try:
        conn = get_db()
        conn.close()
        return jsonify({"status": "ok"}), 200
    except Exception as e:
        return jsonify({"status": "error", "detail": str(e)}), 500

# Initialize DB and start background log writer
init_db()
writer_thread = threading.Thread(target=log_writer, daemon=True)
writer_thread.start()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080)