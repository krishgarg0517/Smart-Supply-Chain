import pandas as pd
from xgboost import XGBRegressor

# Load the saved model
model = XGBRegressor()

model.load_model("ml/demand_forecasting_model.json")

print("Demand forecasting model loaded successfully!")

# Sample input for prediction
sample_data = pd.DataFrame({
    "previous_day_sales": [20],
    "sales_7_days_ago": [18],
    "average_7_days": [19],
    "day_of_week": [2],
    "month": [6]
})

# Make prediction
prediction = model.predict(sample_data)

print("Predicted Demand:", round(prediction[0], 2))

inventory = pd.read_csv("data/inventory.csv")
current_stock = inventory.loc[
    inventory["item"] == 1, "current_stock"
].iloc[0]

# Check if stock is enough for predicted demand
if current_stock < prediction[0]:
    purchase_needed = round(prediction[0] - current_stock)
    print("Purchase Needed:", purchase_needed, "units")
else:
    print("Stock is sufficient.")

# Calculate purchase quantity
purchase_quantity = max(0, round(prediction[0] - current_stock))

print("Recommended Purchase:", purchase_quantity, "units")