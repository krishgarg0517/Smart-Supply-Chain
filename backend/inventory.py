import pandas as pd

# Load inventory data
inventory = pd.read_csv("data/inventory.csv")

# Check stock and calculate purchase quantity
for _, row in inventory.iterrows():

    if row["current_stock"] < row["reorder_level"]:
        purchase_quantity = row["reorder_level"] - row["current_stock"]

        print(
            f"Item {row['item']}: Low Stock | "
            f"Purchase {purchase_quantity} units"
        )

    else:
        print(f"Item {row['item']}: Stock Available")