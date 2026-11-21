from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, UniqueConstraint, Index
)
from sqlalchemy.orm import relationship
from backend.app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    memberships = relationship("BusinessMember", back_populates="user", cascade="all, delete-orphan")


class Business(Base):
    __tablename__ = "businesses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    industry = Column(String(100), default="Retail") # Electronics, Clothing, Grocery, Wholesale, etc.
    address = Column(String(255), default="")
    city = Column(String(100), default="")
    country = Column(String(100), default="India")
    currency = Column(String(10), default="INR") # INR, USD, EUR, etc.
    phone = Column(String(50), default="")
    email = Column(String(255), default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    members = relationship("BusinessMember", back_populates="business", cascade="all, delete-orphan")
    products = relationship("Product", back_populates="business", cascade="all, delete-orphan")
    suppliers = relationship("Supplier", back_populates="business", cascade="all, delete-orphan")
    sales = relationship("Sale", back_populates="business", cascade="all, delete-orphan")
    purchase_orders = relationship("PurchaseOrder", back_populates="business", cascade="all, delete-orphan")
    rfqs = relationship("RFQ", back_populates="business", cascade="all, delete-orphan")
    quotations = relationship("SupplierQuotation", back_populates="business", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="business", cascade="all, delete-orphan")
    inventory_transactions = relationship("InventoryTransaction", back_populates="business", cascade="all, delete-orphan")
    forecasts = relationship("ForecastRecord", back_populates="business", cascade="all, delete-orphan")


class BusinessMember(Base):
    __tablename__ = "business_members"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    role = Column(String(50), default="owner") # owner, admin, staff
    created_at = Column(DateTime, default=datetime.utcnow)

    business = relationship("Business", back_populates="members")
    user = relationship("User", back_populates="memberships")

    __table_args__ = (
        UniqueConstraint("business_id", "user_id", name="uq_business_user"),
    )


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    sku = Column(String(100), nullable=False)
    barcode = Column(String(100), default="")
    category = Column(String(100), default="General")
    brand = Column(String(100), default="")
    description = Column(Text, default="")
    cost_price = Column(Float, default=0.0)
    selling_price = Column(Float, default=0.0)
    current_stock = Column(Integer, default=0)
    minimum_stock = Column(Integer, default=10)
    lead_time_days = Column(Integer, default=3)
    safety_stock_level = Column(Integer, default=5)
    uom = Column(String(50), default="Units") # Units, Pcs, Kg, Box, Liters
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    business = relationship("Business", back_populates="products")
    transactions = relationship("InventoryTransaction", back_populates="product", cascade="all, delete-orphan")
    sale_items = relationship("SaleItem", back_populates="product")
    po_items = relationship("PurchaseOrderItem", back_populates="product")
    product_suppliers = relationship("ProductSupplier", back_populates="product", cascade="all, delete-orphan")
    quotations = relationship("SupplierQuotation", back_populates="product", cascade="all, delete-orphan")
    forecasts = relationship("ForecastRecord", back_populates="product", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("business_id", "sku", name="uq_business_sku"),
        Index("idx_product_business_cat", "business_id", "category"),
    )


class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    transaction_type = Column(String(50), nullable=False) # Sale, Purchase Received, Stock Addition, Stock Adjustment, Damaged Stock, Returned Stock
    quantity = Column(Integer, nullable=False) # + or -
    stock_before = Column(Integer, nullable=False)
    stock_after = Column(Integer, nullable=False)
    reference_id = Column(String(100), default="") # e.g. sale invoice # or PO #
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    business = relationship("Business", back_populates="inventory_transactions")
    product = relationship("Product", back_populates="transactions")


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    invoice_number = Column(String(100), nullable=False)
    sale_date = Column(DateTime, default=datetime.utcnow, index=True)
    customer_name = Column(String(255), default="Walk-in Customer")
    total_amount = Column(Float, default=0.0)
    notes = Column(Text, default="")
    status = Column(String(50), default="Completed") # Completed, Cancelled
    created_at = Column(DateTime, default=datetime.utcnow)

    business = relationship("Business", back_populates="sales")
    items = relationship("SaleItem", back_populates="sale", cascade="all, delete-orphan")


class SaleItem(Base):
    __tablename__ = "sale_items"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False, index=True)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)

    sale = relationship("Sale", back_populates="items")
    product = relationship("Product", back_populates="sale_items")


