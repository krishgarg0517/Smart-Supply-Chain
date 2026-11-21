import pandas as pd

data = pd.read_csv("data/train.csv")

data["date"] = pd.to_datetime(data["date"])

# Select one store and one product
data = data[(data["store"] == 1) & (data["item"] == 1)].copy()

# Sort by date
data = data.sort_values("date")

# Create forecasting features
data["previous_day_sales"] = data["sales"].shift(1)
data["sales_7_days_ago"] = data["sales"].shift(7)
data["average_7_days"] = data["sales"].rolling(7).mean()

data["day_of_week"] = data["date"].dt.dayofweek
data["month"] = data["date"].dt.month

# Remove empty rows
data = data.dropna()

print(data.head(10))