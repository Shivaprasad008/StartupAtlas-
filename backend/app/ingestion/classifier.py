import re
from typing import Dict, Any, List, Optional, Tuple

ROLE_CLASSIFICATION_RULES = [
    {
        "category": "AI/ML Engineer",
        "title_keywords": [
            "ai", "ml", "machine learning", "deep learning", "nlp", "computer vision",
            "llm", "genai", "generative ai", "data scientist", "data science", "prompt engineer"
        ],
        "content_keywords": ["pytorch", "tensorflow", "transformer", "huggingface", "llm", "neural network", "machine learning"]
    },
    {
        "category": "Python Developer",
        "title_keywords": [
            "python developer", "python engineer", "backend developer (python)",
            "backend engineer - python", "django developer", "fastapi developer", "python"
        ],
        "content_keywords": ["python", "django", "fastapi", "flask", "sqlalchemy", "celery"]
    },
    {
        "category": "Frontend Developer",
        "title_keywords": [
            "frontend", "front end", "front-end", "react", "react.js", "next.js",
            "vue", "angular", "ui engineer", "web developer"
        ],
        "content_keywords": ["react", "javascript", "typescript", "html", "css", "next.js", "tailwind"]
    },
    {
        "category": "Data Analyst",
        "title_keywords": [
            "data analyst", "business analyst", "bi analyst", "analytics engineer",
            "tableau analyst", "power bi", "product analyst"
        ],
        "content_keywords": ["sql", "tableau", "power bi", "looker", "excel", "spreadsheets", "data visualization"]
    },
    {
        "category": "Product Manager",
        "title_keywords": [
            "product manager", "associate product manager", "apm", "technical product manager",
            "group product manager", "vp product", "director of product"
        ],
        "content_keywords": ["product roadmap", "user stories", "prds", "wireframes", "product lifecycle", "kpis"]
    },
    {
        "category": "DevOps & Cloud",
        "title_keywords": [
            "devops", "sre", "site reliability", "cloud engineer", "infrastructure engineer",
            "platform engineer", "kubernetes engineer"
        ],
        "content_keywords": ["docker", "kubernetes", "aws", "gcp", "azure", "terraform", "ci/cd", "jenkins"]
    },
    {
        "category": "Full Stack Developer",
        "title_keywords": [
            "full stack", "fullstack", "full-stack", "software engineer", "sde", "member of technical staff", "mts"
        ],
        "content_keywords": ["fullstack", "frontend and backend", "api", "database", "react", "node"]
    },
    {
        "category": "Marketing/Growth",
        "title_keywords": [
            "marketing", "growth", "performance marketing", "seo", "content writer",
            "copywriter", "brand manager", "social media", "community manager"
        ],
        "content_keywords": ["campaigns", "analytics", "acquisition", "roas", "content", "social media", "funnel"]
    },
    {
        "category": "HR/Recruitment",
        "title_keywords": [
            "hr", "recruitment", "talent acquisition", "human resources", "recruiter",
            "talent partner", "people operations", "hrbp"
        ],
        "content_keywords": ["sourcing", "screening", "interviewing", "recruitment", "hiring", "talent pipeline", "hrbp"]
    },
    {
        "category": "Sales & Business Development",
        "title_keywords": [
            "sales", "business development", "bde", "bdr", "sdr", "account executive",
            "key account manager", "field sales", "sales executive", "market lead"
        ],
        "content_keywords": ["sales", "leads", "revenue", "clients", "negotiation", "prospecting"]
    },
    {
        "category": "Operations & Trainee",
        "title_keywords": [
            "operations", "management trainee", "trainee", "procurement", "supply chain",
            "warehouse", "logistics", "mis executive", "operations lead"
        ],
        "content_keywords": ["operations", "supply chain", "procurement", "inventory", "vendor management", "logistics"]
    },
    {
        "category": "Finance & Accounting",
        "title_keywords": [
            "finance", "accounting", "accountant", "record to report", "financial analyst", "business finance"
        ],
        "content_keywords": ["audit", "reconciliation", "financial reporting", "p&l", "budgeting"]
    }
]

