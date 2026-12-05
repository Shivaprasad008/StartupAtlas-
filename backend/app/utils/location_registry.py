"""
location_registry.py — Authoritative Pan-India Geographic Registry
Covers all 28 States and 8 Union Territories with metadata, coordinates,
and canonical city-to-state mappings.
"""

from typing import Dict, List, Optional, Tuple, Any

# ─────────────────────────────────────────────────────────────────────────────
# 28 STATES OF INDIA
# ─────────────────────────────────────────────────────────────────────────────
INDIAN_STATES: Dict[str, Dict[str, Any]] = {
    "Andhra Pradesh": {
        "code": "AP", "type": "state", "capital": "Amaravati", "region": "South",
        "lat": 15.9129, "lon": 79.7400, "hubs": ["Visakhapatnam", "Vijayawada", "Tirupati", "Guntur"]
    },
    "Arunachal Pradesh": {
        "code": "AR", "type": "state", "capital": "Itanagar", "region": "Northeast",
        "lat": 28.2180, "lon": 94.7278, "hubs": ["Itanagar", "Naharlagun"]
    },
    "Assam": {
        "code": "AS", "type": "state", "capital": "Dispur", "region": "Northeast",
        "lat": 26.2006, "lon": 92.9376, "hubs": ["Guwahati", "Silchar", "Dibrugarh", "Jorhat"]
    },
    "Bihar": {
        "code": "BR", "type": "state", "capital": "Patna", "region": "East",
        "lat": 25.0961, "lon": 85.3131, "hubs": ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur"]
    },
    "Chhattisgarh": {
        "code": "CG", "type": "state", "capital": "Raipur", "region": "Central",
        "lat": 21.2787, "lon": 81.8661, "hubs": ["Raipur", "Bhilai", "Bilaspur", "Durg"]
    },
    "Goa": {
        "code": "GA", "type": "state", "capital": "Panaji", "region": "West",
        "lat": 15.2993, "lon": 74.1240, "hubs": ["Panaji", "Margao", "Vasco da Gama"]
    },
    "Gujarat": {
        "code": "GJ", "type": "state", "capital": "Gandhinagar", "region": "West",
        "lat": 22.2587, "lon": 71.1924, "hubs": ["Ahmedabad", "Gandhinagar", "Surat", "Vadodara", "Rajkot"]
    },
    "Haryana": {
        "code": "HR", "type": "state", "capital": "Chandigarh", "region": "North",
        "lat": 29.0588, "lon": 76.0856, "hubs": ["Gurugram", "Faridabad", "Panchkula", "Karnal", "Panipat"]
    },
    "Himachal Pradesh": {
        "code": "HP", "type": "state", "capital": "Shimla", "region": "North",
        "lat": 31.1048, "lon": 77.1734, "hubs": ["Shimla", "Dharamshala", "Solan", "Mandi"]
    },
    "Jharkhand": {
        "code": "JH", "type": "state", "capital": "Ranchi", "region": "East",
        "lat": 23.6102, "lon": 85.2799, "hubs": ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro"]
    },
    "Karnataka": {
        "code": "KA", "type": "state", "capital": "Bengaluru", "region": "South",
        "lat": 15.3173, "lon": 75.7139, "hubs": ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi", "Chikkaballapur"]
    },
    "Kerala": {
        "code": "KL", "type": "state", "capital": "Thiruvananthapuram", "region": "South",
        "lat": 10.8505, "lon": 76.2711, "hubs": ["Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur", "Palakkad"]
    },
    "Madhya Pradesh": {
        "code": "MP", "type": "state", "capital": "Bhopal", "region": "Central",
        "lat": 22.9734, "lon": 78.6569, "hubs": ["Indore", "Bhopal", "Gwalior", "Jabalpur", "Ujjain"]
    },
    "Maharashtra": {
        "code": "MH", "type": "state", "capital": "Mumbai", "region": "West",
        "lat": 19.7515, "lon": 75.7139, "hubs": ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane", "Navi Mumbai", "Aurangabad"]
    },
    "Manipur": {
        "code": "MN", "type": "state", "capital": "Imphal", "region": "Northeast",
        "lat": 24.6637, "lon": 93.9063, "hubs": ["Imphal", "Churachandpur"]
    },
    "Meghalaya": {
        "code": "ML", "type": "state", "capital": "Shillong", "region": "Northeast",
        "lat": 25.4670, "lon": 91.3662, "hubs": ["Shillong", "Tura", "Jowai"]
    },
    "Mizoram": {
        "code": "MZ", "type": "state", "capital": "Aizawl", "region": "Northeast",
        "lat": 23.1645, "lon": 92.9376, "hubs": ["Aizawl", "Lunglei"]
    },
    "Nagaland": {
        "code": "NL", "type": "state", "capital": "Kohima", "region": "Northeast",
        "lat": 26.1584, "lon": 94.5624, "hubs": ["Kohima", "Dimapur", "Mokokchung"]
    },
    "Odisha": {
        "code": "OD", "type": "state", "capital": "Bhubaneswar", "region": "East",
        "lat": 20.9517, "lon": 85.0985, "hubs": ["Bhubaneswar", "Cuttack", "Rourkela", "Berhampur"]
    },
    "Punjab": {
        "code": "PB", "type": "state", "capital": "Chandigarh", "region": "North",
        "lat": 31.1471, "lon": 75.3412, "hubs": ["Mohali", "Ludhiana", "Amritsar", "Jalandhar", "Patiala"]
    },
    "Rajasthan": {
        "code": "RJ", "type": "state", "capital": "Jaipur", "region": "North",
        "lat": 27.0238, "lon": 74.2179, "hubs": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer"]
    },
    "Sikkim": {
        "code": "SK", "type": "state", "capital": "Gangtok", "region": "Northeast",
        "lat": 27.5330, "lon": 88.5122, "hubs": ["Gangtok", "Namchi"]
    },
    "Tamil Nadu": {
        "code": "TN", "type": "state", "capital": "Chennai", "region": "South",
        "lat": 11.1271, "lon": 78.6569, "hubs": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Hosur", "Palacode"]
    },
    "Telangana": {
        "code": "TS", "type": "state", "capital": "Hyderabad", "region": "South",
        "lat": 18.1124, "lon": 79.0193, "hubs": ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Khammam"]
    },
    "Tripura": {
        "code": "TR", "type": "state", "capital": "Agartala", "region": "Northeast",
        "lat": 23.9408, "lon": 91.9882, "hubs": ["Agartala", "Udaipur"]
    },
    "Uttar Pradesh": {
        "code": "UP", "type": "state", "capital": "Lucknow", "region": "North",
        "lat": 26.8467, "lon": 80.9462, "hubs": ["Noida", "Greater Noida", "Lucknow", "Kanpur", "Agra", "Varanasi", "Prayagraj", "Meerut", "Ghaziabad"]
    },
    "Uttarakhand": {
        "code": "UK", "type": "state", "capital": "Dehradun", "region": "North",
        "lat": 30.0668, "lon": 79.0193, "hubs": ["Dehradun", "Haridwar", "Rishikesh", "Haldwani", "Roorkee"]
    },
    "West Bengal": {
        "code": "WB", "type": "state", "capital": "Kolkata", "region": "East",
        "lat": 22.9868, "lon": 87.8550, "hubs": ["Kolkata", "Salt Lake City", "New Town", "Siliguri", "Durgapur", "Asansol"]
    }
}

