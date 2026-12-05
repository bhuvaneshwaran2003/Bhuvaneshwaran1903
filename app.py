"""Portfolio backend: serves the website and emails contact form messages.

python app.py        start the website
python app.py test   send one test email and show what is wrong if it fails
"""
import os
import re
import smtplib
import sys
import time
from email.message import EmailMessage
from pathlib import Path

from flask import Flask, jsonify, request

BASE_DIR = Path(__file__).resolve().parent


def load_env(path=BASE_DIR / ".env"):
    """Read KEY=value lines from .env without overriding real environment variables."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_env()

MAIL_USER = os.environ.get("MAIL_USER", "bhuvaneshwaransanjay2003@gmail.com")
MAIL_PASSWORD = os.environ.get("GMAIL_APP_PASSWORD", "").replace(" ", "")
LIMITS = {"name": 80, "email": 120, "subject": 150, "message": 4000}
EMAIL_RE = re.compile(r"^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$")
MAX_REQUESTS, WINDOW_SECONDS = 5, 600
recent_requests = {}

app = Flask(__name__, static_folder="public", static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 32 * 1024


@app.get("/")
def home():
    return app.send_static_file("index.html")


def too_many_requests(client):
    """Simple in-memory limit; it resets when the server restarts."""
    now = time.time()
    hits = [t for t in recent_requests.get(client, []) if now - t < WINDOW_SECONDS]
    limited = len(hits) >= MAX_REQUESTS
    if not limited:
        hits.append(now)
    recent_requests[client] = hits
    return limited


def send_email(name, email, subject, message):
    mail = EmailMessage()
    mail["From"] = MAIL_USER
    mail["To"] = MAIL_USER
    mail["Reply-To"] = email
    mail["Subject"] = f"Portfolio: {subject}"
    mail.set_content(f"Name: {name}\nEmail: {email}\n\n{message}")
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as server:
        server.login(MAIL_USER, MAIL_PASSWORD)
        server.send_message(mail)


@app.post("/api/contact")
def contact():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Invalid request."), 400
    if data.get("website"):  # hidden field that only bots fill in
        return jsonify(ok=True)

    fields = {}
    for key, limit in LIMITS.items():
        value = data.get(key)
        value = value.strip() if isinstance(value, str) else ""
        if not value or len(value) > limit:
            return jsonify(error=f"Please check the {key} field."), 400
        if key != "message":
            value = " ".join(value.split())  # no line breaks in email headers
        fields[key] = value
    if not EMAIL_RE.match(fields["email"]):
        return jsonify(error="Please enter a valid email address."), 400

    if too_many_requests(request.remote_addr):
        return jsonify(error="Too many messages. Please try again later."), 429
    if not MAIL_PASSWORD:
        app.logger.error("GMAIL_APP_PASSWORD is not set.")
        return jsonify(error="The Gmail app password is not set on the server."), 503

    try:
        send_email(**fields)
    except smtplib.SMTPAuthenticationError:
        app.logger.exception("Gmail rejected the login")
        return jsonify(error="Gmail rejected the app password."), 502
    except (smtplib.SMTPException, OSError, ValueError):
        app.logger.exception("Could not send email")
        return jsonify(error="Could not send the message."), 502
    return jsonify(ok=True)


def run_test():
    if not MAIL_PASSWORD:
        print(f"GMAIL_APP_PASSWORD is empty. Put it in {BASE_DIR / '.env'}")
        print("On Windows, check that the file is not named .env.txt")
        return
    try:
        send_email("Test", MAIL_USER, "Test message", "The portfolio backend works.")
    except smtplib.SMTPAuthenticationError:
        print("Gmail rejected the login. Use an app password, not your normal password.")
    except (smtplib.SMTPException, OSError) as error:
        print(f"Could not send: {error}")
    else:
        print(f"Test email sent to {MAIL_USER}")


if __name__ == "__main__":
    if sys.argv[1:] == ["test"]:
        run_test()
        sys.exit()
    if not MAIL_PASSWORD:
        print("WARNING: GMAIL_APP_PASSWORD is not set, so messages cannot be sent.")
    app.run(port=int(os.environ.get("PORT", 5000)))