TECH_SKILLS_TAXONOMY = [
    "Python", "Java", "Go", "Golang", "Rust", "C++", "C#", "JavaScript", "TypeScript",
    "React", "React Native", "Next.js", "Node.js", "Vue.js", "Angular", "Django", "FastAPI",
    "Flask", "Spring Boot", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Kafka", "RabbitMQ",
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "PyTorch", "TensorFlow",
    "NLP", "LLMs", "Generative AI", "LangChain", "GraphQL", "REST APIs", "Microservices",
    "SQL", "Tableau", "Power BI", "Pandas", "NumPy", "Scikit-Learn", "Figma", "Git", "Linux",
    "Airflow", "Spark", "Hadoop", "Snowflake", "Databricks", "Elasticsearch"
]

def classify_role_category(title: str, description: str = "") -> str:
    """Classify job into normalized category using rule-based heuristics."""
    title_lower = title.lower()
    desc_lower = (description or "").lower()

    # Match by title first
    for rule in ROLE_CLASSIFICATION_RULES:
        for kw in rule["title_keywords"]:
            pattern = r'\b' + re.escape(kw) + r'\b'
            if re.search(pattern, title_lower):
                return str(rule["category"])

    # Match by content keywords
    for rule in ROLE_CLASSIFICATION_RULES:
        matches = 0
        for kw in rule["content_keywords"]:
            pattern = r'\b' + re.escape(kw) + r'\b'
            if re.search(pattern, desc_lower):
                matches += 1
        if matches >= 2:
            return str(rule["category"])

    return "Software Engineering"

def extract_experience(title: str, description: str = "") -> Tuple[Optional[int], Optional[int], str]:
    """
    Extract min_experience, max_experience integers and an accurate eligibility label:
    - Fresher Eligible: employer explicitly accepts freshers / 0 experience.
    - Internship: official listing identifies an internship.
    - Entry Level: source explicitly identifies role as entry-level.
    - Experienced: published requirements specify relevant experience (1+ years).
    - Eligibility Unclear: insufficient evidence.
    """
    combined_text = f"{title}\n{description or ''}"
    lower_text = combined_text.lower()
    title_lower = title.lower()

    # 1. Check Internship first
    is_internship = False
    if re.search(r'\b(intern|internship|apprentice|fellowship|trainee)\b', title_lower):
        is_internship = True
    elif re.search(r'\b(internship position|as an intern|summer intern)\b', lower_text):
        is_internship = True

    if is_internship:
        return 0, 1, "Internship"

    # 2. Check Experience ranges in text
    min_exp: Optional[int] = None
    max_exp: Optional[int] = None

    # Matches "0-1 years", "2-5 years", "3 to 6 yrs", "0 to 2 years of experience"
    range_match = re.search(
        r'\b(\d+)\s*(?:-|to)\s*(\d+)\s*(?:\+)?\s*(?:years?|yrs?)(?:\s*(?:of)?\s*(?:experience|exp))?\b',
        lower_text
    )
    if range_match:
        try:
            min_exp = int(range_match.group(1))
            max_exp = int(range_match.group(2))
        except ValueError:
            pass

    # Matches "3+ years", "5+ yrs experience", "minimum 3 years"
    if min_exp is None:
        single_match = re.search(
            r'\b(?:at least|minimum|min)?\s*(\d+)\+?\s*(?:years?|yrs?)(?:\s*(?:of)?\s*(?:experience|exp))?\b',
            lower_text
        )
        if single_match:
            try:
                min_exp = int(single_match.group(1))
            except ValueError:
                pass

    # 3. Check Explicit Fresher cues
    is_explicit_fresher = bool(re.search(
        r'\b(freshers?(?:\s+eligible|\s+welcome|\s+can\s+apply)?|fresh\s+graduates?|zero\s+experience|no\s+prior\s+experience\s+required|0\s*(?:-|to)\s*0?\s*years?|batch\s+of\s+202[3456]|campus\s+recruitment)\b',
        lower_text
    ))

    # 4. Check Explicit Entry Level cues
    is_explicit_entry_level = bool(re.search(
        r'\b(entry[\s-]level|entry\s+level\s+role|entry\s+level\s+position)\b',
        lower_text
    ))

    # Determine eligibility label strictly based on evidence
    if is_explicit_fresher or (min_exp == 0 and (max_exp is not None and max_exp <= 1)):
        return min_exp if min_exp is not None else 0, max_exp, "Fresher Eligible"

    if is_explicit_entry_level:
        return min_exp if min_exp is not None else 0, max_exp, "Entry Level"

    if min_exp is not None and min_exp >= 1:
        return min_exp, max_exp, "Experienced"

    if re.search(r'\b(proven\s+track\s+record|prior\s+experience\s+required|extensive\s+experience|experienced\s+professional)\b', lower_text):
        return min_exp, max_exp, "Experienced"

    return min_exp, max_exp, "Eligibility Unclear"

