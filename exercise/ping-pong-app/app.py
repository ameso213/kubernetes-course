from flask import Flask, jsonify
import psycopg2
import os
import time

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
                CREATE TABLE IF NOT EXISTS pings (
                    id SERIAL PRIMARY KEY,
                    count INTEGER NOT NULL DEFAULT 0
                );
                INSERT INTO pings (count)
                SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM pings);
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

@app.route("/", methods=["GET"])
def index():
    return jsonify({"status": "ok"}), 200

@app.route("/pingpong", methods=["GET"])
def pingpong():
    try:
        conn = get_db()
        cur = conn.cursor()
        cur.execute("UPDATE pings SET count = count + 1 RETURNING count;")
        row = cur.fetchone()
        count = row[0] if row else 0
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({"pong": count})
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

init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080)