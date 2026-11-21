from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field

# User & Auth
class UserRegister(BaseModel):
    email: str
    full_name: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    created_at: datetime
    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# Business
class BusinessCreate(BaseModel):
    name: str
    industry: str = "Retail"
    address: Optional[str] = ""
    city: Optional[str] = ""
    country: Optional[str] = "India"
    currency: Optional[str] = "INR"
    phone: Optional[str] = ""
    email: Optional[str] = ""

class BusinessUpdate(BaseModel):
    name: Optional[str] = None
    industry: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    currency: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None

class BusinessResponse(BaseModel):
    id: int
    name: str
    industry: str
    address: str
    city: str
    country: str
    currency: str
    phone: str
    email: str
    created_at: datetime
    role: Optional[str] = "owner"
    class Config:
        from_attributes = True

# Products
class ProductCreate(BaseModel):
    name: str
    sku: str
    barcode: Optional[str] = ""
    category: Optional[str] = "General"
    brand: Optional[str] = ""
    description: Optional[str] = ""
    cost_price: float = 0.0
    selling_price: float = 0.0
    current_stock: int = 0
    minimum_stock: int = 10
    lead_time_days: int = 3
    safety_stock_level: int = 5
    uom: str = "Units"
    preferred_supplier_id: Optional[int] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    sku: Optional[str] = None
    barcode: Optional[str] = None
    category: Optional[str] = None
    brand: Optional[str] = None
    description: Optional[str] = None
    cost_price: Optional[float] = None
    selling_price: Optional[float] = None
    current_stock: Optional[int] = None
    minimum_stock: Optional[int] = None
    lead_time_days: Optional[int] = None
    safety_stock_level: Optional[int] = None
    uom: Optional[str] = None

class ProductResponse(BaseModel):
    id: int
    business_id: int
    name: str
    sku: str
    barcode: str
    category: str
    brand: str
    description: str
    cost_price: float
    selling_price: float
    current_stock: int
    minimum_stock: int
    lead_time_days: int
    safety_stock_level: int
    uom: str
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

# Inventory Transactions
class InventoryAdjustment(BaseModel):
    product_id: int
    transaction_type: str # Stock Addition, Stock Adjustment, Damaged Stock, Returned Stock
    quantity: int # Change quantity or target adjustment
    notes: Optional[str] = ""

class InventoryTransactionResponse(BaseModel):
    id: int
    product_id: int
    product_name: Optional[str] = ""
    sku: Optional[str] = ""
    transaction_type: str
    quantity: int
    stock_before: int
    stock_after: int
    reference_id: str
    notes: str
    created_at: datetime
    class Config:
        from_attributes = True

# Sales
class SaleItemCreate(BaseModel):
    product_id: int
    quantity: int
    unit_price: Optional[float] = None # If none, defaults to product selling price

class SaleCreate(BaseModel):
    sale_date: Optional[datetime] = None
    customer_name: Optional[str] = "Walk-in Customer"
    reference_number: Optional[str] = ""
    notes: Optional[str] = ""
    items: List[SaleItemCreate]

class SaleItemResponse(BaseModel):
    id: int
    product_id: int
    product_name: Optional[str] = ""
    sku: Optional[str] = ""
    quantity: int
    unit_price: float
    total_price: float
    class Config:
        from_attributes = True

class SaleResponse(BaseModel):
    id: int
    invoice_number: str
    sale_date: datetime
    customer_name: str
    total_amount: float
    notes: str
    status: str
    items: List[SaleItemResponse]
    class Config:
        from_attributes = True

# Suppliers
class SupplierCreate(BaseModel):
    name: str
    contact_person: Optional[str] = ""
    email: Optional[str] = ""
    phone: Optional[str] = ""
    address: Optional[str] = ""
    city: Optional[str] = ""
    country: Optional[str] = "India"
    website: Optional[str] = ""
    payment_terms: Optional[str] = "Net 30"
    delivery_days: Optional[int] = 3
    rating: Optional[float] = 4.5
    notes: Optional[str] = ""
    google_place_id: Optional[str] = None
    product_ids: Optional[List[int]] = []

class SupplierUpdate(BaseModel):
    name: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    website: Optional[str] = None
    payment_terms: Optional[str] = None
    delivery_days: Optional[int] = None
    rating: Optional[float] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

class SupplierResponse(BaseModel):
    id: int
    name: str
    contact_person: str
    email: str
    phone: str
    address: str
    city: str
    country: str
    website: str
    payment_terms: str
    delivery_days: int
    rating: float
    reviews_count: int
    google_place_id: Optional[str]
    notes: str
    is_active: bool
    created_at: datetime
    products_count: Optional[int] = 0
    class Config:
        from_attributes = True

# RFQ & Quotations
class RFQCreate(BaseModel):
    product_id: int
    quantity_required: int
    required_delivery_date: Optional[datetime] = None
    delivery_location: Optional[str] = ""
    notes: Optional[str] = ""
    supplier_ids: List[int]
    send_email: Optional[bool] = False

class QuotationCreate(BaseModel):
    rfq_id: Optional[int] = None
    supplier_id: int
    product_id: int
    unit_price: float
    delivery_days: int = 3
    availability_status: Optional[str] = "In Stock"
    valid_until: Optional[datetime] = None
    payment_terms: Optional[str] = "Net 30"
    notes: Optional[str] = ""

class QuotationResponse(BaseModel):
    id: int
    rfq_id: Optional[int]
    supplier_id: int
    supplier_name: Optional[str] = ""
    product_id: int
    product_name: Optional[str] = ""
    unit_price: float
    delivery_days: int
    availability_status: str
    valid_until: Optional[datetime]
    payment_terms: str
    notes: str
    created_at: datetime
    class Config:
        from_attributes = True

# Purchase Orders
class POItemCreate(BaseModel):
    product_id: int
    quantity_ordered: int
    unit_price: float

class POCreate(BaseModel):
    supplier_id: int
    expected_delivery_date: Optional[datetime] = None
    notes: Optional[str] = ""
    items: List[POItemCreate]

class POStatusUpdate(BaseModel):
    status: str # Approved, Ordered, Cancelled

class POReceiveItem(BaseModel):
    item_id: int
    quantity_received: int

class POReceiveRequest(BaseModel):
    received_items: List[POReceiveItem]
    notes: Optional[str] = ""

class POItemResponse(BaseModel):
    id: int
    product_id: int
    product_name: Optional[str] = ""
    sku: Optional[str] = ""
    quantity_ordered: int
    quantity_received: int
    unit_price: float
    total_price: float
    class Config:
        from_attributes = True

class POResponse(BaseModel):
    id: int
    po_number: str
    supplier_id: int
    supplier_name: Optional[str] = ""
    order_date: datetime
    expected_delivery_date: Optional[datetime]
    status: str
    total_amount: float
    notes: str
    created_at: datetime
    updated_at: datetime
    items: List[POItemResponse]
    class Config:
        from_attributes = True

# Simulator
class SimulationRequest(BaseModel):
    product_id: int
    demand_change_percent: float = 0.0 # e.g. +20% or -15%
    lead_time_delay_days: int = 0 # e.g. 5 days
    supplier_price_change_percent: float = 0.0 # e.g. +10%
    safety_stock_change_percent: float = 0.0 # e.g. +25%

# Notifications
class NotificationResponse(BaseModel):
    id: int
    title: str
    message: str
    type: str
    link: str
    is_read: bool
    created_at: datetime
    class Config:
        from_attributes = True
