import random
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from backend.app.models import (
    Product, Supplier, ProductSupplier, Sale, SaleItem,
    PurchaseOrder, PurchaseOrderItem, SupplierQuotation,
    InventoryTransaction, Notification, ForecastRecord
)
from backend.app.services.inventory_service import InventoryService

DEMO_PRODUCTS = [
    {
        "name": "Samsung 55-inch 4K Crystal UHD TV",
        "sku": "SAM-TV-55-4K",
        "barcode": "8806091234567",
        "category": "Electronics",
        "brand": "Samsung",
        "description": "Smart LED Television with PurColor and Crystal Processor 4K",
        "cost_price": 38000.0,
        "selling_price": 49990.0,
        "current_stock": 14,
        "minimum_stock": 15,
        "lead_time_days": 4,
        "safety_stock_level": 8,
        "uom": "Units",
        "daily_base_sales": 3.5
    },
    {
        "name": "Dell Inspiron 15 Core i5 Laptop",
        "sku": "DELL-INSP-15-I5",
        "barcode": "8841163456789",
        "category": "Electronics",
        "brand": "Dell",
        "description": "15.6-inch FHD Display, 16GB RAM, 512GB SSD, Windows 11 Home",
        "cost_price": 44000.0,
        "selling_price": 54990.0,
        "current_stock": 6,
        "minimum_stock": 12,
        "lead_time_days": 5,
        "safety_stock_level": 6,
        "uom": "Units",
        "daily_base_sales": 2.2
    },
    {
        "name": "HP LaserJet Pro Multifunction Printer",
        "sku": "HP-LJET-MFP-M428",
        "barcode": "0192018273645",
        "category": "Electronics",
        "brand": "HP",
        "description": "High-yield wireless monochrome duplex laser printer and scanner",
        "cost_price": 18500.0,
        "selling_price": 24500.0,
        "current_stock": 25,
        "minimum_stock": 10,
        "lead_time_days": 3,
        "safety_stock_level": 5,
        "uom": "Units",
        "daily_base_sales": 1.5
    },
    {
        "name": "Men's Classic Cotton Oxford Shirt (Blue)",
        "sku": "CLO-SHIRT-OXF-BLU",
        "barcode": "8901234567890",
        "category": "Clothing",
        "brand": "SupplyAI Apparel",
        "description": "100% combed breathable cotton slim-fit button-down casual shirt",
        "cost_price": 650.0,
        "selling_price": 1499.0,
        "current_stock": 85,
        "minimum_stock": 40,
        "lead_time_days": 6,
        "safety_stock_level": 25,
        "uom": "Pcs",
        "daily_base_sales": 8.0
    },
    {
        "name": "Coca-Cola Original Taste 500ml (Pack of 24)",
        "sku": "GROC-COKE-500ML-PK24",
        "barcode": "049000000456",
        "category": "Grocery",
        "brand": "Coca-Cola",
        "description": "Sparkling carbonated soft drink 500ml PET bottles case pack",
        "cost_price": 680.0,
        "selling_price": 864.0,
        "current_stock": 40,
        "minimum_stock": 50,
        "lead_time_days": 2,
        "safety_stock_level": 20,
        "uom": "Box",
        "daily_base_sales": 12.0
    },
    {
        "name": "SKF Deep Groove Industrial Bearings 6205-2RS",
        "sku": "IND-BRG-SKF-6205",
        "barcode": "7316570001234",
        "category": "Industrial Bearings",
        "brand": "SKF",
        "description": "Precision heavy-duty sealed radial ball bearings for industrial motors",
        "cost_price": 220.0,
        "selling_price": 380.0,
        "current_stock": 18,
        "minimum_stock": 60,
        "lead_time_days": 4,
        "safety_stock_level": 30,
        "uom": "Units",
        "daily_base_sales": 15.0
    }
]

