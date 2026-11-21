import os
import math
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional, Tuple
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from sqlalchemy import func
from xgboost import XGBRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error

from backend.app.models import Product, Sale, SaleItem, ForecastRecord

MODEL_PATH = "ml/demand_forecasting_model.json"

class ForecastingService:
    @staticmethod
    def get_product_daily_sales(db: Session, business_id: int, product_id: int) -> pd.DataFrame:
        """
        Extracts daily sales series for a given product within a business.
        Fills missing days with 0 sales for a continuous time-series.
        """
        query = (
            db.query(
                func.date(Sale.sale_date).label("sale_date"),
                func.sum(SaleItem.quantity).label("total_quantity")
            )
            .join(SaleItem, Sale.id == SaleItem.sale_id)
            .filter(
                Sale.business_id == business_id,
                SaleItem.product_id == product_id,
                Sale.status == "Completed"
            )
            .group_by(func.date(Sale.sale_date))
            .order_by("sale_date")
            .all()
        )

        if not query:
            return pd.DataFrame(columns=["date", "sales"])

        df = pd.DataFrame([{"date": pd.to_datetime(r.sale_date), "sales": float(r.total_quantity)} for r in query])
        df = df.sort_values("date").reset_index(drop=True)

        # Create continuous date range to today
        min_date = df["date"].min()
        max_date = max(df["date"].max(), pd.to_datetime(datetime.utcnow().date()))
        full_idx = pd.date_range(start=min_date, end=max_date, freq="D")
        
        df = df.set_index("date").reindex(full_idx, fill_value=0.0).reset_index()
        df.rename(columns={"index": "date"}, inplace=True)
        return df

    @staticmethod
    def build_features(df: pd.DataFrame) -> pd.DataFrame:
        """
        Engineers time-series features for XGBoost:
        - previous_day_sales (lag 1)
        - sales_7_days_ago (lag 7)
        - average_7_days (rolling 7d mean)
        - average_14_days (rolling 14d mean)
        - day_of_week
        - month
        """
        df = df.copy()
        df["previous_day_sales"] = df["sales"].shift(1)
        df["sales_7_days_ago"] = df["sales"].shift(7)
        df["average_7_days"] = df["sales"].rolling(7, min_periods=1).mean()
        df["average_14_days"] = df["sales"].rolling(14, min_periods=1).mean()
        df["day_of_week"] = df["date"].dt.dayofweek
        df["month"] = df["date"].dt.month
        return df

    @classmethod
    def generate_forecast(
        cls,
        db: Session,
        business_id: int,
        product_id: int,
        horizon_days: int = 7
    ) -> Dict[str, Any]:
        """
        Generates product-specific demand forecast for 7, 14, or 30 days.
        Uses XGBoost when sufficient data (>= 14 days) is present.
        Uses clear provisional baseline with cold-start heuristics otherwise.
        """
        product = db.query(Product).filter(
            Product.id == product_id,
            Product.business_id == business_id
        ).first()

        if not product:
            raise ValueError(f"Product {product_id} not found")

        df = cls.get_product_daily_sales(db, business_id, product_id)
        n_days = len(df)

        feature_cols = [
            "previous_day_sales",
            "sales_7_days_ago",
            "average_7_days",
            "day_of_week",
            "month"
        ]

        today = datetime.utcnow().date()
        daily_forecasts = []
        actual_vs_predicted = []
        mae = None
        rmse = None
        model_type = "provisional_baseline"

        if n_days >= 14:
            # Sufficient sales history for product-level ML
            df_feat = cls.build_features(df)
            clean_df = df_feat.dropna().reset_index(drop=True)

            if len(clean_df) >= 7:
                # Chronological train/test split (80% train, 20% test)
                split_idx = max(int(len(clean_df) * 0.8), len(clean_df) - 7)
                train_df = clean_df.iloc[:split_idx]
                test_df = clean_df.iloc[split_idx:]

                X_train = train_df[feature_cols]
                y_train = train_df["sales"]

                regressor = XGBRegressor(
                    n_estimators=100,
                    max_depth=4,
                    learning_rate=0.08,
                    random_state=42
                )
                regressor.fit(X_train, y_train)

                if len(test_df) > 0:
                    X_test = test_df[feature_cols]
                    y_test = test_df["sales"]
                    y_pred = regressor.predict(X_test)
                    y_pred_clipped = np.clip(y_pred, 0, None)
                    mae = round(float(mean_absolute_error(y_test, y_pred_clipped)), 2)
                    rmse = round(float(np.sqrt(mean_squared_error(y_test, y_pred_clipped))), 2)

                    # Populate actual vs predicted historical points
                    for idx, row in test_df.iterrows():
                        actual_val = float(row["sales"])
                        pred_val = round(max(0.0, float(y_pred[test_df.index.get_loc(idx)])), 2)
                        actual_vs_predicted.append({
                            "date": row["date"].strftime("%Y-%m-%d"),
                            "actual": actual_val,
                            "predicted": pred_val
                        })

                # Now forecast future horizon iteratively
                model_type = "xgboost_trained"
                recent_sales = list(df["sales"].values)
                last_date = df["date"].iloc[-1].date()

                for step in range(1, horizon_days + 1):
                    target_date = last_date + timedelta(days=step)
                    prev_1 = recent_sales[-1] if len(recent_sales) >= 1 else 0.0
                    prev_7 = recent_sales[-7] if len(recent_sales) >= 7 else (recent_sales[0] if recent_sales else 0.0)
                    avg_7 = float(np.mean(recent_sales[-7:])) if len(recent_sales) >= 1 else 0.0

                    row_input = pd.DataFrame([{
                        "previous_day_sales": prev_1,
                        "sales_7_days_ago": prev_7,
                        "average_7_days": avg_7,
                        "day_of_week": target_date.weekday(),
                        "month": target_date.month
                    }])[feature_cols]

                    pred = float(regressor.predict(row_input)[0])
                    pred_value = round(max(0.0, pred), 2)
                    recent_sales.append(pred_value)

                    daily_forecasts.append({
                        "date": target_date.strftime("%Y-%m-%d"),
                        "day_name": target_date.strftime("%A"),
                        "predicted_demand": pred_value
                    })

        if not daily_forecasts:
            # Cold-start provisional baseline
            model_type = "provisional_baseline"
            if n_days > 0 and df["sales"].sum() > 0:
                base_daily = float(df["sales"].mean())
            else:
                # Transparent default based on target minimum stock and lead time
                base_daily = max(1.0, round(product.minimum_stock / max(product.lead_time_days, 1), 1))

            for step in range(1, horizon_days + 1):
                target_date = today + timedelta(days=step)
                # Weekend seasonality factor (retail bump on Fri/Sat/Sun)
                dow = target_date.weekday()
                multiplier = 1.2 if dow in [4, 5, 6] else 0.9
                pred_value = round(base_daily * multiplier, 2)

                daily_forecasts.append({
                    "date": target_date.strftime("%Y-%m-%d"),
                    "day_name": target_date.strftime("%A"),
                    "predicted_demand": pred_value
                })

            # Historical baseline for comparison
            if n_days > 0:
                recent_slice = df.tail(min(n_days, 14))
                for _, row in recent_slice.iterrows():
                    actual_val = float(row["sales"])
                    actual_vs_predicted.append({
                        "date": row["date"].strftime("%Y-%m-%d"),
                        "actual": actual_val,
                        "predicted": round(base_daily, 2)
                    })

        total_predicted = round(sum(d["predicted_demand"] for d in daily_forecasts), 2)
        avg_predicted = round(total_predicted / horizon_days, 2)

        # Store in database
        rec = ForecastRecord(
            business_id=business_id,
            product_id=product_id,
            forecast_date=datetime.utcnow(),
            horizon_days=horizon_days,
            predicted_demand_daily=avg_predicted,
            mae=mae,
            rmse=rmse,
            model_type=model_type,
            created_at=datetime.utcnow()
        )
        db.add(rec)
        db.commit()

        return {
            "product_id": product.id,
            "product_name": product.name,
            "sku": product.sku,
            "horizon_days": horizon_days,
            "total_predicted_demand": total_predicted,
            "average_daily_demand": avg_predicted,
            "daily_forecasts": daily_forecasts,
            "actual_vs_predicted": actual_vs_predicted,
            "mae": mae,
            "rmse": rmse,
            "model_type": model_type,
            "is_provisional": (model_type == "provisional_baseline"),
            "model_description": (
                "XGBoost regressor trained on product sales time-series (lag 1, lag 7, rolling 7d mean, day of week, month)"
                if model_type == "xgboost_trained"
                else "Provisional baseline forecast (insufficient product sales history < 14 days for custom ML)"
            )
        }