class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    contact_person = Column(String(255), default="")
    email = Column(String(255), default="")
    phone = Column(String(50), default="")
    address = Column(String(255), default="")
    city = Column(String(100), default="")
    country = Column(String(100), default="India")
    website = Column(String(255), default="")
    payment_terms = Column(String(100), default="Net 30") # Net 30, Net 15, Advance, COD
    delivery_days = Column(Integer, default=3)
    rating = Column(Float, default=4.5)
    reviews_count = Column(Integer, default=0)
    google_place_id = Column(String(255), nullable=True)
    notes = Column(Text, default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    business = relationship("Business", back_populates="suppliers")
    product_suppliers = relationship("ProductSupplier", back_populates="supplier", cascade="all, delete-orphan")
    purchase_orders = relationship("PurchaseOrder", back_populates="supplier")
    quotations = relationship("SupplierQuotation", back_populates="supplier", cascade="all, delete-orphan")
    rfq_suppliers = relationship("RFQSupplier", back_populates="supplier", cascade="all, delete-orphan")


class ProductSupplier(Base):
    __tablename__ = "product_suppliers"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False)
    price_per_unit = Column(Float, nullable=False, default=0.0)
    lead_time_days = Column(Integer, default=3)
    is_preferred = Column(Boolean, default=False)

    product = relationship("Product", back_populates="product_suppliers")
    supplier = relationship("Supplier", back_populates="product_suppliers")

    __table_args__ = (
        UniqueConstraint("product_id", "supplier_id", name="uq_product_supplier"),
    )


class RFQ(Base):
    __tablename__ = "rfqs"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    rfq_number = Column(String(100), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    quantity_required = Column(Integer, nullable=False)
    required_delivery_date = Column(DateTime, nullable=True)
    delivery_location = Column(String(255), default="")
    status = Column(String(50), default="Open") # Open, Closed, Awarded
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    business = relationship("Business", back_populates="rfqs")
    product = relationship("Product")
    invited_suppliers = relationship("RFQSupplier", back_populates="rfq", cascade="all, delete-orphan")
    quotations = relationship("SupplierQuotation", back_populates="rfq", cascade="all, delete-orphan")


class RFQSupplier(Base):
    __tablename__ = "rfq_suppliers"

    id = Column(Integer, primary_key=True, index=True)
    rfq_id = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(50), default="Invited") # Invited, Quoted, Declined
    email_sent = Column(Boolean, default=False)
    sent_at = Column(DateTime, nullable=True)

    rfq = relationship("RFQ", back_populates="invited_suppliers")
    supplier = relationship("Supplier", back_populates="rfq_suppliers")


class SupplierQuotation(Base):
    __tablename__ = "supplier_quotations"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    rfq_id = Column(Integer, ForeignKey("rfqs.id", ondelete="SET NULL"), nullable=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    unit_price = Column(Float, nullable=False)
    delivery_days = Column(Integer, default=3)
    availability_status = Column(String(50), default="In Stock") # In Stock, Pre-order, Out of Stock
    valid_until = Column(DateTime, nullable=True)
    payment_terms = Column(String(100), default="Net 30")
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    business = relationship("Business", back_populates="quotations")
    rfq = relationship("RFQ", back_populates="quotations")
    supplier = relationship("Supplier", back_populates="quotations")
    product = relationship("Product", back_populates="quotations")


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    po_number = Column(String(100), nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    order_date = Column(DateTime, default=datetime.utcnow)
    expected_delivery_date = Column(DateTime, nullable=True)
    status = Column(String(50), default="Draft") # Draft, Pending Approval, Approved, Ordered, Partially Received, Received, Cancelled
    total_amount = Column(Float, default=0.0)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    business = relationship("Business", back_populates="purchase_orders")
    supplier = relationship("Supplier", back_populates="purchase_orders")
    items = relationship("PurchaseOrderItem", back_populates="purchase_order", cascade="all, delete-orphan")


class PurchaseOrderItem(Base):
    __tablename__ = "purchase_order_items"

    id = Column(Integer, primary_key=True, index=True)
    po_id = Column(Integer, ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity_ordered = Column(Integer, nullable=False)
    quantity_received = Column(Integer, default=0)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)

    purchase_order = relationship("PurchaseOrder", back_populates="items")
    product = relationship("Product", back_populates="po_items")


class ForecastRecord(Base):
    __tablename__ = "forecast_records"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    forecast_date = Column(DateTime, default=datetime.utcnow)
    horizon_days = Column(Integer, default=7) # 7, 14, 30
    predicted_demand_daily = Column(Float, nullable=False)
    mae = Column(Float, nullable=True)
    rmse = Column(Float, nullable=True)
    model_type = Column(String(50), default="xgboost") # xgboost, baseline
    created_at = Column(DateTime, default=datetime.utcnow)

    business = relationship("Business", back_populates="forecasts")
    product = relationship("Product", back_populates="forecasts")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(50), default="system") # low_stock, critical_stock, stockout_risk, procurement, po_status, delivery, system
    link = Column(String(255), default="")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    business = relationship("Business", back_populates="notifications")
