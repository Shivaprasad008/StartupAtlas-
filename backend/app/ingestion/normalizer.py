import re
import html
from typing import List, Optional

def clean_html(raw_html: str) -> str:
    """Safely strip HTML tags and decode entities for plain text descriptions."""
    if not raw_html:
        return ""
    text = re.sub(r'<(br|p|div|li)[^>]*>', '\n', raw_html, flags=re.IGNORECASE)
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    text = re.sub(r'\n\s*\n', '\n\n', text)
    return text.strip()

def normalize_title(title: str) -> str:
    """Normalize common job titles for deduplication and grouping"""
    title = title.strip().lower()
    # Remove common prefix/suffixes like [Remote], (India), etc.
    title = re.sub(r'\[.*?\]|\(.*?\)', '', title)
    title = re.sub(r'\s+', ' ', title).strip()
    return title

def extract_skills_from_text(text: str) -> List[str]:
    """Common tech keywords extraction"""
    common_skills = [
        "Python", "Java", "Go", "Golang", "Rust", "C++", "C#", "JavaScript", "TypeScript",
        "React", "React.js", "Next.js", "Node.js", "Vue", "Angular", "Django", "FastAPI",
        "Spring Boot", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Kafka", "Docker",
        "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "PyTorch", "TensorFlow", "NLP",
        "LLMs", "GraphQL", "REST APIs", "Microservices", "Linux", "Git", "Figma"
    ]
    found = []
    text_lower = text.lower()
    for s in common_skills:
        pattern = r'\b' + re.escape(s.lower()) + r'\b'
        if re.search(pattern, text_lower):
            found.append(s)
    return found
