import numpy as np
import pandas as pd
from scipy.optimize import minimize, differential_evolution
from typing import Optional

from .model_trainer import load_models, prepare_features
from .dataset_generator import EXPLOSIVE_TYPES, EXPLOSIVE_COST_PER_KG


PARAM_BOUNDS = {
    "burden": (2.5, 6.0),
    "spacing": (3.0, 7.5),
    "powder_factor": (0.3, 1.8),
    "hole_diameter": (89.0, 311.0),
    "bench_height": (8.0, 18.0),
}

DEFAULT_FIXED = {
    "bench_height": 12.0,
    "hole_diameter": 165.0,
    "rock_hardness": 100.0,
    "rock_density": 2.7,
    "drilling_accuracy": 0.9,
    "explosive_type": "Emulsion",
}


def estimate_cost(burden, spacing, powder_factor, bench_height, hole_diameter, explosive_type):
    volume_per_hole = burden * spacing * bench_height
    explosive_mass = powder_factor * volume_per_hole * 2.7
    cost_explosive = explosive_mass * EXPLOSIVE_COST_PER_KG.get(explosive_type, 1.0)
    drilling_cost_per_m = 15.0 + 0.05 * hole_diameter
    cost_drilling = drilling_cost_per_m * bench_height
    n_holes_per_1000m3 = 1000.0 / volume_per_hole
    total_cost_per_1000m3 = n_holes_per_1000m3 * (cost_explosive + cost_drilling)
    return round(float(total_cost_per_1000m3), 2)


def optimize_blast(
    target_p80: float,
    rock_hardness: float = 100.0,
    rock_density: float = 2.7,
    bench_height: float = 12.0,
    hole_diameter: float = 165.0,
    explosive_type: str = "Emulsion",
    drilling_accuracy: float = 0.9,
    optimize_for: str = "fragmentation",
    cost_weight: float = 0.3,
    model_p80=None,
    model_p50=None,
    label_encoder=None,
):
    if model_p80 is None:
        model_p80, model_p50, label_encoder = load_models()

    bounds = [
        PARAM_BOUNDS["burden"],
        PARAM_BOUNDS["spacing"],
        PARAM_BOUNDS["powder_factor"],
    ]

    def objective(x):
        burden, spacing, pf = x
        params = {
            "burden": burden,
            "spacing": spacing,
            "bench_height": bench_height,
            "hole_diameter": hole_diameter,
            "explosive_type": explosive_type,
            "powder_factor": pf,
            "rock_hardness": rock_hardness,
            "rock_density": rock_density,
            "drilling_accuracy": drilling_accuracy,
        }
        df = pd.DataFrame([params])
        X, _ = prepare_features(df, label_encoder=label_encoder, fit=False)
        pred_p80 = float(model_p80.predict(X)[0])

        frag_error = (pred_p80 - target_p80) ** 2

        if optimize_for == "cost":
            cost = estimate_cost(burden, spacing, pf, bench_height, hole_diameter, explosive_type)
            return (1 - cost_weight) * frag_error / 1000.0 + cost_weight * cost / 100.0
        elif optimize_for == "multi":
            cost = estimate_cost(burden, spacing, pf, bench_height, hole_diameter, explosive_type)
            pred_p50 = float(model_p50.predict(X)[0])
            fines_penalty = max(0, 0.35 - 0.0004 * pred_p80 - 0.15) * 500
            return frag_error / 1000.0 + cost_weight * cost / 100.0 + fines_penalty
        else:
            return frag_error

    result = differential_evolution(
        objective,
        bounds=bounds,
        seed=42,
        maxiter=200,
        tol=1e-8,
        polish=True,
    )

    opt_burden, opt_spacing, opt_pf = result.x

    opt_params = {
        "burden": round(float(opt_burden), 2),
        "spacing": round(float(opt_spacing), 2),
        "bench_height": bench_height,
        "hole_diameter": hole_diameter,
        "explosive_type": explosive_type,
        "powder_factor": round(float(opt_pf), 3),
        "rock_hardness": rock_hardness,
        "rock_density": rock_density,
        "drilling_accuracy": drilling_accuracy,
    }

    df = pd.DataFrame([opt_params])
    X, _ = prepare_features(df, label_encoder=label_encoder, fit=False)
    predicted_p80 = float(model_p80.predict(X)[0])
    predicted_p50 = float(model_p50.predict(X)[0])

    cost = estimate_cost(
        opt_burden, opt_spacing, opt_pf,
        bench_height, hole_diameter, explosive_type,
    )

    alternatives = _generate_alternatives(
        target_p80, rock_hardness, rock_density, bench_height,
        hole_diameter, drilling_accuracy, model_p80, model_p50, label_encoder,
    )

    return {
        "recommended": {
            "burden": opt_params["burden"],
            "spacing": opt_params["spacing"],
            "powder_factor": opt_params["powder_factor"],
        },
        "predicted_p80": round(predicted_p80, 1),
        "predicted_p50": round(predicted_p50, 1),
        "target_p80": target_p80,
        "deviation_mm": round(abs(predicted_p80 - target_p80), 1),
        "cost_per_1000m3": cost,
        "explosive_type": explosive_type,
        "optimization_converged": result.success,
        "alternatives": alternatives,
    }


def _generate_alternatives(
    target_p80, rock_hardness, rock_density, bench_height,
    hole_diameter, drilling_accuracy, model_p80, model_p50, label_encoder,
):
    alternatives = []
    for exp_type in EXPLOSIVE_TYPES:
        bounds = [
            PARAM_BOUNDS["burden"],
            PARAM_BOUNDS["spacing"],
            PARAM_BOUNDS["powder_factor"],
        ]

        def obj(x, et=exp_type):
            burden, spacing, pf = x
            params = {
                "burden": burden, "spacing": spacing, "bench_height": bench_height,
                "hole_diameter": hole_diameter, "explosive_type": et,
                "powder_factor": pf, "rock_hardness": rock_hardness,
                "rock_density": rock_density, "drilling_accuracy": drilling_accuracy,
            }
            df = pd.DataFrame([params])
            X, _ = prepare_features(df, label_encoder=label_encoder, fit=False)
            return (float(model_p80.predict(X)[0]) - target_p80) ** 2

        res = differential_evolution(obj, bounds=bounds, seed=42, maxiter=100, tol=1e-6)
        b, s, pf = res.x

        params = {
            "burden": b, "spacing": s, "bench_height": bench_height,
            "hole_diameter": hole_diameter, "explosive_type": exp_type,
            "powder_factor": pf, "rock_hardness": rock_hardness,
            "rock_density": rock_density, "drilling_accuracy": drilling_accuracy,
        }
        df = pd.DataFrame([params])
        X, _ = prepare_features(df, label_encoder=label_encoder, fit=False)
        pred = float(model_p80.predict(X)[0])
        cost = estimate_cost(b, s, pf, bench_height, hole_diameter, exp_type)

        alternatives.append({
            "explosive_type": exp_type,
            "burden": round(float(b), 2),
            "spacing": round(float(s), 2),
            "powder_factor": round(float(pf), 3),
            "predicted_p80": round(pred, 1),
            "cost_per_1000m3": cost,
        })

    alternatives.sort(key=lambda x: x["cost_per_1000m3"])
    return alternatives
