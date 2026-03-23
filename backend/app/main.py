import json
import logging
import os
from pathlib import Path
from contextlib import asynccontextmanager

import numpy as np
import pandas as pd
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request as StarletteRequest
from fastapi import FastAPI, HTTPException, APIRouter
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field
from typing import Optional


class CSPMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: StarletteRequest, call_next):
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-eval' 'unsafe-inline'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; "
            "connect-src 'self'; "
            "font-src 'self' data:;"
        )
        return response

from .model_trainer import train_model, load_models, predict
from .optimizer import optimize_blast, estimate_cost, PARAM_BOUNDS
from .simulator import simulate_fragmentation, sensitivity_analysis
from .dataset_generator import generate_blast_dataset, EXPLOSIVE_TYPES, EXPLOSIVE_COST_PER_KG

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

MODEL_DIR = Path(__file__).parent / "models"

STATIC_DIR = Path(os.environ.get("STATIC_DIR", Path(__file__).resolve().parent.parent.parent / "static"))
logger.info(f"Static directory: {STATIC_DIR} (exists: {STATIC_DIR.exists()})")

model_p80 = None
model_p50 = None
label_encoder = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global model_p80, model_p50, label_encoder
    if not (MODEL_DIR / "model_p80.pkl").exists():
        logger.info("No trained model found. Training new model...")
        train_model()
    model_p80, model_p50, label_encoder = load_models()
    logger.info("Models loaded successfully")
    logger.info(f"Static dir resolved: {STATIC_DIR.resolve()} exists={STATIC_DIR.exists()}")
    if STATIC_DIR.exists():
        logger.info(f"Static contents: {list(STATIC_DIR.iterdir())}")
    yield