# ─────────────────────────────────────────────────────────────────────────────
# 8 UNION TERRITORIES OF INDIA
# ─────────────────────────────────────────────────────────────────────────────
INDIAN_UNION_TERRITORIES: Dict[str, Dict[str, Any]] = {
    "Andaman and Nicobar Islands": {
        "code": "AN", "type": "ut", "capital": "Port Blair", "region": "South",
        "lat": 11.7401, "lon": 92.6586, "hubs": ["Port Blair"]
    },
    "Chandigarh": {
        "code": "CH", "type": "ut", "capital": "Chandigarh", "region": "North",
        "lat": 30.7333, "lon": 76.7794, "hubs": ["Chandigarh"]
    },
    "Dadra and Nagar Haveli and Daman and Diu": {
        "code": "DH", "type": "ut", "capital": "Daman", "region": "West",
        "lat": 20.4283, "lon": 72.8397, "hubs": ["Daman", "Diu", "Silvassa"]
    },
    "Delhi": {
        "code": "DL", "type": "ut", "capital": "New Delhi", "region": "North",
        "lat": 28.7041, "lon": 77.1025, "hubs": ["Delhi", "New Delhi", "Dwarka", "Okhla"]
    },
    "Jammu and Kashmir": {
        "code": "JK", "type": "ut", "capital": "Srinagar / Jammu", "region": "North",
        "lat": 33.7782, "lon": 76.5762, "hubs": ["Srinagar", "Jammu", "Anantnag", "Shopian"]
    },
    "Ladakh": {
        "code": "LA", "type": "ut", "capital": "Leh", "region": "North",
        "lat": 34.1526, "lon": 77.5771, "hubs": ["Leh", "Kargil"]
    },
    "Lakshadweep": {
        "code": "LD", "type": "ut", "capital": "Kavaratti", "region": "South",
        "lat": 10.5667, "lon": 72.6417, "hubs": ["Kavaratti"]
    },
    "Puducherry": {
        "code": "PY", "type": "ut", "capital": "Puducherry", "region": "South",
        "lat": 11.9416, "lon": 79.8083, "hubs": ["Puducherry", "Karaikal", "Auroville"]
    }
}

