# Blast Optimization Intelligence System

ML-powered blast fragmentation prediction, optimization, and simulation for mining operations.

## Quick Start (Docker)

```bash
cd blast-optimization
docker-compose up --build
```

Open http://localhost:8000

## Local Development

### Backend

```bash
cd backend
pip install -r requirements.txt
python -m app.model_trainer          # Train model (first time)
uvicorn app.main:app --reload        # Start API at :8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev                          # Dev server at :3000 (proxies API to :8000)
```

### Production Build

```bash
cd frontend && npm run build         # Outputs to frontend/dist/
# Copy dist/ to static/ for FastAPI to serve
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/metadata` | Model metrics, feature importance, parameter bounds |
| GET | `/dashboard` | KPIs, distributions, scatter data |
| POST | `/predict_fragmentation` | Predict P80/P50 from blast parameters |
| POST | `/optimize_blast` | Find optimal design for target P80 |
| POST | `/simulate` | Full simulation with fragmentation curve |
| POST | `/sensitivity` | Sensitivity analysis across all parameters |
| POST | `/train` | Retrain model |

## Cloud Deployment

### AWS/GCP/Render

```bash
docker build -t blast-optimization .
docker run -p 8000:8000 blast-optimization
```

For Render: connect repo, set `docker-compose.yml` as deploy config.

## Architecture

- **Backend**: Python FastAPI + scikit-learn (Gradient Boosting)
- **Frontend**: React 18 + Tailwind CSS + Recharts
- **Optimization**: scipy `differential_evolution`
- **Dataset**: 8000 synthetic records with physics-based relationships
