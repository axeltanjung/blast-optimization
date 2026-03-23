import numpy as np
import pandas as pd
import joblib
import json
from pathlib import Path
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from sklearn.preprocessing import LabelEncoder

from .dataset_generator import generate_blast_dataset, EXPLOSIVE_TYPES


MODEL_DIR = Path(__file__).parent / "models"
MODEL_DIR.mkdir(exist_ok=True)


def prepare_features(df: pd.DataFrame, label_encoder=None, fit=False):
    df = df.copy()
    if label_encoder is None:
        label_encoder = LabelEncoder()

    if fit:
        df["explosive_type_encoded"] = label_encoder.fit_transform(df["explosive_type"])
    else:
        df["explosive_type_encoded"] = label_encoder.transform(df["explosive_type"])

    feature_cols = [
        "burden", "spacing", "bench_height", "hole_diameter",
        "explosive_type_encoded", "powder_factor", "rock_hardness",
        "rock_density", "drilling_accuracy",
    ]
    return df[feature_cols], label_encoder


def train_model(n_samples: int = 8000, model_type: str = "gradient_boosting"):
    df = generate_blast_dataset(n_samples=n_samples)

    X, label_encoder = prepare_features(df, fit=True)
    y_p80 = df["p80"]
    y_p50 = df["p50"]

    X_train, X_test, y_train_p80, y_test_p80 = train_test_split(X, y_p80, test_size=0.2, random_state=42)
    _, _, y_train_p50, y_test_p50 = train_test_split(X, y_p50, test_size=0.2, random_state=42)

    if model_type == "gradient_boosting":
        model_p80 = GradientBoostingRegressor(
            n_estimators=300,
            max_depth=6,
            learning_rate=0.08,
            subsample=0.8,
            min_samples_leaf=10,
            random_state=42,
        )
        model_p50 = GradientBoostingRegressor(
            n_estimators=200,
            max_depth=5,
            learning_rate=0.1,
            subsample=0.8,
            random_state=42,
        )
    else:
        model_p80 = RandomForestRegressor(n_estimators=200, max_depth=12, random_state=42)
        model_p50 = RandomForestRegressor(n_estimators=150, max_depth=10, random_state=42)

    model_p80.fit(X_train, y_train_p80)
    model_p50.fit(X_train, y_train_p50)

    pred_p80 = model_p80.predict(X_test)
    pred_p50 = model_p50.predict(X_test)

    cv_scores = cross_val_score(model_p80, X, y_p80, cv=5, scoring="neg_mean_absolute_error")

    metrics = {
        "p80": {
            "rmse": round(float(np.sqrt(mean_squared_error(y_test_p80, pred_p80))), 2),
            "mae": round(float(mean_absolute_error(y_test_p80, pred_p80)), 2),
            "r2": round(float(r2_score(y_test_p80, pred_p80)), 4),
            "cv_mae_mean": round(float(-cv_scores.mean()), 2),
            "cv_mae_std": round(float(cv_scores.std()), 2),
        },
        "p50": {
            "rmse": round(float(np.sqrt(mean_squared_error(y_test_p50, pred_p50))), 2),
            "mae": round(float(mean_absolute_error(y_test_p50, pred_p50)), 2),
            "r2": round(float(r2_score(y_test_p50, pred_p50)), 4),
        },
    }

    feature_importance = dict(zip(X.columns.tolist(), model_p80.feature_importances_.tolist()))
    feature_importance = {k: round(v, 4) for k, v in sorted(feature_importance.items(), key=lambda x: -x[1])}

    joblib.dump(model_p80, MODEL_DIR / "model_p80.pkl")
    joblib.dump(model_p50, MODEL_DIR / "model_p50.pkl")
    joblib.dump(label_encoder, MODEL_DIR / "label_encoder.pkl")

    with open(MODEL_DIR / "metrics.json", "w") as f:
        json.dump(metrics, f, indent=2)

    with open(MODEL_DIR / "feature_importance.json", "w") as f:
        json.dump(feature_importance, f, indent=2)

    return {
        "metrics": metrics,
        "feature_importance": feature_importance,
        "model_type": model_type,
        "n_samples": n_samples,
    }


def load_models():
    model_p80 = joblib.load(MODEL_DIR / "model_p80.pkl")
    model_p50 = joblib.load(MODEL_DIR / "model_p50.pkl")
    label_encoder = joblib.load(MODEL_DIR / "label_encoder.pkl")
    return model_p80, model_p50, label_encoder


def predict(params: dict, model_p80=None, model_p50=None, label_encoder=None):
    if model_p80 is None:
        model_p80, model_p50, label_encoder = load_models()

    df = pd.DataFrame([params])
    X, _ = prepare_features(df, label_encoder=label_encoder, fit=False)

    p80 = float(model_p80.predict(X)[0])
    p50 = float(model_p50.predict(X)[0])
    fines_ratio = max(0.02, min(0.50, 0.35 - 0.0004 * p80 + np.random.normal(0, 0.01)))

    return {
        "p80": round(p80, 1),
        "p50": round(p50, 1),
        "fines_ratio": round(fines_ratio, 4),
    }


if __name__ == "__main__":
    result = train_model()
    print("Training complete!")
    print(json.dumps(result, indent=2))