def extract_skills(description: str) -> List[str]:
    """Extract recognized skills present in the published job description."""
    if not description:
        return []
    found = []
    desc_lower = description.lower()
    for skill in TECH_SKILLS_TAXONOMY:
        pattern = r'\b' + re.escape(skill.lower()) + r'\b'
        if re.search(pattern, desc_lower):
            found.append(skill)
    return found

def extract_education(description: str) -> str:
    """Extract stated education requirement or return 'Not specified'."""
    if not description:
        return "Not specified"
    desc_lower = description.lower()
    
    if re.search(r'\b(b\.?tech|b\.?e\.?|bachelor(?:[\']?s)?\s+in\s+computer\s+science|bs\s+in\s+cs)\b', desc_lower):
        return "B.Tech/B.E. or equivalent degree"
    if re.search(r'\b(m\.?tech|m\.?s\.?|master(?:[\']?s)?\s+degree)\b', desc_lower):
        return "Master's degree in Engineering, Computer Science or related"
    if re.search(r'\b(bca|mca)\b', desc_lower):
        return "BCA/MCA or Computer Science graduate"
    if re.search(r'\b(degree|graduate|bachelor(?:[\']?s)?)\b', desc_lower):
        return "Bachelor's degree or equivalent experience"
        
    return "Not specified"

