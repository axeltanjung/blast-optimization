import numpy as np
import pandas as pd
from typing import Optional


EXPLOSIVE_TYPES = ["ANFO", "Emulsion", "Watergel", "DynamiteBlend", "HeavyANFO"]
EXPLOSIVE_FACTOR = {"ANFO": 0.0, "Emulsion": -8.0, "Watergel": -4.0, "DynamiteBlend": -12.0, "HeavyANFO": -6.0}
EXPLOSIVE_COST_PER_KG = {"ANFO": 0.8, "Emulsion": 1.5, "Watergel": 1.2, "DynamiteBlend": 2.0, "HeavyANFO": 1.1}


def generate_blast_dataset(n_samples: int = 8000, seed: Optional[int] = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    burden = rng.uniform(2.5, 6.0, n_samples)
    spacing = rng.uniform(3.0, 7.5, n_samples)
    bench_height = rng.uniform(8.0, 18.0, n_samples)
    hole_diameter = rng.uniform(89.0, 311.0, n_samples)
    explosive_type = rng.choice(EXPLOSIVE_TYPES, n_samples)
    powder_factor = rng.uniform(0.3, 1.8, n_samples)
    rock_hardness = rng.uniform(30.0, 200.0, n_samples)
    rock_density = rng.uniform(2.2, 3.2, n_samples)
    drilling_accuracy = rng.uniform(0.7, 1.0, n_samples)

    explosive_effect = np.array([EXPLOSIVE_FACTOR[e] for e in explosive_type])

    p80 = (
        200.0
        + 12.0 * burden
        + 9.0 * spacing
        + 1.5 * bench_height
        - 0.15 * hole_diameter
        + 0.8 * rock_hardness
        + 15.0 * rock_density
        - 80.0 * powder_factor
        + explosive_effect
        - 30.0 * drilling_accuracy
        + 0.25 * burden * rock_hardness
        - 0.5 * powder_factor * hole_diameter
        - 3.0 * powder_factor * rock_density
        + 0.02 * spacing * rock_hardness
        + rng.normal(0, 12, n_samples)
    )

    p80 = np.clip(p80, 40.0, 600.0)

    p50 = p80 * rng.uniform(0.55, 0.72, n_samples)
    fines_ratio = np.clip(0.35 - 0.0004 * p80 + rng.normal(0, 0.03, n_samples), 0.02, 0.50)

    df = pd.DataFrame({
        "blast_id": [f"BL-{i+1:05d}" for i in range(n_samples)],
        "burden": np.round(burden, 2),
        "spacing": np.round(spacing, 2),
        "bench_height": np.round(bench_height, 2),
        "hole_diameter": np.round(hole_diameter, 1),
        "explosive_type": explosive_type,
        "powder_factor": np.round(powder_factor, 3),
        "rock_hardness": np.round(rock_hardness, 1),
        "rock_density": np.round(rock_density, 3),
        "drilling_accuracy": np.round(drilling_accuracy, 3),
        "p80": np.round(p80, 1),
        "p50": np.round(p50, 1),
        "fines_ratio": np.round(fines_ratio, 4),
    })

    return df


def get_feature_columns():
    return [
        "burden", "spacing", "bench_height", "hole_diameter",
        "explosive_type_encoded", "powder_factor", "rock_hardness",
        "rock_density", "drilling_accuracy",
    ]


if __name__ == "__main__":
    df = generate_blast_dataset()
    df.to_csv("blast_data.csv", index=False)
    print(f"Generated {len(df)} blast records")
    print(df.describe())
