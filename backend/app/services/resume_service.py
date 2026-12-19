import io
import json
import os
import re
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from docx import Document as DocxDocument
from fastapi import HTTPException, UploadFile
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.encryption import sha256_hex
from app.core.logging import logger
from app.models.resume import CandidateProfile, Resume
from app.models.user import User
from app.schemas.resume import (
    CandidateProfileResponse,
    CandidateProfileUpdate,
    EducationEntry,
    ExperienceEntry,
    ExtractedResumeData,
    JobPreferences,
    ProjectEntry,
    ResumeResponse,
    SkillsData,
)

ALLOWED_CONTENT_TYPES = {
    "application/pdf": ".pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "text/plain": ".txt",
}

KNOWN_LANGUAGES = [
    "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "Go", "Rust",
    "Kotlin", "Swift", "Ruby", "PHP", "SQL", "R", "Scala", "Dart", "HTML", "CSS",
]
KNOWN_FRAMEWORKS = [
    "React", "Next.js", "Angular", "Vue", "Node.js", "Express", "FastAPI",
    "Django", "Flask", "Spring Boot", "Tailwind CSS", "PyTorch", "TensorFlow",
    "Scikit-learn", "Pandas", "NumPy", "LangChain", "Flutter", "React Native",
]
KNOWN_TOOLS = [
    "Git", "Docker", "Kubernetes", "AWS", "GCP", "Azure", "PostgreSQL", "MySQL",
    "MongoDB", "Redis", "SQLite", "Linux", "Figma", "Postman", "Power BI",
    "Tableau", "Excel", "Jira", "CI/CD", "GitHub Actions", "REST API", "GraphQL",
]
KNOWN_TECH_SKILLS = [
    "Machine Learning", "Deep Learning", "NLP", "Computer Vision", "Data Analysis",
    "Data Science", "System Design", "Microservices", "Agile", "Unit Testing",
    "Backend Development", "Frontend Development", "Full Stack", "Cloud Computing",
]

INDIAN_CITIES = [
    ("Bengaluru", "Karnataka"), ("Bangalore", "Karnataka"),
    ("Hyderabad", "Telangana"), ("Pune", "Maharashtra"),
    ("Mumbai", "Maharashtra"), ("Chennai", "Tamil Nadu"),
    ("Delhi", "Delhi"), ("Gurugram", "Haryana"), ("Gurgaon", "Haryana"),
    ("Noida", "Uttar Pradesh"), ("Kolkata", "West Bengal"),
    ("Ahmedabad", "Gujarat"), ("Jaipur", "Rajasthan"),
    ("Kochi", "Kerala"), ("Coimbatore", "Tamil Nadu"),
    ("Chandigarh", "Chandigarh"), ("Indore", "Madhya Pradesh"),
]