DEMO_SUPPLIERS = [
    {
        "name": "Nehru Place Micro-Components Wholesale Syndicate",
        "contact_person": "Rajesh Malhotra",
        "email": "rajesh@delhimicrochips.example.com",
        "phone": "+91 11 4160 8299",
        "address": "Sheetla House, Nehru Place",
        "city": "New Delhi",
        "country": "India",
        "website": "https://delhimicrochips.example.com",
        "payment_terms": "Net 30",
        "delivery_days": 3,
        "rating": 4.8,
        "reviews_count": 210,
        "notes": "Direct distributor for Samsung and Dell hardware."
    },
    {
        "name": "Punjab Bearing & Power Transmission Hub",
        "contact_person": "Harpreet Singh",
        "email": "sales@punjabbearings.example.com",
        "phone": "+91 161 253 4410",
        "address": "GT Road, Miller Ganj",
        "city": "Ludhiana",
        "country": "India",
        "website": "https://punjabbearings.example.com",
        "payment_terms": "Net 45",
        "delivery_days": 2,
        "rating": 4.7,
        "reviews_count": 94,
        "notes": "Authorized industrial bearing distributor with quick regional dispatch."
    },
    {
        "name": "Navi Mumbai APMC Wholesale Agro Distributors",
        "contact_person": "Sunil Patil",
        "email": "spatil@apmcwholesalers.example.com",
        "phone": "+91 22 2788 5600",
        "address": "Sector 19, Vashi APMC Market",
        "city": "Navi Mumbai",
        "country": "India",
        "website": "https://apmcwholesalers.example.com",
        "payment_terms": "Net 15",
        "delivery_days": 2,
        "rating": 4.6,
        "reviews_count": 315,
        "notes": "Large FMCG, grocery and beverage supply depot."
    },
    {
        "name": "Oswal Knitwear & Textile Wholesalers",
        "contact_person": "Vikram Oswal",
        "email": "orders@oswalknit.example.com",
        "phone": "+91 161 503 9100",
        "address": "Focal Point Phase V",
        "city": "Ludhiana",
        "country": "India",
        "website": "https://oswalknit.example.com",
        "payment_terms": "Net 30",
        "delivery_days": 5,
        "rating": 4.9,
        "reviews_count": 180,
        "notes": "Premium cotton yarn and apparel manufacturing house."
    }
]

