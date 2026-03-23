import numpy as np
import pandas as pd
from typing import Optional

from .model_trainer import load_models, prepare_features
from .dataset_generator import EXPLOSIVE_TYPES


def simulate_fragmentation(
    burden: float = 4.0,
    spacing: float = 5.0,
    bench_height: float = 12.0,
    hole_diameter: float = 165.0,
    explosive_type: str = "Emulsion",
    powder_factor: float = 0.8,
    rock_hardness: float = 100.0,
    rock_density: float = 2.7,
    drilling_accuracy: float = 0.9,
    model_p80=None,
    model_p50=None,
    label_encoder=None,
):
    if model_p80 is None:
        model_p80, model_p50, label_encoder = load_models()

    params = {
        "burden": burden,
        "spacing": spacing,
        "bench_height": bench_height,
        "hole_diameter": hole_diameter,
        "explosive_type": explosive_type,
        "powder_factor": powder_factor,
        "rock_hardness": rock_hardness,
        "rock_density": rock_density,
        "drilling_accuracy": drilling_accuracy,
    }

    df = pd.DataFrame([params])
    X, _ = prepare_features(df, label_encoder=label_encoder, fit=False)

    p80 = float(model_p80.predict(X)[0])
    p50 = float(model_p50.predict(X)[0])
    fines_ratio = max(0.02, min(0.50, 0.35 - 0.0004 * p80))

    curve = _rosin_rammler_curve(p80, p50)

    quality = _assess_quality(p80, fines_ratio)

    downstream = _estimate_downstream_impact(p80)

    return {
        "predicted_p80": round(p80, 1),
        "predicted_p50": round(p50, 1),
        "fines_ratio": round(fines_ratio, 4),
        "fragmentation_curve": curve,
        "quality": quality,
        "downstream_impact": downstream,
    }


def sensitivity_analysis(
    base_params: dict,
    model_p80=None,
    model_p50=None,
    label_encoder=None,
):
    if model_p80 is None:
        model_p80, model_p50, label_encoder = load_models()

    vary_params = {
        "burden": np.linspace(2.5, 6.0, 20),
        "spacing": np.linspace(3.0, 7.5, 20),
        "powder_factor": np.linspace(0.3, 1.8, 20),
        "rock_hardness": np.linspace(30.0, 200.0, 20),
        "hole_diameter": np.linspace(89.0, 311.0, 20),
        "bench_height": np.linspace(8.0, 18.0, 20),
    }

    results = {}
    for param_name, values in vary_params.items():
        p80_values = []
        for v in values:
            test_params = base_params.copy()
            test_params[param_name] = float(v)

            df = pd.DataFrame([test_params])
            X, _ = prepare_features(df, label_encoder=label_encoder, fit=False)
            p80 = float(model_p80.predict(X)[0])
            p80_values.append(round(p80, 1))

        p80_range = max(p80_values) - min(p80_values)
        results[param_name] = {
            "values": [round(float(v), 2) for v in values],
            "p80_predictions": p80_values,
            "p80_range": round(p80_range, 1),
            "impact_score": round(p80_range / (max(p80_values) + 1e-6) * 100, 1),
        }

    ranked = sorted(results.items(), key=lambda x: -x[1]["p80_range"])
    sensitivity_ranking = [{"parameter": k, "p80_range": v["p80_range"], "impact_score": v["impact_score"]} for k, v in ranked]

    return {
        "sensitivity_data": results,
        "sensitivity_ranking": sensitivity_ranking,
    }


def _rosin_rammler_curve(p80: float, p50: float):
    n = np.log(np.log(1 / 0.2) / np.log(1 / 0.5)) / np.log(p80 / p50) if p50 > 0 and p80 > p50 else 1.5
    n = max(0.5, min(3.0, n))
    xc = p80 / (np.log(1 / 0.2) ** (1 / n))

    sizes = np.linspace(5, p80 * 2, 50)
    passing = [round(float(1 - np.exp(-(s / xc) ** n)) * 100, 1) for s in sizes]

    return {
        "sizes_mm": [round(float(s), 1) for s in sizes],
        "cumulative_passing_pct": passing,
        "uniformity_index": round(float(n), 2),
        "characteristic_size": round(float(xc), 1),
    }


def _assess_quality(p80: float, fines_ratio: float):
    if p80 <= 120:
        frag_grade = "Excellent"
        frag_color = "green"
    elif p80 <= 200:
        frag_grade = "Good"
        frag_color = "green"
    elif p80 <= 300:
        frag_grade = "Acceptable"
        frag_color = "yellow"
    elif p80 <= 400:
        frag_grade = "Poor"
        frag_color = "orange"
    else:
        frag_grade = "Very Poor"
        frag_color = "red"

    if fines_ratio > 0.30:
        fines_grade = "Excessive Fines"
        fines_color = "red"
    elif fines_ratio > 0.20:
        fines_grade = "Moderate Fines"
        fines_color = "yellow"
    else:
        fines_grade = "Low Fines"
        fines_color = "green"

    score = max(0, min(100, 100 - (p80 - 100) * 0.3 - fines_ratio * 100))

    return {
        "fragmentation_grade": frag_grade,
        "fragmentation_color": frag_color,
        "fines_grade": fines_grade,
        "fines_color": fines_color,
        "overall_score": round(score, 0),
    }


def _estimate_downstream_impact(p80: float):
    baseline_p80 = 250.0
    crushing_energy_factor = (p80 / baseline_p80) ** 0.8
    grinding_energy_factor = (p80 / baseline_p80) ** 1.2
    throughput_factor = (baseline_p80 / p80) ** 0.5

    crushing_savings = round((1 - crushing_energy_factor) * 100, 1)
    grinding_savings = round((1 - grinding_energy_factor) * 100, 1)
    throughput_gain = round((throughput_factor - 1) * 100, 1)

    return {
        "crushing_energy_change_pct": crushing_savings,
        "grinding_energy_change_pct": grinding_savings,
        "throughput_change_pct": throughput_gain,
        "baseline_p80_mm": baseline_p80,
        "interpretation": (
            f"Compared to baseline P80={baseline_p80}mm: "
            f"crushing energy {'saved' if crushing_savings > 0 else 'increased'} by {abs(crushing_savings)}%, "
            f"grinding energy {'saved' if grinding_savings > 0 else 'increased'} by {abs(grinding_savings)}%, "
            f"throughput {'increased' if throughput_gain > 0 else 'decreased'} by {abs(throughput_gain)}%"
        ),
    }