# Combined registry for quick lookups
ALL_INDIAN_REGIONS = {**INDIAN_STATES, **INDIAN_UNION_TERRITORIES}

# ─────────────────────────────────────────────────────────────────────────────
# CANONICAL CITY COORDINATES & STATE LOOKUP
# ─────────────────────────────────────────────────────────────────────────────
CITY_COORDINATES: Dict[str, Dict[str, Any]] = {
    "Bengaluru": {"lat": 12.9716, "lon": 77.5946, "state": "Karnataka"},
    "Mumbai": {"lat": 19.0760, "lon": 72.8777, "state": "Maharashtra"},
    "Pune": {"lat": 18.5204, "lon": 73.8567, "state": "Maharashtra"},
    "Hyderabad": {"lat": 17.3850, "lon": 78.4867, "state": "Telangana"},
    "Chennai": {"lat": 13.0827, "lon": 80.2707, "state": "Tamil Nadu"},
    "Delhi": {"lat": 28.6139, "lon": 77.2090, "state": "Delhi"},
    "New Delhi": {"lat": 28.6139, "lon": 77.2090, "state": "Delhi"},
    "Delhi NCR": {"lat": 28.6139, "lon": 77.2090, "state": "Delhi", "is_ncr": True},
    "Gurugram": {"lat": 28.4595, "lon": 77.0266, "state": "Haryana", "is_ncr": True},
    "Noida": {"lat": 28.5355, "lon": 77.3910, "state": "Uttar Pradesh", "is_ncr": True},
    "Greater Noida": {"lat": 28.4744, "lon": 77.5040, "state": "Uttar Pradesh", "is_ncr": True},
    "Faridabad": {"lat": 28.4089, "lon": 77.3178, "state": "Haryana", "is_ncr": True},
    "Ghaziabad": {"lat": 28.6692, "lon": 77.4538, "state": "Uttar Pradesh", "is_ncr": True},
    "Ahmedabad": {"lat": 23.0225, "lon": 72.5714, "state": "Gujarat"},
    "Gandhinagar": {"lat": 23.2156, "lon": 72.6369, "state": "Gujarat"},
    "Surat": {"lat": 21.1702, "lon": 72.8311, "state": "Gujarat"},
    "Vadodara": {"lat": 22.3072, "lon": 73.1812, "state": "Gujarat"},
    "Kochi": {"lat": 9.9312, "lon": 76.2673, "state": "Kerala"},
    "Thiruvananthapuram": {"lat": 8.5241, "lon": 76.9366, "state": "Kerala"},
    "Kozhikode": {"lat": 11.2588, "lon": 75.7804, "state": "Kerala"},
    "Jaipur": {"lat": 26.9124, "lon": 75.7873, "state": "Rajasthan"},
    "Udaipur": {"lat": 24.5854, "lon": 73.7125, "state": "Rajasthan"},
    "Jodhpur": {"lat": 26.2389, "lon": 73.0243, "state": "Rajasthan"},
    "Indore": {"lat": 22.7196, "lon": 75.8577, "state": "Madhya Pradesh"},
    "Bhopal": {"lat": 23.2599, "lon": 77.4126, "state": "Madhya Pradesh"},
    "Chandigarh": {"lat": 30.7333, "lon": 76.7794, "state": "Chandigarh"},
    "Mohali": {"lat": 30.7046, "lon": 76.7179, "state": "Punjab"},
    "Panchkula": {"lat": 30.6942, "lon": 76.8606, "state": "Haryana"},
    "Ludhiana": {"lat": 30.9010, "lon": 75.8573, "state": "Punjab"},
    "Lucknow": {"lat": 26.8467, "lon": 80.9462, "state": "Uttar Pradesh"},
    "Kanpur": {"lat": 26.4499, "lon": 80.3319, "state": "Uttar Pradesh"},
    "Agra": {"lat": 27.1767, "lon": 78.0081, "state": "Uttar Pradesh"},
    "Varanasi": {"lat": 25.3176, "lon": 82.9739, "state": "Uttar Pradesh"},
    "Kolkata": {"lat": 22.5726, "lon": 88.3639, "state": "West Bengal"},
    "Bhubaneswar": {"lat": 20.2961, "lon": 85.8245, "state": "Odisha"},
    "Cuttack": {"lat": 20.4625, "lon": 85.8828, "state": "Odisha"},
    "Visakhapatnam": {"lat": 17.6868, "lon": 83.2185, "state": "Andhra Pradesh"},
    "Vijayawada": {"lat": 16.5062, "lon": 80.6480, "state": "Andhra Pradesh"},
    "Tirupati": {"lat": 13.6288, "lon": 79.4192, "state": "Andhra Pradesh"},
    "Coimbatore": {"lat": 11.0168, "lon": 76.9558, "state": "Tamil Nadu"},
    "Madurai": {"lat": 9.9252, "lon": 78.1198, "state": "Tamil Nadu"},
    "Hosur": {"lat": 12.7409, "lon": 77.8253, "state": "Tamil Nadu"},
    "Palacode": {"lat": 12.3025, "lon": 78.0772, "state": "Tamil Nadu"},
    "Mysuru": {"lat": 12.2958, "lon": 76.6394, "state": "Karnataka"},
    "Mangaluru": {"lat": 12.9141, "lon": 74.8560, "state": "Karnataka"},
    "Chikkaballapur": {"lat": 13.4325, "lon": 77.7275, "state": "Karnataka"},
    "Patna": {"lat": 25.5941, "lon": 85.1376, "state": "Bihar"},
    "Ranchi": {"lat": 23.3441, "lon": 85.3096, "state": "Jharkhand"},
    "Jamshedpur": {"lat": 22.8046, "lon": 86.2029, "state": "Jharkhand"},
    "Raipur": {"lat": 21.2514, "lon": 81.6296, "state": "Chhattisgarh"},
    "Dehradun": {"lat": 30.3165, "lon": 78.0322, "state": "Uttarakhand"},
    "Haridwar": {"lat": 29.9457, "lon": 78.1642, "state": "Uttarakhand"},
    "Shimla": {"lat": 31.1048, "lon": 77.1734, "state": "Himachal Pradesh"},
    "Dharamshala": {"lat": 32.2190, "lon": 76.3234, "state": "Himachal Pradesh"},
    "Srinagar": {"lat": 34.0837, "lon": 74.7973, "state": "Jammu and Kashmir"},
    "Jammu": {"lat": 32.7266, "lon": 74.8570, "state": "Jammu and Kashmir"},
    "Shopian": {"lat": 33.7200, "lon": 74.8300, "state": "Jammu and Kashmir"},
    "Guwahati": {"lat": 26.1445, "lon": 91.7362, "state": "Assam"},
    "Shillong": {"lat": 25.5788, "lon": 91.8933, "state": "Meghalaya"},
    "Panaji": {"lat": 15.4909, "lon": 73.8278, "state": "Goa"}
}