class ResumeParsingService:
    @staticmethod
    def extract_text_from_bytes(content: bytes, ext: str) -> str:
        ext = ext.lower()
        if ext == ".pdf":
            try:
                reader = PdfReader(io.BytesIO(content))
                pages = [page.extract_text() or "" for page in reader.pages]
                text = "\n".join(pages).strip()
                return text
            except Exception as exc:
                logger.error(f"PDF text extraction failed: {exc}")
                raise HTTPException(status_code=400, detail="Could not read PDF file. Ensure it is a valid, non-corrupted PDF.")
        elif ext == ".docx":
            try:
                doc = DocxDocument(io.BytesIO(content))
                parts: List[str] = [p.text for p in doc.paragraphs if p.text.strip()]
                for table in doc.tables:
                    for row in table.rows:
                        row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                        if row_text:
                            parts.append(row_text)
                return "\n".join(parts).strip()
            except Exception as exc:
                logger.error(f"DOCX text extraction failed: {exc}")
                raise HTTPException(status_code=400, detail="Could not read DOCX file. Ensure it is a valid Word document.")
        elif ext == ".txt":
            try:
                return content.decode("utf-8", errors="replace").strip()
            except Exception as exc:
                logger.error(f"TXT text extraction failed: {exc}")
                raise HTTPException(status_code=400, detail="Could not read TXT file.")
        raise HTTPException(status_code=400, detail="Unsupported file format. Only PDF, DOCX, and TXT are allowed.")

    @staticmethod
    def parse_resume_text(raw_text: str) -> ExtractedResumeData:
        if not raw_text or not raw_text.strip():
            return ExtractedResumeData(extraction_method="empty")

        if settings.GEMINI_API_KEY:
            ai_parsed = ResumeParsingService._try_ai_parse(raw_text)
            if ai_parsed is not None:
                return ai_parsed

        return ResumeParsingService._deterministic_parse(raw_text)

    @staticmethod
    def _try_ai_parse(raw_text: str) -> Optional[ExtractedResumeData]:
        try:
            from google import genai
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            prompt = (
                "Extract structured candidate information from the resume text below.\n"
                "STRICT RULE: Extract ONLY facts explicitly present in the resume text. "
                "NEVER invent, guess, or infer missing skills, education, certifications, or experience.\n"
                "Return valid JSON matching this schema:\n"
                "{\n"
                '  "full_name": string|null,\n'
                '  "email": string|null,\n'
                '  "phone": string|null,\n'
                '  "location_city": string|null,\n'
                '  "location_state": string|null,\n'
                '  "linkedin_url": string|null,\n'
                '  "github_url": string|null,\n'
                '  "portfolio_url": string|null,\n'
                '  "education": [{"degree": str, "field_of_study": str|null, "institution": str, "graduation_year": str|null}],\n'
                '  "skills": {"languages": [str], "frameworks": [str], "tools": [str], "technical_skills": [str]},\n'
                '  "experience": [{"title": str, "company": str, "duration": str|null, "type": "work"|"internship", "description": str|null}],\n'
                '  "projects": [{"name": str, "description": str|null, "tech_stack": [str], "url": str|null}],\n'
                '  "certifications": [str],\n'
                '  "achievements": [str],\n'
                '  "experience_years": float,\n'
                '  "experience_level": "fresher"|"internship"|"0-1"|"1-3"|"3-5"|"5-10"|"10+"\n'
                "}\n\n"
                f"RESUME TEXT:\n{raw_text[:15000]}"
            )
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config={"response_mime_type": "application/json", "temperature": 0.0},
            )
            payload = json.loads(response.text or "{}")
            payload["extraction_method"] = "gemini_ai"
            return ExtractedResumeData(**payload)
        except Exception as exc:
            logger.warning(f"Gemini AI resume parsing failed, falling back to deterministic parser: {exc}")
            return None

    @staticmethod
    def _match_terms(text: str, terms: List[str]) -> List[str]:
        found: List[str] = []
        for term in terms:
            escaped = re.escape(term)
            pattern = rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])"
            if re.search(pattern, text, flags=re.IGNORECASE):
                found.append(term)
        return found

    @staticmethod
    def _split_sections(raw_text: str) -> Dict[str, List[str]]:
        headers = {
            "education": re.compile(r"^(education|academic\s+background|qualifications)\b", re.I),
            "skills": re.compile(r"^(skills|technical\s+skills|core\s+competencies|tech\s+stack)\b", re.I),
            "experience": re.compile(r"^(experience|work\s+experience|employment|internships?|professional\s+experience)\b", re.I),
            "projects": re.compile(r"^(projects|personal\s+projects|academic\s+projects)\b", re.I),
            "certifications": re.compile(r"^(certifications?|licenses?)\b", re.I),
            "achievements": re.compile(r"^(achievements?|awards?|honors?)\b", re.I),
        }
        sections: Dict[str, List[str]] = {k: [] for k in headers}
        current: Optional[str] = None
        for line in raw_text.splitlines():
            clean = line.strip()
            if not clean:
                continue
            matched_header = None
            if len(clean) <= 45:
                for key, regex in headers.items():
                    if regex.match(clean.rstrip(":")):
                        matched_header = key
                        break
            if matched_header:
                current = matched_header
                continue
            if current:
                sections[current].append(clean)
        return sections

    @staticmethod
    def _deterministic_parse(raw_text: str) -> ExtractedResumeData:
        lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]

        email_match = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", raw_text)
        phone_match = re.search(r"(?:\+?91[-\s]?)?[6-9]\d{9}\b|\+\d{1,3}[-\s]?\d{7,12}", raw_text)
        linkedin_match = re.search(r"https?://(?:www\.)?linkedin\.com/in/[A-Za-z0-9_-]+/?", raw_text, re.I)
        github_match = re.search(r"https?://(?:www\.)?github\.com/[A-Za-z0-9_-]+/?", raw_text, re.I)

        full_name: Optional[str] = None
        for line in lines[:5]:
            if "@" in line or "http" in line.lower() or re.search(r"\d{5,}", line):
                continue
            if 2 <= len(line.split()) <= 4 and len(line) <= 50:
                full_name = line
                break

        city_found: Optional[str] = None
        state_found: Optional[str] = None
        for city, state in INDIAN_CITIES:
            if re.search(rf"\b{re.escape(city)}\b", raw_text, re.I):
                city_found = "Bengaluru" if city.lower() == "bangalore" else ("Gurugram" if city.lower() == "gurgaon" else city)
                state_found = state
                break

        sections = ResumeParsingService._split_sections(raw_text)

        # Education extraction
        education: List[EducationEntry] = []
        degree_regex = re.compile(r"\b(B\.?Tech|B\.?E\.?|M\.?Tech|M\.?E\.?|BCA|MCA|B\.?Sc|M\.?Sc|MBA|Ph\.?D|Bachelor|Master|Diploma)\b", re.I)
        year_regex = re.compile(r"\b(20\d{2}|19\d{2})\b")
        for line in sections["education"]:
            if degree_regex.search(line) or re.search(r"(university|institute|college|iit|nit|iiit|school)", line, re.I):
                yr = year_regex.findall(line)
                education.append(
                    EducationEntry(
                        degree=line[:120],
                        institution=line[:120],
                        graduation_year=yr[-1] if yr else None,
                    )
                )

        # Skills extraction
        skills = SkillsData(
            languages=ResumeParsingService._match_terms(raw_text, KNOWN_LANGUAGES),
            frameworks=ResumeParsingService._match_terms(raw_text, KNOWN_FRAMEWORKS),
            tools=ResumeParsingService._match_terms(raw_text, KNOWN_TOOLS),
            technical_skills=ResumeParsingService._match_terms(raw_text, KNOWN_TECH_SKILLS),
        )

        # Experience extraction
        experience: List[ExperienceEntry] = []
        for line in sections["experience"][:12]:
            if len(line) < 4:
                continue
            is_intern = bool(re.search(r"\bintern(ship)?\b", line, re.I))
            if "|" in line or " - " in line or " at " in line.lower() or is_intern:
                experience.append(
                    ExperienceEntry(
                        title=line[:100],
                        company="",
                        type="internship" if is_intern else "work",
                        description=line,
                    )
                )

        # Projects extraction
        projects: List[ProjectEntry] = []
        for line in sections["projects"][:10]:
            if len(line) >= 5:
                tech = ResumeParsingService._match_terms(
                    line, KNOWN_LANGUAGES + KNOWN_FRAMEWORKS + KNOWN_TOOLS
                )
                projects.append(ProjectEntry(name=line[:100], description=line, tech_stack=tech))

        certifications = [ln[:150] for ln in sections["certifications"][:10] if len(ln) >= 4]
        achievements = [ln[:150] for ln in sections["achievements"][:10] if len(ln) >= 4]

        # Experience years heuristic (explicit "X years" mention, never inflated)
        years_matches = re.findall(r"(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s*(?:of\s+experience)?", raw_text, re.I)
        exp_years = max((float(y) for y in years_matches), default=0.0)
        if exp_years == 0.0:
            if any(e.type == "internship" for e in experience):
                exp_level = "internship"
            else:
                exp_level = "fresher"
        elif exp_years < 1:
            exp_level = "0-1"
        elif exp_years < 3:
            exp_level = "1-3"
        elif exp_years < 5:
            exp_level = "3-5"
        elif exp_years < 10:
            exp_level = "5-10"
        else:
            exp_level = "10+"

        return ExtractedResumeData(
            full_name=full_name,
            email=email_match.group(0) if email_match else None,
            phone=phone_match.group(0) if phone_match else None,
            location_city=city_found,
            location_state=state_found,
            linkedin_url=linkedin_match.group(0) if linkedin_match else None,
            github_url=github_match.group(0) if github_match else None,
            education=education[:5],
            skills=skills,
            experience=experience[:8],
            projects=projects[:6],
            certifications=certifications,
            achievements=achievements,
            experience_years=exp_years,
            experience_level=exp_level,
            extraction_method="deterministic",
        )