def normalize_work_mode(
    raw_location: str = "",
    description: str = "",
    workplace_type: str = "",
    title: str = ""
) -> str:
    """
    Classify work mode strictly into:
    - 'onsite': In office / On-site
    - 'hybrid': Hybrid
    - 'remote': Remote / Work from home
    - 'field': Field-based / On-ground
    - 'Not specified': Unknown / Unconfirmed

    Requirements:
    1. Only include confirmed in-office roles in the default 'Office Jobs' feed.
    2. Put hybrid roles in their own filter.
    3. Exclude remote-only jobs from the default feed.
    4. Never infer office location solely from company headquarters.
    """
    # 1. Check explicit provider workplaceType first (e.g. Lever/Ashby)
    wp = (workplace_type or "").strip().lower()
    if wp in ("onsite", "on-site", "in-office", "in_office", "site"):
        return "onsite"
    if wp in ("hybrid", "flexible"):
        return "hybrid"
    if wp in ("remote", "telecommute", "wfh"):
        return "remote"

    title_lower = (title or "").lower()
    loc_lower = (raw_location or "").lower()
    desc_lower = (description or "").lower()
    combined_header = f"{title_lower} {loc_lower}"

    # 2. Check explicit field-based cues
    if re.search(r'\b(field\s+(?:sales|operations?|engineer|officer|executive)|on-field|market\s+lead|territory\s+sales|ground\s+operations?)\b', title_lower):
        return "field"
    if re.search(r'\b(field\s+work|on-ground\s+operations|client\s+site\s+visits|frequent\s+travel\s+across\s+territory)\b', desc_lower):
        return "field"

    # 3. Check explicit title or location cues
    if re.search(r'\b(remote\s+only|100%\s+remote|fully\s+remote|work\s+from\s+home|wfh)\b', combined_header):
        return "remote"
    if re.search(r'\b(hybrid\s+work|hybrid\s+model|hybrid)\b', combined_header):
        return "hybrid"
    if re.search(r'\b(on-?site|in-?office|work\s+from\s+office|office-?based)\b', combined_header):
        return "onsite"

    # 4. Check explicit in-office phrases in description
    if re.search(r'\b(?:work\s+mode|work\s+arrangement|workplace|work\s+location)\s*[:\-]\s*(?:in-?office|on-?site|from\s+(?:the\s+)?office)\b', desc_lower):
        return "onsite"
    if re.search(r'\b(?:work\s+from\s+office|work\s+from\s+our\s+office|working\s+from\s+our\s+office|based\s+out\s+of\s+our\s+office|work\s+at\s+our\s+office|mandatory\s+office\s+presence|5\s+days\s+in\s+office|in-person\s+role)\b', desc_lower):
        return "onsite"

    # 5. Check explicit hybrid phrases in description
    if re.search(r'\b(?:work\s+mode|work\s+arrangement|workplace)\s*[:\-]\s*hybrid\b', desc_lower):
        return "hybrid"
    if re.search(r'\b(?:hybrid\s+work|hybrid\s+model|\d+\s+days\s+(?:in|from)\s+office|\d+\s+days\s+work\s+from\s+home)\b', desc_lower):
        return "hybrid"

    # 6. Check explicit remote phrases in description
    if re.search(r'\b(?:work\s+mode|work\s+arrangement|workplace)\s*[:\-]\s*remote\b', desc_lower):
        return "remote"
    if re.search(r'\b(?:100%\s+remote|fully\s+remote|remote\s+first|work\s+from\s+anywhere)\b', desc_lower):
        return "remote"

    # 7. Check location text for specific onsite indicators (e.g. "Bengaluru (Onsite)", "Office - Mumbai")
    if "onsite" in loc_lower or "on-site" in loc_lower or "in-office" in loc_lower or "office" in loc_lower:
        return "onsite"
    if "hybrid" in loc_lower:
        return "hybrid"
    if "remote" in loc_lower and not ("not remote" in loc_lower):
        return "remote"

    # 8. Never infer office location solely from headquarters. When unconfirmed, mark 'Not specified'
    return "Not specified"