app = FastAPI(
    title="Blast Optimization Intelligence API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(CSPMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter(prefix="/api")


class BlastParams(BaseModel):
    burden: float = Field(4.0, ge=2.5, le=6.0)
    spacing: float = Field(5.0, ge=3.0, le=7.5)
    bench_height: float = Field(12.0, ge=8.0, le=18.0)
    hole_diameter: float = Field(165.0, ge=89.0, le=311.0)
    explosive_type: str = Field("Emulsion")
    powder_factor: float = Field(0.8, ge=0.3, le=1.8)
    rock_hardness: float = Field(100.0, ge=30.0, le=200.0)
    rock_density: float = Field(2.7, ge=2.2, le=3.2)
    drilling_accuracy: float = Field(0.9, ge=0.7, le=1.0)


class OptimizationRequest(BaseModel):
    target_p80: float = Field(150.0, ge=40.0, le=500.0)
    rock_hardness: float = Field(100.0, ge=30.0, le=200.0)
    rock_density: float = Field(2.7, ge=2.2, le=3.2)
    bench_height: float = Field(12.0, ge=8.0, le=18.0)
    hole_diameter: float = Field(165.0, ge=89.0, le=311.0)
    explosive_type: str = Field("Emulsion")
    drilling_accuracy: float = Field(0.9, ge=0.7, le=1.0)
    optimize_for: str = Field("fragmentation")
    cost_weight: float = Field(0.3, ge=0.0, le=1.0)


class TrainRequest(BaseModel):
    model_config = {"protected_namespaces": ()}
    n_samples: int = Field(8000, ge=1000, le=50000)
    model_type: str = Field("gradient_boosting")


@api_router.get("/health")
async def health():
    return {"status": "ok", "model_loaded": model_p80 is not None}


@api_router.get("/metadata")
async def metadata():
    metrics_path = MODEL_DIR / "metrics.json"
    importance_path = MODEL_DIR / "feature_importance.json"
    metrics = json.loads(metrics_path.read_text()) if metrics_path.exists() else {}
    importance = json.loads(importance_path.read_text()) if importance_path.exists() else {}
    return {
        "explosive_types": EXPLOSIVE_TYPES,
        "explosive_costs": EXPLOSIVE_COST_PER_KG,
        "parameter_bounds": PARAM_BOUNDS,
        "model_metrics": metrics,
        "feature_importance": importance,
    }


@api_router.post("/predict_fragmentation")
async def predict_fragmentation(params: BlastParams):
    if params.explosive_type not in EXPLOSIVE_TYPES:
        raise HTTPException(400, f"Invalid explosive_type. Must be one of: {EXPLOSIVE_TYPES}")
    result = predict(params.model_dump(), model_p80, model_p50, label_encoder)
    cost = estimate_cost(
        params.burden, params.spacing, params.powder_factor,
        params.bench_height, params.hole_diameter, params.explosive_type,
    )
    result["cost_per_1000m3"] = cost
    return result


@api_router.post("/optimize_blast")
async def optimize_blast_endpoint(req: OptimizationRequest):
    if req.explosive_type not in EXPLOSIVE_TYPES:
        raise HTTPException(400, f"Invalid explosive_type. Must be one of: {EXPLOSIVE_TYPES}")
    result = optimize_blast(
        target_p80=req.target_p80,
        rock_hardness=req.rock_hardness,
        rock_density=req.rock_density,
        bench_height=req.bench_height,
        hole_diameter=req.hole_diameter,
        explosive_type=req.explosive_type,
        drilling_accuracy=req.drilling_accuracy,
        optimize_for=req.optimize_for,
        cost_weight=req.cost_weight,
        model_p80=model_p80,
        model_p50=model_p50,
        label_encoder=label_encoder,
    )
    return result


@api_router.post("/simulate")
async def simulate(params: BlastParams):
    if params.explosive_type not in EXPLOSIVE_TYPES:
        raise HTTPException(400, f"Invalid explosive_type. Must be one of: {EXPLOSIVE_TYPES}")
    result = simulate_fragmentation(
        **params.model_dump(),
        model_p80=model_p80,
        model_p50=model_p50,
        label_encoder=label_encoder,
    )
    return result


@api_router.post("/sensitivity")
async def sensitivity(params: BlastParams):
    if params.explosive_type not in EXPLOSIVE_TYPES:
        raise HTTPException(400, f"Invalid explosive_type. Must be one of: {EXPLOSIVE_TYPES}")
    result = sensitivity_analysis(
        base_params=params.model_dump(),
        model_p80=model_p80,
        model_p50=model_p50,
        label_encoder=label_encoder,
    )
    return result


@api_router.get("/dashboard")
async def dashboard():
    df = generate_blast_dataset(n_samples=2000, seed=99)

    target_p80 = 200.0
    within_target = float((df["p80"] <= target_p80).mean() * 100)

    avg_p80 = float(df["p80"].mean())
    baseline_p80 = 250.0
    efficiency_gain = round((1 - (avg_p80 / baseline_p80) ** 0.8) * 100, 1)

    p80_hist, bin_edges = np.histogram(df["p80"], bins=30)

    return {
        "kpis": {
            "average_p80": round(avg_p80, 1),
            "median_p80": round(float(df["p80"].median()), 1),
            "pct_within_target": round(within_target, 1),
            "target_p80": target_p80,
            "avg_powder_factor": round(float(df["powder_factor"].mean()), 3),
            "avg_cost_index": round(float(df["powder_factor"].mean() * 1.2 * 100), 1),
            "downstream_efficiency_gain_pct": efficiency_gain,
            "total_blasts": len(df),
        },
        "p80_distribution": {
            "bins": [round(float(b), 1) for b in bin_edges[:-1]],
            "counts": [int(c) for c in p80_hist],
        },
        "scatter_data": {
            "powder_factor": df["powder_factor"].round(3).tolist()[:200],
            "burden": df["burden"].round(2).tolist()[:200],
            "rock_hardness": df["rock_hardness"].round(1).tolist()[:200],
            "spacing": df["spacing"].round(2).tolist()[:200],
            "p80": df["p80"].round(1).tolist()[:200],
        },
        "by_explosive": df.groupby("explosive_type")["p80"].agg(["mean", "std", "count"]).round(1).reset_index().to_dict(orient="records"),
    }


@api_router.post("/train")
async def train(req: TrainRequest):
    global model_p80, model_p50, label_encoder
    result = train_model(n_samples=req.n_samples, model_type=req.model_type)
    model_p80, model_p50, label_encoder = load_models()
    return result


app.include_router(api_router)


def _serve_index():
    index = STATIC_DIR / "index.html"
    if index.exists():
        return FileResponse(index)
    return HTMLResponse("<h1>Frontend not built</h1><p>Run: cd frontend && npm run build</p>", status_code=404)


@app.get("/")
async def serve_root():
    return _serve_index()


@app.get("/dashboard")
@app.get("/design")
@app.get("/optimization")
@app.get("/simulation")
async def serve_spa_routes():
    return _serve_index()


if STATIC_DIR.exists():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=False), name="static")
