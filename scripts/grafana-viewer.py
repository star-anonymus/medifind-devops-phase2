"""Creates (or resets) the read-only Grafana account for evaluators.

    python scripts/grafana-viewer.py [address]     default: http://localhost:30080

Reads GRAFANA_ADMIN_PASSWORD from .env and writes the new account there as
GRAFANA_VIEWER_USER and GRAFANA_VIEWER_PASSWORD. Nothing secret is printed.
"""
import base64, json, pathlib, secrets, sys, urllib.error, urllib.request

ENV = pathlib.Path(__file__).resolve().parent.parent / ".env"
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:30080").rstrip("/") + "/grafana/api"
lines = ENV.read_text(encoding="utf-8").splitlines()
env = dict(line.split("=", 1) for line in lines if "=" in line)
USER = env.get("GRAFANA_VIEWER_USER", "evaluator")
PASSWORD = env.get("GRAFANA_VIEWER_PASSWORD") or secrets.token_hex(8)


def call(method, path, body=None, user="admin", password=env["GRAFANA_ADMIN_PASSWORD"]):
    token = base64.b64encode(f"{user}:{password}".encode()).decode()
    request = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body else None,
                                     headers={"Authorization": f"Basic {token}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        return error.code, {}


status, found = call("GET", f"/users/lookup?loginOrEmail={USER}")
if status == 200:
    status, _ = call("PUT", f"/admin/users/{found['id']}/password", {"password": PASSWORD})
elif status == 404:
    status, _ = call("POST", "/admin/users", {"name": "Evaluator", "login": USER, "password": PASSWORD})
if status != 200:
    sys.exit(f"Grafana refused the request: HTTP {status}")

if "GRAFANA_VIEWER_PASSWORD" not in env:
    ENV.write_text("\n".join(lines + [f"GRAFANA_VIEWER_USER={USER}", f"GRAFANA_VIEWER_PASSWORD={PASSWORD}"]) + "\n",
                   encoding="utf-8", newline="\n")

status, orgs = call("GET", "/user/orgs", user=USER, password=PASSWORD)
role = orgs[0]["role"] if status == 200 else "none"
print(f"Account '{USER}' is ready, role: {role}. The password is in .env")
sys.exit(role != "Viewer")