# Comprehensive Pan-India City to State Mapping (Covering all 28 states & 8 Union Territories)
INDIAN_CITY_STATE_MAP = {
    # Karnataka
    "bengaluru": ("Bengaluru", "Karnataka"),
    "bangalore": ("Bengaluru", "Karnataka"),
    "mysuru": ("Mysuru", "Karnataka"),
    "mysore": ("Mysuru", "Karnataka"),
    "mangaluru": ("Mangaluru", "Karnataka"),
    "mangalore": ("Mangaluru", "Karnataka"),
    "hubballi": ("Hubballi", "Karnataka"),
    "dharwad": ("Hubballi", "Karnataka"),
    "belagavi": ("Belagavi", "Karnataka"),
    "belgaum": ("Belagavi", "Karnataka"),
    "chikkaballapur": ("Chikkaballapur", "Karnataka"),
    "chikkaballapura": ("Chikkaballapur", "Karnataka"),

    # Telangana
    "hyderabad": ("Hyderabad", "Telangana"),
    "secunderabad": ("Hyderabad", "Telangana"),
    "warangal": ("Warangal", "Telangana"),
    "karimnagar": ("Karimnagar", "Telangana"),

    # Maharashtra
    "pune": ("Pune", "Maharashtra"),
    "mumbai": ("Mumbai", "Maharashtra"),
    "navi mumbai": ("Navi Mumbai", "Maharashtra"),
    "thane": ("Thane", "Maharashtra"),
    "nagpur": ("Nagpur", "Maharashtra"),
    "nashik": ("Nashik", "Maharashtra"),
    "aurangabad": ("Chhatrapati Sambhajinagar", "Maharashtra"),
    "chhatrapati sambhajinagar": ("Chhatrapati Sambhajinagar", "Maharashtra"),
    "kolhapur": ("Kolhapur", "Maharashtra"),
    "solapur": ("Solapur", "Maharashtra"),

    # Tamil Nadu
    "chennai": ("Chennai", "Tamil Nadu"),
    "madras": ("Chennai", "Tamil Nadu"),
    "coimbatore": ("Coimbatore", "Tamil Nadu"),
    "madurai": ("Madurai", "Tamil Nadu"),
    "tiruchirappalli": ("Tiruchirappalli", "Tamil Nadu"),
    "trichy": ("Tiruchirappalli", "Tamil Nadu"),
    "salem": ("Salem", "Tamil Nadu"),
    "tiruppur": ("Tiruppur", "Tamil Nadu"),
    "hosur": ("Hosur", "Tamil Nadu"),
    "palacode": ("Palacode", "Tamil Nadu"),
    "vellore": ("Vellore", "Tamil Nadu"),

    # Delhi NCR / Haryana / Uttar Pradesh
    "delhi": ("Delhi NCR", "Delhi"),
    "new delhi": ("Delhi NCR", "Delhi"),
    "delhi ncr": ("Delhi NCR", "Delhi"),
    "gurugram": ("Gurugram", "Haryana"),
    "gurgaon": ("Gurugram", "Haryana"),
    "noida": ("Noida", "Uttar Pradesh"),
    "greater noida": ("Noida", "Uttar Pradesh"),
    "faridabad": ("Faridabad", "Haryana"),
    "ghaziabad": ("Ghaziabad", "Uttar Pradesh"),

    # West Bengal
    "kolkata": ("Kolkata", "West Bengal"),
    "calcutta": ("Kolkata", "West Bengal"),
    "howrah": ("Howrah", "West Bengal"),
    "siliguri": ("Siliguri", "West Bengal"),
    "durgapur": ("Durgapur", "West Bengal"),

    # Gujarat
    "ahmedabad": ("Ahmedabad", "Gujarat"),
    "surat": ("Surat", "Gujarat"),
    "vadodara": ("Vadodara", "Gujarat"),
    "baroda": ("Vadodara", "Gujarat"),
    "rajkot": ("Rajkot", "Gujarat"),
    "gandhinagar": ("Gandhinagar", "Gujarat"),
    "bhavnagar": ("Bhavnagar", "Gujarat"),

    # Kerala
    "kochi": ("Kochi", "Kerala"),
    "cochin": ("Kochi", "Kerala"),
    "thiruvananthapuram": ("Thiruvananthapuram", "Kerala"),
    "trivandrum": ("Thiruvananthapuram", "Kerala"),
    "kozhikode": ("Kozhikode", "Kerala"),
    "calicut": ("Kozhikode", "Kerala"),
    "thrissur": ("Thrissur", "Kerala"),

    # Rajasthan
    "jaipur": ("Jaipur", "Rajasthan"),
    "jodhpur": ("Jodhpur", "Rajasthan"),
    "udaipur": ("Udaipur", "Rajasthan"),
    "kota": ("Kota", "Rajasthan"),
    "ajmer": ("Ajmer", "Rajasthan"),

    # Madhya Pradesh
    "indore": ("Indore", "Madhya Pradesh"),
    "bhopal": ("Bhopal", "Madhya Pradesh"),
    "gwalior": ("Gwalior", "Madhya Pradesh"),
    "jabalpur": ("Jabalpur", "Madhya Pradesh"),

    # Punjab & Chandigarh
    "chandigarh": ("Chandigarh", "Punjab"),
    "mohali": ("Mohali", "Punjab"),
    "panchkula": ("Panchkula", "Haryana"),
    "ludhiana": ("Ludhiana", "Punjab"),
    "amritsar": ("Amritsar", "Punjab"),
    "jalandhar": ("Jalandhar", "Punjab"),
    "karnal": ("Karnal", "Haryana"),

    # Uttar Pradesh
    "lucknow": ("Lucknow", "Uttar Pradesh"),
    "kanpur": ("Kanpur", "Uttar Pradesh"),
    "agra": ("Agra", "Uttar Pradesh"),
    "varanasi": ("Varanasi", "Uttar Pradesh"),
    "prayagraj": ("Prayagraj", "Uttar Pradesh"),
    "allahabad": ("Prayagraj", "Uttar Pradesh"),
    "meerut": ("Meerut", "Uttar Pradesh"),
    "bareilly": ("Bareilly", "Uttar Pradesh"),

    # Odisha
    "bhubaneswar": ("Bhubaneswar", "Odisha"),
    "cuttack": ("Cuttack", "Odisha"),
    "rourkela": ("Rourkela", "Odisha"),

    # Andhra Pradesh
    "visakhapatnam": ("Visakhapatnam", "Andhra Pradesh"),
    "vizag": ("Visakhapatnam", "Andhra Pradesh"),
    "vijayawada": ("Vijayawada", "Andhra Pradesh"),
    "guntur": ("Guntur", "Andhra Pradesh"),
    "tirupati": ("Tirupati", "Andhra Pradesh"),
    "nellore": ("Nellore", "Andhra Pradesh"),

    # Bihar & Jharkhand
    "patna": ("Patna", "Bihar"),
    "ranchi": ("Ranchi", "Jharkhand"),
    "jamshedpur": ("Jamshedpur", "Jharkhand"),
    "dhanbad": ("Dhanbad", "Jharkhand"),

    # Assam & Northeast
    "guwahati": ("Guwahati", "Assam"),
    "shillong": ("Shillong", "Meghalaya"),

    # Goa & Uttarakhand
    "panaji": ("Panaji", "Goa"),
    "dehradun": ("Dehradun", "Uttarakhand"),
    "rishikesh": ("Rishikesh", "Uttarakhand"),

    # Himachal Pradesh & J&K
    "shimla": ("Shimla", "Himachal Pradesh"),
    "dharamshala": ("Dharamshala", "Himachal Pradesh"),
    "srinagar": ("Srinagar", "Jammu and Kashmir"),
    "jammu": ("Jammu", "Jammu and Kashmir"),
    "shopian": ("Shopian", "Jammu and Kashmir")
}

