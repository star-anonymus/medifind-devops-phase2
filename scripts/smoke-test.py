"""Signs in as the administrator and opens every main section of the portal's API.

    python scripts/smoke-test.py http://localhost:8088

The account comes from ADMIN_EMAIL / ADMIN_PASSWORD, or from the local .env file.
"""
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request

base = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8088").rstrip("/")
env = dict(os.environ)
dotenv = pathlib.Path(__file__).resolve().parent.parent / ".env"
if dotenv.exists():
    for line in dotenv.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.startswith("#"):
            key, value = line.split("=", 1)
            env.setdefault(key, value)


def call(method, path, body=None, token=None):
    headers = {"Content-Type": "application/json", "User-Agent": "medifind-smoke-test"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(
        base + path, method=method, headers=headers, data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()


failures = 0


def check(name, ok, detail=""):
    global failures
    failures += not ok
    print(f"{'PASS' if ok else 'FAIL'}  {name}  {detail}")


status, body = call("GET", "/health")
health = json.loads(body) if status == 200 else {}
check("API health", status == 200, f"{health.get('version')} {str(health.get('commit'))[:7]}")
status, body = call("GET", "/admin/login")
check("Portal page", status == 200 and b'id="root"' in body, str(status))
status, _ = call("GET", "/metrics")
check("Metrics are not public", status == 404, str(status))
status, _ = call("GET", "/api/admin/users")
check("Admin API refuses visitors", status == 401, str(status))

status, body = call("POST", "/api/auth/login", {"email": env.get("ADMIN_EMAIL"), "password": env.get("ADMIN_PASSWORD")})
data = json.loads(body or b"{}")
data = data.get("data", data)
token = data.get("accessToken") or data.get("token") or (data.get("tokens") or {}).get("accessToken")
check("Administrator signs in", status == 200 and bool(token), str(status))

for name, path in [
    ("Users", "/api/admin/users"),
    ("Verification queue", "/api/admin/responders/pending"),
    ("Responder records", "/api/admin/responders/online"),
    ("SOS monitor", "/api/emergencies"),
    ("System logs", "/api/admin/logs"),
    ("Subscriptions", "/api/admin/subscriptions"),
]:
    status, _ = call("GET", path, token=token)
    check(name, status == 200, str(status))

print(f"\n{failures} failed" if failures else "\nAll checks passed")
sys.exit(1 if failures else 0)
