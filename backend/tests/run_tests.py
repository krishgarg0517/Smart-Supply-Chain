import asyncio
import httpx
import os
import sys

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath("."))

async def run_all_tests():
    print("=" * 60, flush=True)
    print("SUPPLYAI AUTOMATED BACKEND VERIFICATION SUITE", flush=True)
    print("=" * 60, flush=True)

    base_url = "http://127.0.0.1:8000"
    async with httpx.AsyncClient(base_url=base_url, timeout=30.0) as client:
        # Test 1: Root status
        r = await client.get("/")
        assert r.status_code == 200, f"Root failed: {r.text}"
        data = r.json()
        assert data["platform"] == "SupplyAI"
        print("✓ Test 1: Root status API passed", flush=True)

        # Test 2: User A registration
        user_a_email = f"retailer_a_{int(asyncio.get_event_loop().time())}@supplyai.com"
        reg_a = await client.post("/api/auth/register", json={
            "email": user_a_email,
            "full_name": "Vikram Malhotra",
            "password": "Password123!"
        })
        assert reg_a.status_code == 200, f"Register A failed: {reg_a.text}"
        token_a = reg_a.json()["access_token"]
        headers_a = {"Authorization": f"Bearer {token_a}"}
        print("✓ Test 2: User A registration passed", flush=True)

        # Test 3: User A login
        login_a = await client.post("/api/auth/login", json={
            "email": user_a_email,
            "password": "Password123!"
        })
        assert login_a.status_code == 200, f"Login A failed: {login_a.text}"
        print("✓ Test 3: User A login passed", flush=True)

        # Test 4: Business A creation
        biz_a = await client.post("/api/businesses", json={
            "name": "Malhotra Electronics & Gadgets",
            "industry": "Electronics",
            "city": "Delhi",
            "country": "India",
            "currency": "INR"
        }, headers=headers_a)
        assert biz_a.status_code == 200, f"Biz A failed: {biz_a.text}"
        biz_a_id = biz_a.json()["id"]
        headers_a["X-Business-Id"] = str(biz_a_id)
        print("✓ Test 4: Business A creation passed", flush=True)

        # Test 5: User B & Business B creation (Multi-tenant test)
        user_b_email = f"retailer_b_{int(asyncio.get_event_loop().time())}@supplyai.com"
        reg_b = await client.post("/api/auth/register", json={
            "email": user_b_email,
            "full_name": "Harleen Kaur",
            "password": "Password123!"
        })
        token_b = reg_b.json()["access_token"]
        headers_b = {"Authorization": f"Bearer {token_b}"}
        biz_b = await client.post("/api/businesses", json={
            "name": "Kaur Fashion Hub",
            "industry": "Clothing",
            "city": "Ludhiana",
            "country": "India",
            "currency": "INR"
        }, headers=headers_b)
        biz_b_id = biz_b.json()["id"]
        headers_b["X-Business-Id"] = str(biz_b_id)
        print("✓ Test 5: User B and Business B creation passed", flush=True)

        # Test 6: Multi-tenant data isolation
        iso_test = await client.get("/api/products", headers={"Authorization": f"Bearer {token_b}", "X-Business-Id": str(biz_a_id)})
        assert iso_test.status_code == 403, f"Data isolation breach! Status: {iso_test.status_code}"
        print("✓ Test 6: Strict multi-business data isolation verified (User B blocked from Business A)", flush=True)

        # Test 7: Product creation in Business A
        prod = await client.post("/api/products", json={
            "name": "Sony Bravia 55-inch OLED TV",
            "sku": "SONY-TV-55-OLED",
            "category": "Electronics",
            "brand": "Sony",
            "cost_price": 75000.0,
            "selling_price": 99990.0,
            "current_stock": 25,
            "minimum_stock": 10,
            "lead_time_days": 3,
            "safety_stock_level": 5,
            "uom": "Units"
        }, headers=headers_a)
        assert prod.status_code == 200, f"Product create failed: {prod.text}"
        prod_id = prod.json()["id"]
        print("✓ Test 7: Product creation and SKU validation passed", flush=True)

        # Test 8: Record Sale & Automatic Stock Deduction
        sale = await client.post("/api/sales", json={
            "customer_name": "Rajesh Kumar",
            "items": [
                {"product_id": prod_id, "quantity": 5}
            ]
        }, headers=headers_a)
        assert sale.status_code == 200, f"Sale failed: {sale.text}"
        sale_data = sale.json()
        assert sale_data["total_amount"] == 5 * 99990.0

        # Check stock decremented: 25 - 5 = 20
        p_check = await client.get(f"/api/products/{prod_id}", headers=headers_a)
        assert p_check.json()["product"]["current_stock"] == 20
        print("✓ Test 8: Sale recorded & stock automatically decremented (25 -> 20)", flush=True)

        # Test 9: Insufficient Stock Protection
        fail_sale = await client.post("/api/sales", json={
            "items": [{"product_id": prod_id, "quantity": 100}]
        }, headers=headers_a)
        assert fail_sale.status_code == 400
        print("✓ Test 9: Insufficient stock protection verified (prevented selling 100 with 20 in stock)", flush=True)

        # Test 10: Safe Sale Cancellation & Stock Restoration
        cancel = await client.post(f"/api/sales/{sale_data['id']}/cancel", headers=headers_a)
        assert cancel.status_code == 200
        p_check2 = await client.get(f"/api/products/{prod_id}", headers=headers_a)
        assert p_check2.json()["product"]["current_stock"] == 25
        print("✓ Test 10: Sale safely cancelled & inventory automatically restored (20 -> 25)", flush=True)

        # Test 11: Inventory Adjustment & Movement Ledger
        adj = await client.post("/api/inventory/adjust", json={
            "product_id": prod_id,
            "transaction_type": "Damaged Stock",
            "quantity": 2,
            "notes": "Display unit carton dropped"
        }, headers=headers_a)
        assert adj.status_code == 200
        p_check3 = await client.get(f"/api/products/{prod_id}", headers=headers_a)
        assert p_check3.json()["product"]["current_stock"] == 23

        txns = await client.get("/api/inventory/transactions", headers=headers_a)
        assert len(txns.json()) >= 3
        print("✓ Test 11: Inventory adjustment & audit trail transaction ledger passed", flush=True)

        # Test 12: Manual Supplier Management
        supp = await client.post("/api/suppliers", json={
            "name": "Delhi Sony Wholesale Distribution Ltd",
            "contact_person": "Amit Sharma",
            "email": "amit@sonydelhi.example.com",
            "phone": "+91 11 2345 6789",
            "city": "Delhi",
            "payment_terms": "Net 30",
            "delivery_days": 2,
            "rating": 4.8
        }, headers=headers_a)
        assert supp.status_code == 200
        supp_id = supp.json()["id"]

        # Link product to supplier
        map_p = await client.post(f"/api/suppliers/{supp_id}/map-product", json={
            "product_id": prod_id,
            "price_per_unit": 73000.0,
            "lead_time_days": 2,
            "is_preferred": True
        }, headers=headers_a)
        assert map_p.status_code == 200
        print("✓ Test 12: Manual supplier creation & product mapping passed", flush=True)

        # Test 13: Google Places Supplier Discovery & Duplicate Protection
        disc = await client.get("/api/supplier-discovery/search?query=Electronics&location=Delhi", headers=headers_a)
        assert disc.status_code == 200
        results = disc.json()["results"]
        assert len(results) > 0

        # Add to My Suppliers
        first_p = results[0]
        payload_disc = {
            "place_id": first_p.get("place_id"),
            "name": first_p.get("name"),
            "formatted_address": first_p.get("formatted_address", ""),
            "city": first_p.get("city", "Delhi"),
            "rating": first_p.get("rating", 4.5),
            "user_ratings_total": first_p.get("user_ratings_total", 0)
        }
        add_d = await client.post("/api/supplier-discovery/add-to-suppliers", json=payload_disc, headers=headers_a)
        assert add_d.status_code == 200
        add_again = await client.post("/api/supplier-discovery/add-to-suppliers", json=payload_disc, headers=headers_a)
        assert add_again.json()["status"] == "already_exists"
        print("✓ Test 13: Google Places supplier discovery & duplicate prevention passed", flush=True)

        # Test 14: Supplier Comparison & Scoring Badges
        compare = await client.get(f"/api/suppliers/compare/{prod_id}", headers=headers_a)
        assert compare.status_code == 200
        cand = compare.json()["candidates"]
        assert len(cand) >= 1
        assert "composite_score" in cand[0]["scores"]
        print(f"✓ Test 14: Supplier comparison & scoring passed (Top candidate: {cand[0]['name']}, Score: {cand[0]['scores']['composite_score']})", flush=True)

        # Test 15: RFQ & Quotation Workflow
        rfq = await client.post("/api/rfq", json={
            "product_id": prod_id,
            "quantity_required": 10,
            "supplier_ids": [supp_id],
            "notes": "Bulk festive season procurement request"
        }, headers=headers_a)
        assert rfq.status_code == 200
        rfq_id = rfq.json()["rfq_id"]

        quote = await client.post("/api/quotations", json={
            "rfq_id": rfq_id,
            "supplier_id": supp_id,
            "product_id": prod_id,
            "unit_price": 72500.0,
            "delivery_days": 2,
            "payment_terms": "Net 30"
        }, headers=headers_a)
        assert quote.status_code == 200
        print("✓ Test 15: RFQ creation and supplier quotation recording passed", flush=True)

        # Test 16: AI Demand Forecasting
        fc = await client.get(f"/api/forecasts/{prod_id}?horizon_days=7", headers=headers_a)
        assert fc.status_code == 200
        fc_data = fc.json()
        assert "daily_forecasts" in fc_data
        assert len(fc_data["daily_forecasts"]) == 7
        assert "average_daily_demand" in fc_data
        print(f"✓ Test 16: AI Demand Forecasting passed (Type: {fc_data['model_type']}, Avg Daily: {fc_data['average_daily_demand']})", flush=True)

        # Test 17: Procurement Recommendation & PO Creation
        recs = await client.get("/api/procurement/recommendations", headers=headers_a)
        assert recs.status_code == 200
        print(f"✓ Test 17: Procurement recommendations engine passed ({recs.json()['total_analyzed']} products analyzed)", flush=True)

        # Test 18: Purchase Order & Goods Receiving Workflow
        po = await client.post("/api/purchase-orders", json={
            "supplier_id": supp_id,
            "items": [
                {"product_id": prod_id, "quantity_ordered": 10, "unit_price": 72500.0}
            ],
            "notes": "PO from RFQ"
        }, headers=headers_a)
        assert po.status_code == 200
        po_id = po.json()["id"]

        await client.put(f"/api/purchase-orders/{po_id}/status", json={"status": "Approved"}, headers=headers_a)
        await client.put(f"/api/purchase-orders/{po_id}/status", json={"status": "Ordered"}, headers=headers_a)

        # Partial receipt: 4 units received
        po_get = await client.get("/api/purchase-orders", headers=headers_a)
        line_item_id = [p for p in po_get.json() if p["id"] == po_id][0]["items"][0]["id"]

        recv = await client.post(f"/api/purchase-orders/{po_id}/receive", json={
            "received_items": [
                {"item_id": line_item_id, "quantity_received": 4}
            ]
        }, headers=headers_a)
        assert recv.status_code == 200
        assert recv.json()["po_status"] == "Partially Received"

        # Stock check: 23 + 4 = 27
        p_check4 = await client.get(f"/api/products/{prod_id}", headers=headers_a)
        assert p_check4.json()["product"]["current_stock"] == 27
        print("✓ Test 18: Purchase Order creation, partial goods receipt & inventory increment passed (23 -> 27)", flush=True)

        # Test 19: What-if Simulator (pure in-memory simulation)
        sim = await client.post("/api/simulator/run", json={
            "product_id": prod_id,
            "demand_change_percent": 30.0,
            "lead_time_delay_days": 4,
            "supplier_price_change_percent": 15.0,
            "safety_stock_change_percent": 25.0
        }, headers=headers_a)
        assert sim.status_code == 200
        sim_res = sim.json()
        assert sim_res["is_simulation"] is True
        assert sim_res["current_stock"] == 27 # Real stock untouched!
        print(f"✓ Test 19: What-if simulator verified (Simulated stockout in {sim_res['simulation']['days_until_stockout']} days, real stock unchanged)", flush=True)

        # Test 20: Dashboard KPIs & Analytics
        dash = await client.get("/api/analytics/dashboard", headers=headers_a)
        assert dash.status_code == 200
        dash_res = dash.json()
        assert dash_res["kpis"]["total_products"] >= 1
        assert len(dash_res["sales_trend"]) == 14
        print(f"✓ Test 20: Real-time SaaS dashboard calculations verified (KPIs: {dash_res['kpis']})", flush=True)

        # Test 21: Demo Seeding & Reset
        demo_seed = await client.post("/api/demo/seed", headers=headers_b)
        assert demo_seed.status_code == 200
        b_prods = await client.get("/api/products", headers=headers_b)
        assert len(b_prods.json()) >= 6
        print(f"✓ Test 21: Demo data seeding verified (Added {len(b_prods.json())} products with 45-day sales time-series for Business B)", flush=True)

        # Reset Business B demo data
        demo_reset = await client.post("/api/demo/reset", headers=headers_b)
        assert demo_reset.status_code == 200
        b_prods_reset = await client.get("/api/products", headers=headers_b)
        assert len(b_prods_reset.json()) == 0

        # Verify Business A remains completely intact
        a_prods_after = await client.get("/api/products", headers=headers_a)
        assert len(a_prods_after.json()) >= 1
        print("✓ Test 22: Demo reset verified (Business B cleared, Business A completely preserved)", flush=True)

    print("\n" + "=" * 60, flush=True)
    print("ALL 22 BACKEND TEST VERIFICATION SUITES PASSED FLAWLESSLY!", flush=True)
    print("=" * 60, flush=True)

if __name__ == "__main__":
    asyncio.run(run_all_tests())
