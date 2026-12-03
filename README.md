# KubeSentinel Console

Analyst-facing Kubernetes threat detection console. It presents network-flow detections, SHAP explanations, MITRE ATT&CK mappings, model benchmarks, pipeline telemetry and SIEM delivery state.

## Run locally

Requirements: Node.js 20.19+ (or 22.12+) and npm.

```sh
npm install
npm run dev
```

The console starts in mock mode by default and does not require a backend. Mock mode seeds realistic alerts and benchmark/health data, streams new events every 2–5 seconds, and supports scripted scenario replay from **Demo replay**.

## Use a real FastAPI backend

The API client uses `http://localhost:8000` by default. To configure the initial backend URL and disable mocks before starting Vite, create a local `.env` file:

```dotenv
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:8000
```

Restart Vite after changing `.env`. The same values can be configured at build time with Docker build arguments. In the console, **Settings → Data source** can switch mock/live mode and set the API URL for the current browser. Live mode expects the API to allow this frontend origin through CORS.

The typed client in `src/api/client.ts` calls:

| Method | Endpoint | Expected payload |
| --- | --- | --- |
| GET | `/api/alerts?limit&class&severity&from&to` | `Alert[]` |
| GET | `/api/alerts/{id}` | `Alert` |
| WS | `/ws/alerts` | JSON `Alert` messages |
| GET | `/api/overview?range=1h` | `OverviewData` |
| GET | `/api/attack/coverage` | `CoverageData` |
| GET | `/api/models` | `ModelResult[]` |
| GET | `/api/health?range=1h` | `PipelineMetrics[]` |
| POST | `/api/replay/{scenario}` | `void` |

WebSocket URLs are derived from `VITE_API_BASE_URL` (`http` → `ws`). The stream reconnects with exponential backoff if the connection drops. API response shapes are defined in `src/types/index.ts`.

## Build and lint

```sh
npm run build
npm run lint
```

## Docker

Build a static Nginx image. Mock mode is enabled by default:

```sh
docker build -t kubesentinel-console .
docker run --rm -p 8080:80 kubesentinel-console
```

To build for a reachable backend:

```sh
docker build \
  --build-arg VITE_USE_MOCK=false \
  --build-arg VITE_API_BASE_URL=https://api.example.internal \
  -t kubesentinel-console .
```

Vite environment variables are embedded at build time. The browser-level Settings override is stored in local storage.

## Kubernetes

Build and publish the image to a registry visible to the cluster, update the image in `k8s/deployment.yaml`, then apply:

```sh
kubectl apply -f k8s/deployment.yaml
```

The manifest creates a two-replica Deployment and an internal ClusterIP Service on port 80. Expose it through your existing ingress/controller as needed.