def get_state_for_city(city_name: str) -> Optional[str]:
    """Retrieve canonical Indian state for a given city."""
    if not city_name:
        return None
    city_clean = city_name.strip()
    if city_clean in CITY_COORDINATES:
        return CITY_COORDINATES[city_clean]["state"]
    # Case insensitive
    for k, v in CITY_COORDINATES.items():
        if k.lower() == city_clean.lower():
            return v["state"]
    return None

resolve_state_for_city = get_state_for_city

def normalize_indian_city(city_name: str) -> Optional[str]:
    """Check if string matches a known canonical Indian city and return canonical spelling."""
    if not city_name:
        return None
    c_lower = city_name.strip().lower()

    # Aliases
    aliases = {
        "bangalore": "Bengaluru",
        "bengaluru": "Bengaluru",
        "bombay": "Mumbai",
        "mumbai": "Mumbai",
        "calcutta": "Kolkata",
        "kolkata": "Kolkata",
        "madras": "Chennai",
        "chennai": "Chennai",
        "gurgaon": "Gurugram",
        "gurugram": "Gurugram",
        "new delhi": "Delhi",
        "delhi": "Delhi",
        "trivandrum": "Thiruvananthapuram",
        "thiruvananthapuram": "Thiruvananthapuram",
        "cochin": "Kochi",
        "kochi": "Kochi",
        "hyderabad": "Hyderabad",
        "pune": "Pune",
        "noida": "Noida",
        "ahmedabad": "Ahmedabad",
        "jaipur": "Jaipur"
    }
    if c_lower in aliases:
        return aliases[c_lower]

    for k in CITY_COORDINATES:
        if k.lower() == c_lower or k.lower() in c_lower:
            return k
    return None

