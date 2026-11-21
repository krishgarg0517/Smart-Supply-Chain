import pytest
from datetime import datetime
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.database import Base, engine, SessionLocal
from backend.app.models import User, Business, Product, Supplier, Sale, PurchaseOrder

client = TestClient(app)

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert data["platform"] == "SupplyAI"

def test_auth_and_business_workflow():
    # 1. Register User A
    user_a_email = f"user_a_{int(datetime.utcnow().timestamp())}@example.com"
    reg_resp = client.post("/api/auth/register", json={
        "email": user_a_email,
        "full_name": "Alice Retailer",
        "password": "Password123!"
    })
    assert reg_resp.status_code == 200
    data_a = reg_resp.json()
    token_a = data_a["access_token"]
    assert token_a is not None

    headers_a = {"Authorization": f"Bearer {token_a}"}

    # 2. Create Business A
    biz_a_resp = client.post("/api/businesses", json={
        "name": "Alpha Electronics",
        "industry": "Electronics",
        "city": "Delhi",
        "country": "India",
        "currency": "INR"
    }, headers=headers_a)
    assert biz_a_resp.status_code == 200
    biz_a = biz_a_resp.json()
    biz_a_id = biz_a["id"]
    headers_a["X-Business-Id"] = str(biz_a_id)

    # 3. Register User B
    user_b_email = f"user_b_{int(datetime.utcnow().timestamp())}@example.com"
    reg_b = client.post("/api/auth/register", json={
        "email": user_b_email,
        "full_name": "Bob Clothier",
        "password": "Password123!"
    })
    assert reg_b.status_code == 200
    token_b = reg_b.json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Create Business B
    biz_b_resp = client.post("/api/businesses", json={
        "name": "Beta Apparel",
        "industry": "Clothing",
        "city": "Ludhiana",
        "country": "India",
        "currency": "INR"
    }, headers=headers_b)
    assert biz_b_resp.status_code == 200
    biz_b_id = biz_b_resp.json()["id"]
    headers_b["X-Business-Id"] = str(biz_b_id)

    # Verify Data Isolation: User B cannot access Business A
    forbidden_resp = client.get("/api/products", headers={"Authorization": f"Bearer {token_b}", "X-Business-Id": str(biz_a_id)})
    assert forbidden_resp.status_code == 403

    # 4. Create Product in Business A
    prod_resp = client.post("/api/products", json={
        "name": "Samsung 4K Television",
        "sku": "SAM-TV-001",
        "category": "Electronics",
        "cost_price": 30000.0,
        "selling_price": 42000.0,
        "current_stock": 20,
        "minimum_stock": 10,
        "lead_time_days": 3,
        "safety_stock_level": 5,
        "uom": "Units"
    }, headers=headers_a)
    assert prod_resp.status_code == 200
    prod_a = prod_resp.json()
    prod_a_id = prod_a["id"]

    # 5. Record Sale (Automatic Stock Deduction)
    sale_resp = client.post("/api/sales", json={
        "customer_name": "Test Customer",
        "items": [
            {"product_id": prod_a_id, "quantity": 5}
        ]
    }, headers=headers_a)
    assert sale_resp.status_code == 200
    sale_data = sale_resp.json()
    assert sale_data["total_amount"] == 5 * 42000.0

    # Verify stock decremented from 20 to 15
    prod_check = client.get(f"/api/products/{prod_a_id}", headers=headers_a).json()
    assert prod_check["product"]["current_stock"] == 15

    # 6. Verify Insufficient Stock Protection
    fail_sale = client.post("/api/sales", json={
        "items": [
            {"product_id": prod_a_id, "quantity": 100}
        ]
    }, headers=headers_a)
    assert fail_sale.status_code == 400

    # 7. Safe Sale Cancellation (Stock Restoration)
    cancel_resp = client.post(f"/api/sales/{sale_data['id']}/cancel", headers=headers_a)
    assert cancel_resp.status_code == 200
    prod_after_cancel = client.get(f"/api/products/{prod_a_id}", headers=headers_a).json()
    assert prod_after_cancel["product"]["current_stock"] == 20

    # 8. Create Supplier & Link Product
    supp_resp = client.post("/api/suppliers", json={
        "name": "Apex Electronics Distributors",
        "contact_person": "Sunil Kumar",
        "email": "sunil@apexelectronics.example.com",
        "city": "Delhi",
        "payment_terms": "Net 30",
        "delivery_days": 2,
        "rating": 4.8
    }, headers=headers_a)
    assert supp_resp.status_code == 200
    supp_id = supp_resp.json()["id"]

    map_resp = client.post(f"/api/suppliers/{supp_id}/map-product", json={
        "product_id": prod_a_id,
        "price_per_unit": 29000.0,
        "lead_time_days": 2,
        "is_preferred": True
    }, headers=headers_a)
    assert map_resp.status_code == 200

    # 9. Test Purchase Order & Goods Receiving Workflow
    po_resp = client.post("/api/purchase-orders", json={
        "supplier_id": supp_id,
        "items": [
            {"product_id": prod_a_id, "quantity_ordered": 10, "unit_price": 29000.0}
        ]
    }, headers=headers_a)
    assert po_resp.status_code == 200
    po_data = po_resp.json()
    po_id = po_data["id"]
    assert po_data["status"] == "Draft"

    # Approve & Order
    client.put(f"/api/purchase-orders/{po_id}/status", json={"status": "Approved"}, headers=headers_a)
    client.put(f"/api/purchase-orders/{po_id}/status", json={"status": "Ordered"}, headers=headers_a)

    # Partial Goods Receipt (Receive 6 units)
    item_id = po_data["items"][0]["id"]
    # Get latest PO item id
    po_fetch = client.get("/api/purchase-orders", headers=headers_a).json()
    actual_po = [p for p in po_fetch if p["id"] == po_id][0]
    po_line_id = actual_po["items"][0]["id"]

    recv_resp = client.post(f"/api/purchase-orders/{po_id}/receive", json={
        "received_items": [
            {"item_id": po_line_id, "quantity_received": 6}
        ]
    }, headers=headers_a)
    assert recv_resp.status_code == 200
    recv_data = recv_resp.json()
    assert recv_data["po_status"] == "Partially Received"

    # Check inventory increased from 20 to 26
    prod_after_recv = client.get(f"/api/products/{prod_a_id}", headers=headers_a).json()
    assert prod_after_recv["product"]["current_stock"] == 26

    # 10. Test What-If Simulator (no mutation of DB)
    sim_resp = client.post("/api/simulator/run", json={
        "product_id": prod_a_id,
        "demand_change_percent": 25.0,
        "lead_time_delay_days": 3,
        "supplier_price_change_percent": 10.0,
        "safety_stock_change_percent": 20.0
    }, headers=headers_a)
    assert sim_resp.status_code == 200
    sim_data = sim_resp.json()
    assert sim_data["is_simulation"] is True
    assert sim_data["current_stock"] == 26 # Live stock unchanged

    # 11. Test Supplier Discovery via Google Places
    disc_resp = client.get("/api/supplier-discovery/search?query=Bearings&location=Delhi", headers=headers_a)
    assert disc_resp.status_code == 200
    disc_data = disc_resp.json()
    assert len(disc_data["results"]) > 0

    # Add discovered supplier to My Suppliers
    first_disc = disc_data["results"][0]
    add_supp = client.post("/api/supplier-discovery/add-to-suppliers", json=first_disc, headers=headers_a)
    assert add_supp.status_code == 200
    # Duplicate prevention test
    add_again = client.post("/api/supplier-discovery/add-to-suppliers", json=first_disc, headers=headers_a)
    assert add_again.json()["status"] == "already_exists"

    # 12. Test Dashboard Analytics
    dash_resp = client.get("/api/analytics/dashboard", headers=headers_a)
    assert dash_resp.status_code == 200
    dash_data = dash_resp.json()
    assert dash_data["kpis"]["total_products"] >= 1
    assert "sales_trend" in dash_data
    assert "inventory_health" in dash_data