class ResumeUploadService:
    @staticmethod
    def validate_and_read(file: UploadFile, content: bytes) -> Tuple[str, str]:
        filename = file.filename or "resume"
        ext = os.path.splitext(filename)[1].lower()
        content_type = file.content_type or ""

        if ext not in (".pdf", ".docx", ".txt") and content_type not in ALLOWED_CONTENT_TYPES:
            raise HTTPException(status_code=400, detail="Only PDF, DOCX, and TXT resumes are supported.")

        if not ext:
            ext = ALLOWED_CONTENT_TYPES[content_type]

        max_bytes = settings.MAX_RESUME_SIZE_MB * 1024 * 1024
        if len(content) == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=400,
                detail=f"Resume exceeds maximum size of {settings.MAX_RESUME_SIZE_MB} MB.",
            )

        # Magic-byte validation
        if ext == ".pdf" and not content.startswith(b"%PDF-"):
            raise HTTPException(status_code=400, detail="Invalid PDF signature.")
        if ext == ".docx" and not content.startswith(b"PK\x03\x04"):
            raise HTTPException(status_code=400, detail="Invalid DOCX signature.")

        resolved_ct = (
            "application/pdf"
            if ext == ".pdf"
            else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            if ext == ".docx"
            else "text/plain"
        )
        return ext, resolved_ct

    @staticmethod
    async def upload_and_parse(db: Session, user: User, file: UploadFile) -> Resume:
        content = await file.read()
        ext, content_type = ResumeUploadService.validate_and_read(file, content)
        file_hash = sha256_hex(content)

        # Deduplicate: if exact same resume hash already exists for this user, reuse & activate it
        existing_same = (
            db.query(Resume)
            .filter(Resume.user_id == user.id, Resume.file_hash == file_hash)
            .first()
        )
        if existing_same:
            db.query(Resume).filter(Resume.user_id == user.id, Resume.is_active == True).update({"is_active": False})
            existing_same.is_active = True
            CandidateProfileService.apply_resume_to_profile(db, user, existing_same, commit=False)
            db.commit()
            db.refresh(existing_same)
            return existing_same

        raw_text = ResumeParsingService.extract_text_from_bytes(content, ext)
        if not raw_text or len(raw_text.strip()) < 20:
            if ext == ".pdf":
                raise HTTPException(
                    status_code=400,
                    detail="No selectable text could be extracted from this PDF (it may be scanned or image-only). Please upload a text-based PDF, DOCX, or TXT resume.",
                )
            raise HTTPException(
                status_code=400,
                detail="The uploaded resume appears to be empty. Please upload a valid resume with text content.",
            )
        extracted = ResumeParsingService.parse_resume_text(raw_text)

        user_dir = os.path.join(settings.RESUME_UPLOAD_DIR, str(user.id))
        os.makedirs(user_dir, exist_ok=True)
        resume_id = str(uuid.uuid4())
        safe_name = os.path.basename(file.filename or f"resume{ext}")
        storage_path = os.path.join(user_dir, f"{resume_id}{ext}")

        with open(storage_path, "wb") as f:
            f.write(content)

        existing_count = db.query(Resume).filter(Resume.user_id == user.id).count()
        db.query(Resume).filter(Resume.user_id == user.id, Resume.is_active == True).update({"is_active": False})

        resume = Resume(
            id=resume_id,
            user_id=user.id,
            filename=safe_name,
            content_type=content_type,
            file_size_bytes=len(content),
            storage_path=storage_path,
            file_hash=file_hash,
            version=existing_count + 1,
            raw_text=raw_text,
            extracted_data=extracted.model_dump_json(),
            review_status="pending_review",
            is_active=True,
        )
        db.add(resume)

        # Pre-populate or update CandidateProfile from the newly uploaded resume (provisional until confirmed)
        CandidateProfileService.apply_resume_to_profile(db, user, resume, extracted=extracted, commit=False)

        db.commit()
        db.refresh(resume)
        return resume

    @staticmethod
    def to_response(resume: Resume) -> ResumeResponse:
        parsed: Optional[ExtractedResumeData] = None
        if resume.extracted_data:
            try:
                parsed = ExtractedResumeData(**json.loads(resume.extracted_data))
            except Exception:
                parsed = None
        return ResumeResponse(
            id=resume.id,
            user_id=resume.user_id,
            filename=resume.filename,
            content_type=resume.content_type,
            file_size_bytes=resume.file_size_bytes,
            file_hash=resume.file_hash,
            version=resume.version,
            review_status=resume.review_status,
            is_active=resume.is_active,
            extracted_data=parsed,
            created_at=resume.created_at,
            updated_at=resume.updated_at,
        )

    @staticmethod
    def delete_resume(db: Session, user: User, resume_id: str) -> None:
        resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == user.id).first()
        if not resume:
            raise HTTPException(status_code=404, detail="Resume not found.")

        if resume.storage_path and os.path.exists(resume.storage_path):
            try:
                os.remove(resume.storage_path)
            except OSError as exc:
                logger.warning(f"Failed to remove resume file {resume.storage_path}: {exc}")

        was_active = resume.is_active
        db.delete(resume)
        db.flush()

        if was_active:
            next_resume = (
                db.query(Resume)
                .filter(Resume.user_id == user.id)
                .order_by(Resume.version.desc())
                .first()
            )
            profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == user.id).first()
            if next_resume:
                next_resume.is_active = True
                if profile:
                    profile.active_resume_id = next_resume.id
            elif profile:
                profile.active_resume_id = None

        db.commit()