ALL_INDIAN_STATES_AND_UTS = list(INDIAN_STATES.keys()) + list(INDIAN_UNION_TERRITORIES.keys())
CANONICAL_CITY_MAP = {k: v["state"] for k, v in CITY_COORDINATES.items()}

def get_coordinates_for_city(city_name: str) -> Optional[Tuple[float, float]]:
    """Retrieve (lat, lon) for a city."""
    if not city_name:
        return None
    for k, v in CITY_COORDINATES.items():
        if k.lower() == city_name.strip().lower():
            return (v["lat"], v["lon"])
    return None


# Official DPIIT-recognised startup counts across all 36 States/UTs
# Source: Government of India parliamentary annexure (30 June 2026 snapshot, total = 240,092)
DPIIT_BENCHMARK_SNAPSHOT_DATE = "2026-06-30"
DPIIT_STATE_BENCHMARKS: Dict[str, int] = {
    "Maharashtra": 41440,
    "Karnataka": 24026,
    "Uttar Pradesh": 23678,
    "Delhi": 22336,
    "Gujarat": 21019,
    "Tamil Nadu": 15774,
    "Telangana": 13622,
    "Haryana": 12482,
    "Kerala": 9092,
    "Rajasthan": 8783,
    "Madhya Pradesh": 8194,
    "West Bengal": 7775,
    "Bihar": 5527,
    "Andhra Pradesh": 4707,
    "Odisha": 4123,
    "Punjab": 2708,
    "Chhattisgarh": 2587,
    "Assam": 2351,
    "Jharkhand": 2304,
    "Uttarakhand": 1970,
    "Jammu and Kashmir": 1628,
    "Himachal Pradesh": 898,
    "Goa": 861,
    "Chandigarh": 740,
    "Manipur": 295,
    "Puducherry": 263,
    "Tripura": 233,
    "Nagaland": 131,
    "Andaman and Nicobar Islands": 108,
    "Meghalaya": 106,
    "Arunachal Pradesh": 102,
    "Dadra and Nagar Haveli and Daman and Diu": 102,
    "Mizoram": 78,
    "Ladakh": 25,
    "Sikkim": 21,
    "Lakshadweep": 3,
}