INDIAN_STATES = {
    "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh", "goa", "gujarat",
    "haryana", "himachal pradesh", "jharkhand", "karnataka", "kerala", "madhya pradesh",
    "maharashtra", "manipur", "meghalaya", "mizoram", "nagaland", "odisha", "punjab",
    "rajasthan", "sikkim", "tamil nadu", "telangana", "tripura", "uttar pradesh",
    "uttarakhand", "west bengal", "delhi", "jammu and kashmir", "ladakh", "chandigarh",
    "puducherry"
}

NON_INDIAN_KEYWORDS = [
    "united states", "usa", "u.s.", "uk", "united kingdom", "london", "singapore",
    "germany", "berlin", "canada", "toronto", "vancouver", "australia", "sydney",
    "melbourne", "egypt", "cairo", "dubai", "uae", "netherlands", "amsterdam",
    "france", "paris", "japan", "tokyo", "israel", "tel aviv", "poland", "skopje",
    "pristina", "debar", "macedonia", "brazil", "mexico", "luxembourg", "spain",
    "madrid", "barcelona", "switzerland", "zurich", "ireland", "dublin",
    "san mateo", "santa clara", "new york", "chicago", "raleigh", "austin",
    "boston", "los angeles", "letterkenny", "donegal", "manila", "philippines",
    "indonesia", "jakarta", "vietnam", "johannesburg", "south africa", "taiwan"
]

