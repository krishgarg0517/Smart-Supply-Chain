import pandas as pd
from xgboost import XGBRegressor

model = XGBRegressor()
model.load_model("ml/demand_forecasting_model.json")

# Sample data for demand prediction
sample_data = pd.DataFrame({
    "previous_day_sales": [20],
    "sales_7_days_ago": [18],
    "average_7_days": [19],
    "day_of_week": [2],
    "month": [6]
})

# Predict demand
prediction = model.predict(sample_data)

print("Predicted Demand:", round(prediction[0], 2))
# Load data
inventory = pd.read_csv("data/inventory.csv")
suppliers = pd.read_csv("data/suppliers.csv")

# Check each inventory item
for _, row in inventory.iterrows():

    if row["current_stock"] < prediction[0]:

        # Calculate purchase quantity
        purchase_quantity = max(0, round(prediction[0] - row["current_stock"]))

        # Find supplier for this item
        supplier = suppliers[suppliers["item"] == row["item"]].iloc[0]

        # Calculate total purchase cost
        total_cost = purchase_quantity * supplier["price_per_unit"]

        print(
        f"Item {row['item']} | "
        f"Purchase: {purchase_quantity} units | "
        f"Supplier: {supplier['supplier']} | "
        f"Cost: ₹{total_cost} | "
        f"Delivery: {supplier['delivery_days']} days | "
        f"Rating: {supplier['rating']}"
  )