class DemoService:
    @classmethod
    def seed_business_demo_data(cls, db: Session, business_id: int) -> dict:
        """
        Populates realistic products, 45-day sales time-series, suppliers,
        product-supplier relations, quotes, purchase orders, and notifications.
        """
        # 1. Add Suppliers
        created_suppliers = []
        for s_data in DEMO_SUPPLIERS:
            supp = Supplier(
                business_id=business_id,
                name=s_data["name"],
                contact_person=s_data["contact_person"],
                email=s_data["email"],
                phone=s_data["phone"],
                address=s_data["address"],
                city=s_data["city"],
                country=s_data["country"],
                website=s_data["website"],
                payment_terms=s_data["payment_terms"],
                delivery_days=s_data["delivery_days"],
                rating=s_data["rating"],
                reviews_count=s_data["reviews_count"],
                notes=s_data["notes"],
                is_active=True,
                created_at=datetime.utcnow() - timedelta(days=60)
            )
            db.add(supp)
            created_suppliers.append(supp)
        db.flush()

        # 2. Add Products
        created_products = []
        base_sales_map = {}
        for p_data in DEMO_PRODUCTS:
            prod = Product(
                business_id=business_id,
                name=p_data["name"],
                sku=p_data["sku"],
                barcode=p_data["barcode"],
                category=p_data["category"],
                brand=p_data["brand"],
                description=p_data["description"],
                cost_price=p_data["cost_price"],
                selling_price=p_data["selling_price"],
                current_stock=p_data["current_stock"],
                minimum_stock=p_data["minimum_stock"],
                lead_time_days=p_data["lead_time_days"],
                safety_stock_level=p_data["safety_stock_level"],
                uom=p_data["uom"],
                created_at=datetime.utcnow() - timedelta(days=60)
            )
            db.add(prod)
            created_products.append(prod)
            base_sales_map[p_data["sku"]] = p_data["daily_base_sales"]
        db.flush()

        # Map suppliers to products
        for prod in created_products:
            # Assign primary and alternate suppliers
            primary_supp = created_suppliers[0]
            if prod.category == "Industrial Bearings":
                primary_supp = created_suppliers[1]
            elif prod.category == "Grocery":
                primary_supp = created_suppliers[2]
            elif prod.category == "Clothing":
                primary_supp = created_suppliers[3]

            ps1 = ProductSupplier(
                business_id=business_id,
                product_id=prod.id,
                supplier_id=primary_supp.id,
                price_per_unit=prod.cost_price,
                lead_time_days=prod.lead_time_days,
                is_preferred=True
            )
            db.add(ps1)

            # Alternate quote
            alt_supp = created_suppliers[(created_suppliers.index(primary_supp) + 1) % len(created_suppliers)]
            alt_price = round(prod.cost_price * 1.05, 2)
            ps2 = ProductSupplier(
                business_id=business_id,
                product_id=prod.id,
                supplier_id=alt_supp.id,
                price_per_unit=alt_price,
                lead_time_days=prod.lead_time_days + 1,
                is_preferred=False
            )
            db.add(ps2)

            # Add sample quotation
            quote = SupplierQuotation(
                business_id=business_id,
                supplier_id=alt_supp.id,
                product_id=prod.id,
                unit_price=alt_price,
                delivery_days=prod.lead_time_days + 1,
                availability_status="In Stock",
                valid_until=datetime.utcnow() + timedelta(days=30),
                payment_terms="Net 30",
                notes=f"Seasonal bulk quotation for {prod.name}"
            )
            db.add(quote)

            # Initial stock addition transaction
            init_txn = InventoryTransaction(
                business_id=business_id,
                product_id=prod.id,
                transaction_type="Stock Addition",
                quantity=prod.current_stock + 100,
                stock_before=0,
                stock_after=prod.current_stock + 100,
                reference_id="INIT_STOCK",
                notes="Initial inventory setup for demo",
                created_at=datetime.utcnow() - timedelta(days=45)
            )
            db.add(init_txn)
        db.flush()

        # 3. Generate 45 days of realistic daily sales history (crucial for XGBoost time-series!)
        random.seed(42)
        start_date = datetime.utcnow() - timedelta(days=45)
        invoice_counter = 1001

        for day_offset in range(45):
            current_date = start_date + timedelta(days=day_offset)
            dow = current_date.weekday()
            is_weekend = dow in [5, 6]

            # Create 1-2 sales transactions per day
            num_sales_today = random.randint(1, 3)
            for _ in range(num_sales_today):
                sale_time = current_date.replace(
                    hour=random.randint(9, 20),
                    minute=random.randint(0, 59)
                )
                sale = Sale(
                    business_id=business_id,
                    invoice_number=f"INV-{invoice_counter}",
                    sale_date=sale_time,
                    customer_name=f"Customer #{invoice_counter}",
                    total_amount=0.0,
                    status="Completed",
                    notes="In-store retail POS sale",
                    created_at=sale_time
                )
                db.add(sale)
                db.flush()
                invoice_counter += 1

                sale_total = 0.0
                # Pick 1-3 random products in this transaction
                sample_prods = random.sample(created_products, k=random.randint(1, 3))
                for p in sample_prods:
                    base_sales = base_sales_map.get(p.sku, 2.0)
                    weekend_mult = 1.35 if is_weekend else 0.95
                    qty = max(1, int(random.gauss(base_sales * weekend_mult, 1.2)))

                    item_total = round(qty * p.selling_price, 2)
                    sale_total += item_total

                    s_item = SaleItem(
                        sale_id=sale.id,
                        product_id=p.id,
                        quantity=qty,
                        unit_price=p.selling_price,
                        total_price=item_total
                    )
                    db.add(s_item)

                sale.total_amount = round(sale_total, 2)

        # 4. Create sample Purchase Orders
        # A. One completed PO
        po1 = PurchaseOrder(
            business_id=business_id,
            po_number="PO-2026-001",
            supplier_id=created_suppliers[0].id,
            order_date=datetime.utcnow() - timedelta(days=20),
            expected_delivery_date=datetime.utcnow() - timedelta(days=16),
            status="Received",
            total_amount=190000.0,
            notes="Completed bulk restock for Electronics",
            created_at=datetime.utcnow() - timedelta(days=20),
            updated_at=datetime.utcnow() - timedelta(days=16)
        )
        db.add(po1)
        db.flush()
        db.add(PurchaseOrderItem(
            po_id=po1.id,
            product_id=created_products[0].id,
            quantity_ordered=5,
            quantity_received=5,
            unit_price=created_products[0].cost_price,
            total_price=5 * created_products[0].cost_price
        ))

        # B. One active ordered PO
        po2 = PurchaseOrder(
            business_id=business_id,
            po_number="PO-2026-002",
            supplier_id=created_suppliers[1].id,
            order_date=datetime.utcnow() - timedelta(days=2),
            expected_delivery_date=datetime.utcnow() + timedelta(days=2),
            status="Ordered",
            total_amount=8800.0,
            notes="Active pipeline replenishment order",
            created_at=datetime.utcnow() - timedelta(days=2),
            updated_at=datetime.utcnow() - timedelta(days=2)
        )
        db.add(po2)
        db.flush()
        db.add(PurchaseOrderItem(
            po_id=po2.id,
            product_id=created_products[5].id, # SKF Bearings
            quantity_ordered=40,
            quantity_received=0,
            unit_price=created_products[5].cost_price,
            total_price=40 * created_products[5].cost_price
        ))

        # 5. Create Notifications
        notifs = [
            ("Low Stock Alert", "Dell Inspiron 15 Core i5 Laptop has reached 6 units (below minimum threshold of 12).", "low_stock", "/inventory"),
            ("Stockout Risk Predicted", "Industrial Bearings 6205-2RS projected to exhaust within 2.4 days based on daily demand.", "stockout_risk", "/procurement"),
            ("Purchase Order Dispatch", "Purchase Order PO-2026-002 ordered with Punjab Bearing Hub. Delivery expected in 2 days.", "po_status", "/purchase-orders")
        ]
        for title, msg, n_type, link in notifs:
            db.add(Notification(
                business_id=business_id,
                title=title,
                message=msg,
                type=n_type,
                link=link,
                is_read=False,
                created_at=datetime.utcnow() - timedelta(hours=random.randint(1, 12))
            ))

        db.commit()
        return {
            "status": "success",
            "message": "Demo data populated successfully with 6 realistic products, 4 suppliers, 45-day sales time-series, quotations and purchase orders.",
            "products_count": len(created_products),
            "suppliers_count": len(created_suppliers),
            "sales_days": 45
        }

    @classmethod
    def reset_business_data(cls, db: Session, business_id: int) -> dict:
        """
        Safely clears only this business's data, strictly preserving all other businesses.
        """
        # Due to cascade constraints, deleting products and suppliers will cascade,
        # but let's safely remove child entities first
        db.query(SaleItem).filter(
            SaleItem.sale_id.in_(
                db.query(Sale.id).filter(Sale.business_id == business_id)
            )
        ).delete(synchronize_session=False)

        db.query(Sale).filter(Sale.business_id == business_id).delete(synchronize_session=False)

        db.query(PurchaseOrderItem).filter(
            PurchaseOrderItem.po_id.in_(
                db.query(PurchaseOrder.id).filter(PurchaseOrder.business_id == business_id)
            )
        ).delete(synchronize_session=False)

        db.query(PurchaseOrder).filter(PurchaseOrder.business_id == business_id).delete(synchronize_session=False)
        db.query(SupplierQuotation).filter(SupplierQuotation.business_id == business_id).delete(synchronize_session=False)
        db.query(ProductSupplier).filter(ProductSupplier.business_id == business_id).delete(synchronize_session=False)
        db.query(Supplier).filter(Supplier.business_id == business_id).delete(synchronize_session=False)
        db.query(InventoryTransaction).filter(InventoryTransaction.business_id == business_id).delete(synchronize_session=False)
        db.query(ForecastRecord).filter(ForecastRecord.business_id == business_id).delete(synchronize_session=False)
        db.query(Notification).filter(Notification.business_id == business_id).delete(synchronize_session=False)
        db.query(Product).filter(Product.business_id == business_id).delete(synchronize_session=False)

        db.commit()
        return {"status": "success", "message": "Business data has been completely and safely cleared."}