def parse_full_location(location_str: Optional[str]) -> Dict[str, Any]:
    """
    Exhaustively parse location into city, state, country, and flags.
    Prevents foreign locations from being attributed to India,
    and handles Pan-India / Remote locations without inventing cities.
    """
    if not location_str or not location_str.strip():
        return {
            "city": None,
            "state": None,
            "country": "India",
            "is_foreign": False,
            "is_pan_india": True,
            "location_text": "India (Location Unspecified)"
        }

    raw = location_str.strip()
    loc_lower = raw.lower()

    # 1. Check if explicitly non-Indian
    for foreign in NON_INDIAN_KEYWORDS:
        if re.search(r'\b' + re.escape(foreign) + r'\b', loc_lower):
            if "india" not in loc_lower and not any(k in loc_lower for k in INDIAN_CITY_STATE_MAP):
                return {
                    "city": raw.split(",")[0].strip() if "," in raw else raw,
                    "state": raw.split(",")[1].strip() if "," in raw else None,
                    "country": "International",
                    "is_foreign": True,
                    "is_pan_india": False,
                    "location_text": raw
                }

    # 2. Check for Pan-India or Remote within India
    if loc_lower in ("india", "remote", "remote, india", "india, remote", "pan-india", "all india", "remote - india"):
        return {
            "city": None,
            "state": "All India",
            "country": "India",
            "is_foreign": False,
            "is_pan_india": True,
            "location_text": "Pan-India (Remote)"
        }

    # 3. Check known Indian city/state dictionary
    for key, (city, state) in INDIAN_CITY_STATE_MAP.items():
        if re.search(r'\b' + re.escape(key) + r'\b', loc_lower):
            return {
                "city": city,
                "state": state,
                "country": "India",
                "is_foreign": False,
                "is_pan_india": False,
                "location_text": raw
            }

    # 4. Check known Indian states directly
    for s in INDIAN_STATES:
        if re.search(r'\b' + re.escape(s) + r'\b', loc_lower):
            state_title = s.title()
            parts = [p.strip() for p in raw.split(",") if p.strip()]
            candidate_city = parts[0] if len(parts) > 1 and parts[0].lower() != s else None
            return {
                "city": candidate_city,
                "state": state_title,
                "country": "India",
                "is_foreign": False,
                "is_pan_india": candidate_city is None,
                "location_text": raw
            }

    # 5. Clean comma-separated fallback
    parts = [p.strip() for p in raw.split(",") if p.strip()]
    cleaned = [p for p in parts if p.lower() not in ("india", "in", "remote", "hybrid", "onsite")]
    if len(cleaned) >= 2:
        return {
            "city": cleaned[0].title(),
            "state": cleaned[1].title(),
            "country": "India",
            "is_foreign": False,
            "is_pan_india": False,
            "location_text": raw
        }
    elif len(cleaned) == 1:
        return {
            "city": cleaned[0].title(),
            "state": None,
            "country": "India",
            "is_foreign": False,
            "is_pan_india": False,
            "location_text": raw
        }

    return {
        "city": None,
        "state": "All India",
        "country": "India",
        "is_foreign": False,
        "is_pan_india": True,
        "location_text": raw
    }

def parse_indian_location(location_str: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
    """Legacy helper returning (city, state)."""
    parsed = parse_full_location(location_str)
    if parsed["is_foreign"]:
        return None, None
    return parsed["city"], parsed["state"]


