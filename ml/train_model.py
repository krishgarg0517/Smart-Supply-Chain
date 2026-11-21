

import pandas as pd
from xgboost import XGBRegressor

# Load data
data = pd.read_csv("data/train.csv")

# Convert date
data["date"] = pd.to_datetime(data["date"])

# Use one store and one product
data = data[(data["store"] == 1) & (data["item"] == 1)].copy()

# Sort by date
data = data.sort_values("date")

# Create features
data["previous_day_sales"] = data["sales"].shift(1)
data["sales_7_days_ago"] = data["sales"].shift(7)
data["average_7_days"] = data["sales"].rolling(7).mean()
data["day_of_week"] = data["date"].dt.dayofweek
data["month"] = data["date"].dt.month

# Remove empty rows
data = data.dropna()

# Features used by the model
features = [
    "previous_day_sales",
    "sales_7_days_ago",
    "average_7_days",
    "day_of_week",
    "month"
]

X = data[features]
y = data["sales"]
# Split data by time
split = int(len(data) * 0.8)

X_train = X.iloc[:split]
X_test = X.iloc[split:]

y_train = y.iloc[:split]
y_test = y.iloc[split:]

print("\nTraining data:", len(X_train))
print("Testing data:", len(X_test))

print("Features:")
print(X.head())

print("\nTarget:")
print(y.head())

# Create XGBoost model
model = XGBRegressor(
    n_estimators=200,
    max_depth=5,
    learning_rate=0.05,
    random_state=42
)

# Train the model
model.fit(X_train, y_train)

print("\nModel training completed!")

# Make predictions on test data
predictions = model.predict(X_test)

print("\nFirst 10 Predictions:")
print(predictions[:10])

from sklearn.metrics import mean_absolute_error, mean_squared_error
import numpy as np

# Calculate errors
mae = mean_absolute_error(y_test, predictions)
rmse = np.sqrt(mean_squared_error(y_test, predictions))

print("\nModel Performance:")
print("MAE:", mae)
print("RMSE:", rmse)


import matplotlib.pyplot as plt

plt.figure(figsize=(10, 5))

plt.plot(y_test.values[:100], label="Actual Sales")
plt.plot(predictions[:100], label="Predicted Sales")

plt.title("Actual vs Predicted Sales")
plt.xlabel("Days")
plt.ylabel("Sales")
plt.legend()
plt.tight_layout()
plt.show()

# Show feature importance
importance = model.feature_importances_

for feature, value in zip(features, importance):
    print(feature, ":", value)

model.save_model("ml/demand_forecasting_model.json")

print("\nModel saved successfully!")