class CandidateProfileService:
    @staticmethod
    def apply_resume_to_profile(
        db: Session,
        user: User,
        resume: Resume,
        extracted: Optional[ExtractedResumeData] = None,
        commit: bool = True,
    ) -> CandidateProfile:
        if extracted is None:
            if resume.extracted_data:
                try:
                    extracted = ExtractedResumeData(**json.loads(resume.extracted_data))
                except Exception:
                    extracted = ExtractedResumeData()
            else:
                extracted = ExtractedResumeData()

        profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == user.id).first()
        if not profile:
            profile = CandidateProfile(user_id=user.id)
            db.add(profile)

        profile.active_resume_id = resume.id
        profile.full_name = extracted.full_name or profile.full_name or user.name
        profile.email = extracted.email or profile.email or user.email
        profile.phone = extracted.phone
        profile.location_city = extracted.location_city
        profile.location_state = extracted.location_state
        profile.linkedin_url = extracted.linkedin_url
        profile.github_url = extracted.github_url
        profile.portfolio_url = extracted.portfolio_url
        profile.education_json = json.dumps([e.model_dump() for e in extracted.education])
        profile.skills_json = extracted.skills.model_dump_json()
        profile.experience_json = json.dumps([e.model_dump() for e in extracted.experience])
        profile.projects_json = json.dumps([p.model_dump() for p in extracted.projects])
        profile.certifications_json = json.dumps(extracted.certifications)
        profile.achievements_json = json.dumps(extracted.achievements)
        profile.experience_years = extracted.experience_years
        profile.experience_level = extracted.experience_level
        profile.is_confirmed = resume.review_status == "confirmed"

        # Sync User.skills with extracted technical skills
        all_skills = list(
            dict.fromkeys(
                extracted.skills.languages
                + extracted.skills.frameworks
                + extracted.skills.tools
                + extracted.skills.technical_skills
            )
        )
        if all_skills:
            setattr(user, "skills", json.dumps(all_skills))

        if commit:
            db.commit()
            db.refresh(profile)
        return profile

    @staticmethod
    def get_or_create_profile(db: Session, user: User) -> CandidateProfile:
        profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == user.id).first()
        if not profile:
            profile = CandidateProfile(
                user_id=user.id,
                full_name=user.name,
                email=user.email,
                skills_json=SkillsData().model_dump_json(),
                preferences_json=JobPreferences().model_dump_json(),
                is_confirmed=False,
            )
            db.add(profile)
            db.commit()
            db.refresh(profile)
        return profile

    @staticmethod
    def update_and_confirm(db: Session, user: User, payload: CandidateProfileUpdate) -> CandidateProfile:
        profile = CandidateProfileService.get_or_create_profile(db, user)

        if payload.active_resume_id:
            resume = db.query(Resume).filter(Resume.id == payload.active_resume_id, Resume.user_id == user.id).first()
            if not resume:
                raise HTTPException(status_code=404, detail="Selected resume not found.")
            db.query(Resume).filter(Resume.user_id == user.id).update({"is_active": False})
            resume.is_active = True
            if payload.confirm_profile:
                resume.review_status = "confirmed"
            profile.active_resume_id = resume.id

        profile.full_name = payload.full_name
        profile.email = payload.email
        profile.phone = payload.phone
        profile.location_city = payload.location_city
        profile.location_state = payload.location_state
        profile.linkedin_url = payload.linkedin_url
        profile.github_url = payload.github_url
        profile.portfolio_url = payload.portfolio_url

        profile.education_json = json.dumps([e.model_dump() for e in payload.education])
        profile.skills_json = payload.skills.model_dump_json()
        profile.experience_json = json.dumps([e.model_dump() for e in payload.experience])
        profile.projects_json = json.dumps([p.model_dump() for p in payload.projects])
        profile.certifications_json = json.dumps(payload.certifications)
        profile.achievements_json = json.dumps(payload.achievements)
        profile.experience_years = payload.experience_years
        profile.experience_level = payload.experience_level

        if payload.preferences is not None:
            profile.preferences_json = payload.preferences.model_dump_json()
            if payload.preferences.target_roles:
                setattr(user, "preferred_roles", ", ".join(payload.preferences.target_roles))
            if payload.preferences.preferred_cities:
                setattr(user, "preferred_cities", ", ".join(payload.preferences.preferred_cities))

        # Keep User.skills synced with confirmed technical skills
        all_skills = list(
            dict.fromkeys(
                payload.skills.languages
                + payload.skills.frameworks
                + payload.skills.tools
                + payload.skills.technical_skills
            )
        )
        setattr(user, "skills", json.dumps(all_skills))

        if payload.confirm_profile:
            profile.is_confirmed = True
            profile.confirmed_at = datetime.utcnow()
            if profile.active_resume_id:
                db.query(Resume).filter(
                    Resume.id == profile.active_resume_id, Resume.user_id == user.id
                ).update({"review_status": "confirmed"})

        db.commit()
        db.refresh(profile)
        return profile

    @staticmethod
    def delete_profile_and_resumes(db: Session, user: User) -> None:
        resumes = db.query(Resume).filter(Resume.user_id == user.id).all()
        for r in resumes:
            if r.storage_path and os.path.exists(r.storage_path):
                try:
                    os.remove(r.storage_path)
                except OSError:
                    pass
            db.delete(r)
        profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == user.id).first()
        if profile:
            db.delete(profile)
        db.commit()

    @staticmethod
    def to_response(profile: CandidateProfile) -> CandidateProfileResponse:
        def _load_json(raw: Optional[str], default: Any) -> Any:
            if not raw:
                return default
            try:
                return json.loads(raw)
            except Exception:
                return default

        return CandidateProfileResponse(
            id=profile.id,
            user_id=profile.user_id,
            active_resume_id=profile.active_resume_id,
            full_name=profile.full_name,
            email=profile.email,
            phone=profile.phone,
            location_city=profile.location_city,
            location_state=profile.location_state,
            linkedin_url=profile.linkedin_url,
            github_url=profile.github_url,
            portfolio_url=profile.portfolio_url,
            education=[EducationEntry(**e) for e in _load_json(profile.education_json, [])],
            skills=SkillsData(**_load_json(profile.skills_json, {})),
            experience=[ExperienceEntry(**e) for e in _load_json(profile.experience_json, [])],
            projects=[ProjectEntry(**p) for p in _load_json(profile.projects_json, [])],
            certifications=_load_json(profile.certifications_json, []),
            achievements=_load_json(profile.achievements_json, []),
            experience_years=profile.experience_years,
            experience_level=profile.experience_level,
            preferences=JobPreferences(**_load_json(profile.preferences_json, {})),
            is_confirmed=profile.is_confirmed,
            onboarding_completed=profile.onboarding_completed,
            confirmed_at=profile.confirmed_at,
            updated_at=profile.updated_at,
        )
