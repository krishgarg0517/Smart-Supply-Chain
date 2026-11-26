"""
SupplyAI - Core Business Categories and Canonical Constants
Defines the exact six business categories used across the entire platform.
"""

BUSINESS_CATEGORIES = [
    "Electronics",
    "Clothing & Apparel",
    "Grocery & FMCG",
    "Industrial Bearings & Machinery",
    "Wholesale & Distribution",
    "General Retail",
]

CATEGORY_NORMALIZATION_MAP = {
    # Electronics
    "electronics": "Electronics",
    "electronic": "Electronics",
    "hardware & it": "Electronics",
    
    # Clothing & Apparel
    "clothing": "Clothing & Apparel",
    "clothing & apparel": "Clothing & Apparel",
    "apparel": "Clothing & Apparel",
    "textile": "Clothing & Apparel",
    "textiles": "Clothing & Apparel",
    "garments": "Clothing & Apparel",
    
    # Grocery & FMCG
    "grocery": "Grocery & FMCG",
    "grocery & fmcg": "Grocery & FMCG",
    "fmcg": "Grocery & FMCG",
    "food & beverage": "Grocery & FMCG",
    "packaged goods": "Grocery & FMCG",
    
    # Industrial Bearings & Machinery
    "industrial": "Industrial Bearings & Machinery",
    "industrial bearings": "Industrial Bearings & Machinery",
    "industrial bearings & machinery": "Industrial Bearings & Machinery",
    "machinery": "Industrial Bearings & Machinery",
    "bearings": "Industrial Bearings & Machinery",
    "mechanical": "Industrial Bearings & Machinery",
    
    # Wholesale & Distribution
    "wholesale": "Wholesale & Distribution",
    "wholesale & distribution": "Wholesale & Distribution",
    "distribution": "Wholesale & Distribution",
    "packaging": "Wholesale & Distribution",
    "logistics": "Wholesale & Distribution",
    
    # General Retail
    "retail": "General Retail",
    "general retail": "General Retail",
    "general store": "General Retail",
    "department store": "General Retail",
}

def normalize_category(category_name: str) -> str:
    """Normalizes any category alias into one of the 6 canonical categories."""
    if not category_name:
        return "General Retail"
    cleaned = category_name.strip().lower()
    return CATEGORY_NORMALIZATION_MAP.get(cleaned, category_name)

