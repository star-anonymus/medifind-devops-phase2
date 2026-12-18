# MediFind: DevOps Phase 2
## Live Portal
https://medifind-devops.vercel.app
[![CI/CD](https://github.com/star-anonymus/medifind-devops-phase2/actions/workflows/cicd.yml/badge.svg)](https://github.com/star-anonymus/medifind-devops-phase2/actions/workflows/cicd.yml)

MediFind is an emergency service for people who cannot make a phone call. This repository holds its
**admin portal** (React) and **API** (Node.js), and everything that takes a commit to production:
Docker, Kubernetes, GitHub Actions, Prometheus, Grafana and Loki. Every tool used is free.

| | |
|---|---|
| Live application | **https://medifind-devops.vercel.app** (portal on Vercel; API on Render or in the cluster) |
| Same application, served entirely by Kubernetes | The address under **Environments → production** on this repository's main page |
| Version and commit in production | [/health](https://medifind-devops.vercel.app/health), and the "App Version" label on every page |
| Grafana | https://medifind-devops.vercel.app/grafana/ (read-only account on request) |
| Pipeline | [Actions](https://github.com/star-anonymus/medifind-devops-phase2/actions) |

**Team:** Shehryar Ahmed (44172), Muhammad Shahzaib Rafaqat (48746)

## Architecture

![Architecture](docs/architecture.png)

1. A merged pull request starts the pipeline: test, build, scan, push, deploy.
2. Images go to GitHub Container Registry, tagged with the commit's short SHA and `latest`.
3. The deploy job writes the new tag to the `deploy` branch. **Flux**, running inside the cluster,
   reads that branch every 10 seconds and applies it. The cluster fetches its own updates, so GitHub
   holds no cluster password and no port is open to the internet.
4. Kubernetes starts the new pod, waits until `/ready` passes, and only then stops the old one.
5. The deploy job is green only after the public address reports the new commit.

## Repository

| Folder | Contents |
|---|---|
| `src/backend` | API: Express, Prisma, Socket.IO, unit tests |
| `src/frontend` | Admin portal: React, Vite, and the nginx configuration |
| `src/version.json` | The version shown by the portal and by `/health` |
| `docker/` | Multi-stage Dockerfiles; containers run as non-root users |
| `docker-compose.yml` | The whole application on one machine |
| `render.yaml` | The cloud copy of the API |
| `k8s/` | Deployments, Services, ConfigMap, Secret template, database, public tunnel |
| `monitoring/` | Prometheus, alert rules, Loki, Promtail, Grafana and its dashboard |
| `gitops/` | Flux, the part that deploys from inside the cluster |
| `.github/workflows/cicd.yml` | The pipeline |

## Run it

### On one machine, with Docker

```bash
./scripts/make-secrets.sh      # random passwords, written to .env (git-ignored)
docker compose up --build      # http://localhost:8088
python scripts/smoke-test.py http://localhost:8088
```

Sign in at `/admin/login` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.

### On Kubernetes (Docker Desktop, Minikube, Kind or K3s)

```bash
./scripts/make-secrets.sh
kubectl apply -f k8s/namespace.yaml -f monitoring/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply --server-side -f gitops/flux-controllers.yaml
kubectl -n flux-system rollout status deploy/source-controller
kubectl apply -f gitops/sync.yaml          # from here on, Flux keeps the cluster up to date

./scripts/live-url.sh                      # prints the public address
gh variable set LIVE_URL --body "$(./scripts/live-url.sh)"   # used by the deploy job
python scripts/grafana-viewer.py           # read-only Grafana account for evaluators
```

Optional demo accounts: see the first lines of `k8s/demo-data-job.yaml`.

In a fork, replace `star-anonymus` in `gitops/sync.yaml` and `k8s/`.

The public address comes from a free Cloudflare quick tunnel. It stays the same while the `cloudflared`
pod lives and changes when that pod is recreated, for example after the machine restarts. One command
then connects everything again (it takes about a minute):

```bash
./scripts/reconnect.sh
```

### The portal on Vercel

Vercel gives the portal an address that never changes. It builds the
`deploy` branch, which the pipeline writes only after the tests and the scan have passed
(`src/frontend/vercel.json`), and passes `/api`, `/uploads`, `/socket.io`, `/health` and `/grafana` on.
`/grafana` always leads to the cluster; the others lead to the API chosen below. Vercel itself serves only
the portal's files.

### The cloud copy of the API

The same API also runs on Render's free plan, with its own database, so the portal keeps working while
the cluster is switched off. [`render.yaml`](render.yaml) describes it and
[`docker/render.Dockerfile`](docker/render.Dockerfile) starts the image the pipeline has already
tested and scanned. One command chooses which copy the portal on Vercel uses:

```bash
./scripts/portal-api.sh cloud      # normal use
./scripts/portal-api.sh cluster    # demonstrations: the traffic then appears in Grafana
```

`platform` in [/health](https://medifind-devops.vercel.app/health) says which one answered. The two have
separate databases. After 15 quiet minutes Render puts the service to sleep, and the next request takes
about a minute. To create it: Render → **New → Blueprint**, choose this repository, enter an
administrator password, then `gh variable set CLOUD_API_URL --body <address>`. From then on the pipeline
also checks that Render serves the new commit.

## Pipeline

| Stage | What runs | Stops when |
|---|---|---|
| Test | ESLint, TypeScript, 101 unit tests, portal build, manifests, alert rules | Anything fails |
| Build | Three images: API, migrator, portal | A Dockerfile fails |
| Scan | Trivy, on every image | A **critical** vulnerability has a fix available |
| Push | ghcr.io, tags `<short SHA>` and `latest` | |
| Deploy | Updates `deploy`, which Flux, Vercel and Render follow, then polls the live address | The new commit is not live in time |

`main` accepts changes only through pull requests whose checks passed. Pull requests run the first
three stages and publish nothing. Actions are pinned to commit hashes.

### Live verification

1. Open the live address and note "App Version: v1.0.0".
2. On a branch, change `src/version.json` to `"version": "v1.0.1 - Live Change Verified"`, open a pull
   request and merge it.
3. Watch the stages under **Actions**.
4. When the deploy job is green, refresh the page: the label shows the new version.

## Observability

![Dashboard: request rate, latency, errors, CPU, memory and logs](docs/screenshots/grafana-dashboard.png)

Searching the API's logs for "login":

![Log search](docs/screenshots/grafana-log-search.png)

* **Metrics.** The API exposes `/metrics`: `http_requests_total`, `http_request_duration_seconds`,
  `socketio_connected_clients`, `app_build_info` and the Node.js process metrics. The public proxy
  answers 404 for this path; Prometheus reads it inside the cluster, together with the kubelet,
  node-exporter and kube-state-metrics.
* **Logs.** Promtail sends the stdout and stderr of every pod to Loki. The API writes JSON lines, so
  logs can be filtered by level. Logs are kept for 7 days.
* **Dashboard.** [`monitoring/dashboards/medifind.json`](monitoring/dashboards/medifind.json): request
  rate, P50/P95/P99 latency, 5xx rate, CPU and memory per pod and node, and a searchable live log.
* **Alerts** ([rules](monitoring/config/alert-rules.yml)): `HighErrorRate` (more than 5% of requests
  answered with 5xx for 2 minutes), `BackendDown`, `HighLatency`, `PodRestarting`.

## Test results (15 December 2026)

**Live change.** [Pull request 2](https://github.com/star-anonymus/medifind-devops-phase2/pull/2) changed
the version to "v1.0.1 - Live Change Verified", and the
[pipeline](https://github.com/star-anonymus/medifind-devops-phase2/actions/runs/49494998254) put it live
about 4 minutes after the merge. During the rollout `/health` was requested continuously:

| Measured | Requests | Failed |
|---|---|---|
| At the cluster | 282 | 0 |
| Through the public address | 121 | 3 |

The three failures were in the tunnel, not the application: its UDP connection timed out while the new
images were downloading. With the tunnel on TCP, the next release lost 1 of 120 public requests and 0 of
223 223 at the cluster; the release after it lost none of 107 and none of 171. The version was then back at v1.0.0, so the change can be demonstrated again.

![Portal after the live change](docs/screenshots/portal-v1.0.1.png)

**Security gate.** The scan stopped the
[first run](https://github.com/star-anonymus/medifind-devops-phase2/actions/runs/49489031811): three
critical vulnerabilities in dependencies. They were fixed in
[pull request 1](https://github.com/star-anonymus/medifind-devops-phase2/pull/1) before the API was published.

**Alert.** Requests to the payment endpoint, which answers 503 here because no payment key is set, pushed
the error rate above 5%. `HighErrorRate` was pending after 31 seconds and firing after 151 seconds. It
cleared about 2 minutes after the requests stopped.

![Dashboard while the alert was firing](docs/screenshots/grafana-alert-firing.png)

**Restart.** The tunnel pod was deleted, which gives it a new public address. `scripts/reconnect.sh`
connected the pipeline and the Vercel site to the new address, and all 11 checks of
`scripts/smoke-test.py` passed afterwards.

## API

The full reference is in **[docs/API.md](docs/API.md)**. The endpoints the portal uses most:

| Method and path | Purpose |
|---|---|
| `GET /health` | Status, version and commit |
| `POST /api/auth/login` | Sign in: `{ "email", "password" }`, answers with a token |
| `GET /api/admin/stats` | Dashboard figures |
| `GET /api/admin/users` | All accounts |
| `GET /api/admin/responders/pending` | Responder applications waiting for review |
| `POST /api/admin/responders/:id/verify` | Approve or reject an application |
| `GET /api/emergencies` | SOS monitor |
| `GET /api/admin/logs` | Audit log |

## Security

* No password or key is in Git. `scripts/make-secrets.sh` creates them on the machine that needs them,
  and they reach the pods through a Kubernetes Secret.
* The pipeline needs one secret, the registry sign-in. It uses `GITHUB_TOKEN`, which GitHub creates for
  each run and withdraws afterwards, so no long-lived key has to be stored as a repository secret.
* Containers run without root rights, and the application's also without Linux capabilities. Promtail is
  the one exception: it must read root-owned log files, and mounts them read-only.
* The database and Prometheus have no public address.

## Known limits

* The cluster runs on a team member's computer, so Kubernetes and Grafana are online while that computer
  is. The portal keeps working through the [cloud copy of the API](#the-cloud-copy-of-the-api).
* Render's free plan deletes uploaded files at every restart, and the free database 30 days after it was
  created.
* The API has one replica, because live connections and the SOS timer are kept in its memory. Updates
  still cause no interruption; a crash means a few seconds until Kubernetes restarts it.
* E-mail and card payments need provider keys, which are not set here. Both are off, and the rest of
  the portal works without them.
* All accounts and emergencies are demo data.

## Phase 2 requirements

| Task | Where |
|---|---|
| 2.1 Repository | Folders above; `main` protected, changes arrive by pull request with passing checks |
| 2.2 Docker | [`docker/`](docker), [`docker-compose.yml`](docker-compose.yml), [images](https://github.com/star-anonymus?tab=packages&repo_name=medifind-devops-phase2) tagged with short SHA and `latest` |
| 2.3 Kubernetes | [`k8s/`](k8s): Deployments with probes, ClusterIP and NodePort Services, ConfigMap, Secret |
| 2.4 CI/CD | [`cicd.yml`](.github/workflows/cicd.yml): lint, tests, build, Trivy, push, deploy |
| 2.5 Live verification | [Live verification](#live-verification) and [Test results](#test-results-15-december-2026) |
| 2.6 Observability | [`monitoring/`](monitoring): Prometheus, Loki, Promtail, Grafana, 4 alert rules |
| Diagram | [PNG](docs/architecture.png), [SVG](docs/architecture.svg) |

## Contributions

| Member | Work |
|---|---|
| Shehryar Ahmed (44172) | API and database; Docker, Kubernetes, CI/CD pipeline, monitoring |
| Muhammad Shahzaib Rafaqat (48746) | Admin portal (frontend); testing and documentation |
