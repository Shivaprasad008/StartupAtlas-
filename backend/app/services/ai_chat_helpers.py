import json
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.models.application import JobApplication
from app.models.recommendation import JobRecommendation
from app.models.resume import CandidateProfile, Resume
from app.models.user import User
from app.schemas.resume import ExtractedResumeData, JobPreferences
from app.services.resume_service import CandidateProfileService

GUIDED_SETUP_STEPS: List[Dict[str, Any]] = [
    {
        "step_key": "career_status",
        "question": "What best describes your current situation?",
        "options": [
            "Student",
            "Recent Graduate",
            "Fresher",
            "Internship Experience",
            "Working Professional",
            "Experienced Professional",
            "Career Change",
        ],
    },
    {
        "step_key": "target_roles",
        "question": "Which job roles are you interested in?",
        "options": [
            "Python Developer",
            "Data Analyst",
            "Data Scientist",
            "AI/ML Engineer",
            "Frontend Developer",
            "Full Stack Developer",
            "Business Analyst",
            "Product Roles",
            "Other",
        ],
    },
    {
        "step_key": "preferred_locations",
        "question": "Which locations do you prefer?",
        "options": [
            "Hyderabad",
            "Bengaluru",
            "Chennai",
            "Pune",
            "Delhi NCR",
            "Mumbai",
            "Remote",
            "All India",
        ],
    },
    {
        "step_key": "experience_level",
        "question": "What is your experience level?",
        "options": [
            "Fresher (0-1 yrs)",
            "Junior (1-3 yrs)",
            "Mid-Level (3-5 yrs)",
            "Senior (5+ yrs)",
        ],
    },
    {
        "step_key": "work_modes",
        "question": "Which work arrangement do you prefer?",
        "options": ["Work from Office", "Hybrid", "Remote", "No preference"],
    },
    {
        "step_key": "employment_types",
        "question": "What type of opportunity are you looking for?",
        "options": ["Full-time", "Internship", "Apprenticeship", "Contract", "Any suitable"],
    },
]


def build_resume_analysis(db: Session, user: User, resume: Optional[Resume] = None) -> Optional[Dict[str, Any]]:
    profile = CandidateProfileService.get_or_create_profile(db, user)
    if not resume and profile.active_resume_id:
        resume = db.query(Resume).filter(Resume.id == profile.active_resume_id, Resume.user_id == user.id).first()
    if not resume:
        resume = (
            db.query(Resume)
            .filter(Resume.user_id == user.id, Resume.is_active == True)
            .order_by(Resume.version.desc())
            .first()
        )
    if not resume:
        return None

    extracted: Optional[ExtractedResumeData] = None
    if resume.extracted_data:
        try:
            extracted = ExtractedResumeData.model_validate_json(resume.extracted_data)
        except Exception:
            extracted = None

    skills_list: List[str] = []
    education_list: List[str] = []
    experience_list: List[str] = []
    projects_list: List[str] = []
    certifications_list: List[str] = []

    if extracted:
        skills_list = list(
            dict.fromkeys(
                extracted.skills.languages
                + extracted.skills.frameworks
                + extracted.skills.tools
                + extracted.skills.technical_skills
            )
        )
        education_list = [
            " — ".join(p for p in [e.degree, e.field_of_study, e.institution, e.graduation_year] if p)
            for e in extracted.education
        ]
        experience_list = [
            " — ".join(p for p in [e.title, e.company, e.duration] if p)
            for e in extracted.experience
        ]
        projects_list = [
            f"{p.name}: {p.description}" if p.description else p.name
            for p in extracted.projects
        ]
        certifications_list = list(extracted.certifications)

    # Pull missing skills from top active recommendations if available
    recs = (
        db.query(JobRecommendation)
        .filter(JobRecommendation.user_id == user.id, JobRecommendation.is_active == True)
        .order_by(JobRecommendation.match_score.desc())
        .limit(8)
        .all()
    )
    missing_counts: Dict[str, int] = {}
    for r in recs:
        if r.skills_missing_required_json:
            try:
                for sk in json.loads(r.skills_missing_required_json):
                    missing_counts[sk] = missing_counts.get(sk, 0) + 1
            except Exception:
                pass
    missing_skills = [k for k, _ in sorted(missing_counts.items(), key=lambda x: -x[1])[:6]]

    strengths: List[str] = []
    if len(skills_list) >= 5:
        strengths.append(f"Solid technical stack ({len(skills_list)} extracted skills)")
    if projects_list:
        strengths.append(f"{len(projects_list)} hands-on project(s) highlighted")
    if education_list:
        strengths.append("Clear academic background detected")
    if certifications_list:
        strengths.append(f"{len(certifications_list)} certification(s) verified")
    if not strengths:
        strengths.append("Resume parsed and ready for role matching")

    suggestions: List[str] = []
    if len(skills_list) < 6:
        suggestions.append("Add more specific frameworks, tools, and databases you have used.")
    if not projects_list:
        suggestions.append("Include 2-3 technical projects with measurable outcomes and tech stack.")
    if not certifications_list:
        suggestions.append("List relevant certifications or coursework if applicable.")
    if missing_skills:
        suggestions.append(f"Consider building/highlighting in-demand skills: {', '.join(missing_skills[:4])}.")
    suggestions.append("Quantify impact with numbers (e.g., latency reduced, users served, accuracy gained).")

    ats_score = min(
        96,
        45
        + min(20, len(skills_list) * 2)
        + (10 if education_list else 0)
        + (10 if projects_list else 0)
        + (6 if experience_list else 0)
        + (5 if certifications_list else 0),
    )

    return {
        "resume_id": resume.id,
        "filename": resume.filename,
        "version": resume.version,
        "ats_score": ats_score,
        "education": education_list,
        "technical_skills": skills_list,
        "work_experience": experience_list,
        "projects": projects_list,
        "certifications": certifications_list,
        "strengths": strengths,
        "missing_skills": missing_skills,
        "suggestions": suggestions,
    }


def apply_guided_answer(db: Session, user: User, step_key: str, answer: str) -> Optional[Dict[str, Any]]:
    profile = CandidateProfileService.get_or_create_profile(db, user)
    prefs = JobPreferences()
    if profile.preferences_json:
        try:
            prefs = JobPreferences.model_validate_json(profile.preferences_json)
        except Exception:
            prefs = JobPreferences()

    clean = answer.strip()
    if clean.lower() != "skip":
        if step_key == "career_status":
            prefs.career_status = clean
        elif step_key == "target_roles":
            prefs.target_roles = [clean]
            user.preferred_roles = json.dumps([clean])
        elif step_key == "preferred_locations":
            if clean.lower() in ("all india", "anywhere in india"):
                prefs.all_india = True
                prefs.preferred_cities = []
            else:
                prefs.all_india = False
                prefs.preferred_cities = [clean]
            user.preferred_cities = json.dumps(prefs.preferred_cities)
        elif step_key == "experience_level":
            prefs.experience_level = clean
            profile.experience_level = clean
        elif step_key == "work_modes":
            prefs.work_modes = [] if clean.lower() == "no preference" else [clean]
        elif step_key == "employment_types":
            prefs.employment_types = [] if clean.lower().startswith("any") else [clean]

    profile.preferences_json = prefs.model_dump_json()

    idx = next((i for i, s in enumerate(GUIDED_SETUP_STEPS) if s["step_key"] == step_key), -1)
    if idx + 1 < len(GUIDED_SETUP_STEPS):
        next_step = GUIDED_SETUP_STEPS[idx + 1]
        db.commit()
        return {**next_step, "step_index": idx + 1, "total_steps": len(GUIDED_SETUP_STEPS)}

    profile.onboarding_completed = True
    db.commit()
    return None


def build_applications_summary(db: Session, user: User) -> List[Dict[str, Any]]:
    apps = (
        db.query(JobApplication)
        .filter(JobApplication.user_id == user.id)
        .order_by(JobApplication.updated_at.desc())
        .limit(15)
        .all()
    )
    items: List[Dict[str, Any]] = []
    for a in apps:
        derived_status = a.user_status
        if not derived_status:
            if a.sending_status == "sent":
                derived_status = "Email Sent"
            elif a.approval_status == "approved":
                derived_status = "Applied"
            else:
                derived_status = "Ready to Apply"
        items.append(
            {
                "id": a.id,
                "job_id": a.job_id,
                "company_name": a.company_name,
                "job_title": a.job_title,
                "location_text": a.location_text,
                "application_date": (a.submitted_at or a.created_at).isoformat(),
                "application_url": a.application_url,
                "email_status": a.sending_status,
                "recipient_email": a.recipient_email,
                "current_status": derived_status,
                "interview_date": a.interview_date,
                "follow_up_date": a.follow_up_date,
                "notes": a.notes,
            }
        )
    return items


def build_interview_prep(role_hint: str, skills: List[str]) -> Dict[str, Any]:
    role = role_hint or "Software / Startup Engineer"
    top_skills = ", ".join(skills[:5]) if skills else "Python, SQL, APIs, Problem Solving"
    return {
        "role": role,
        "technical_questions": [
            f"Walk me through a project where you used {skills[0] if skills else 'your core stack'} to solve a real bottleneck.",
            f"How would you design and scale a backend API or data pipeline for a fast-growing Indian startup as a {role}?",
            "Explain how you debug performance issues, handle edge cases, and write testable code.",
            "What trade-offs do you consider when choosing between SQL and NoSQL or monolith vs microservices?",
        ],
        "behavioral_questions": [
            "Tell me about a time you learned a new technology quickly under a tight deadline.",
            "Describe a disagreement in a team project and how you resolved it constructively.",
            "Why do you want to work at an early-stage or growth-stage startup?",
        ],
        "focus_areas": f"Focus on {top_skills}, live project metrics, and clear STAR-method storytelling.",
    }


def is_job_search_intent(msg: str) -> bool:
    lower = msg.lower().strip()
    search_signals = (
        "job", "jobs", "vacancy", "vacancies", "opening", "openings", "internship",
        "internships", "role", "roles", "hiring", "find ", "search ", "show me ",
        "developer", "engineer", "analyst", "scientist", "designer", "manager",
        "fresher", "remote", "hybrid", "bengaluru", "bangalore", "hyderabad",
        "pune", "mumbai", "chennai", "delhi", "gurugram", "noida", "kolkata",
    )
    return any(tok in lower for tok in search_signals)


def explain_job_from_context(msg: str, last_jobs: List[Dict[str, Any]]) -> Optional[str]:
    if not last_jobs:
        return None
    lower = msg.lower()
    chosen = last_jobs[0]
    for j in last_jobs:
        title = (j.get("title") or "").lower()
        comp = ((j.get("company") or {}).get("name") or "").lower()
        if (title and title in lower) or (comp and comp in lower):
            chosen = j
            break

    title = chosen.get("title", "Startup Role")
    comp = (chosen.get("company") or {}).get("name", "Startup")
    city = chosen.get("city") or chosen.get("location_text") or "India"
    work_mode = chosen.get("work_mode") or "Onsite"
    exp = chosen.get("experience_label") or "Entry / Mid level"
    skills = ", ".join((chosen.get("required_skills") or [])[:6]) or "Core engineering & problem solving"
    app_url = chosen.get("application_url") or "Official company careers page"

    return (
        f"**{title}** at **{comp}** ({city} • {work_mode})\n"
        f"- **Experience:** {exp}\n"
        f"- **Key Skills:** {skills}\n"
        f"- **Apply Link:** {app_url}\n\n"
        "Would you like me to prepare an application draft or interview questions for this role?"
    )


def _find_mentioned_company_context(db: Session, msg: str) -> str:
    from app.models.company import Company
    from app.models.job import Job

    lower = msg.lower()
    companies = db.query(Company).filter(Company.deleted_at.is_(None)).all()
    for comp in companies:
        if comp.name and len(comp.name) >= 3 and comp.name.lower() in lower:
            open_jobs = (
                db.query(Job)
                .filter(Job.company_id == comp.id, Job.status == "open", Job.deleted_at.is_(None))
                .count()
            )
            loc = ", ".join(p for p in [comp.city, comp.state] if p) or "India"
            return (
                f"\nMatched StartupAtlas Company Record:\n"
                f"- Name: {comp.name}\n"
                f"- Location: {loc}\n"
                f"- Stage: {comp.stage_classification or comp.company_stage or 'Startup'}\n"
                f"- Operating Status: {comp.operating_status}\n"
                f"- Website: {comp.website_url or 'N/A'}\n"
                f"- Careers URL: {comp.careers_url or 'N/A'}\n"
                f"- Open Verified Jobs: {open_jobs}\n"
                f"- Summary: {comp.short_description or 'Verified Indian startup'}\n"
            )
    return ""


def generate_conversational_reply(
    db: Session,
    user: Optional[User],
    msg: str,
    history_msgs: List[Dict[str, str]],
) -> str:
    from app.models.company import Company
    from app.models.job import Job
    from app.services.llm_provider import generate_chat_completion

    live_count = db.query(Job).filter(Job.status == "open", Job.deleted_at.is_(None)).count()
    company_count = db.query(Company).filter(Company.deleted_at.is_(None)).count()
    skills_summary = ""
    if user:
        analysis = build_resume_analysis(db, user)
        if analysis and analysis.get("technical_skills"):
            skills_summary = f"Candidate resume skills: {', '.join(analysis['technical_skills'][:12])}."

    company_ctx = _find_mentioned_company_context(db, msg)
    system_prompt = (
        "You are StartupAtlas AI Career Agent for Indian startups. Be concise and helpful. "
        f"Live DB: {live_count} open jobs across {company_count} companies. "
        f"{skills_summary}{company_ctx}"
        "Never invent fake jobs or URLs."
    )

    llm_reply = generate_chat_completion(
        system_prompt=system_prompt,
        history_msgs=history_msgs,
        user_message=msg,
        temperature=0.4,
    )
    if llm_reply:
        return llm_reply

    if company_ctx:
        return f"Here is the verified StartupAtlas record:{company_ctx}"

    return (
        f"AI model is currently offline, so I'm running in database-only mode ({live_count} live verified startup jobs). "
        "You can still search live jobs (e.g., *\"Find Python jobs in Hyderabad\"*) or upload your resume below."
    )


def compare_jobs_from_context(last_jobs: List[Dict[str, Any]]) -> str:
    if not last_jobs:
        return "Share a job search first (for example, 'Find Python jobs in Hyderabad') and I can compare the matching companies for you."
    from app.services.llm_provider import generate_chat_completion

    jobs_summary = []
    for idx, j in enumerate(last_jobs[:5], 1):
        title = j.get("title", "Role")
        comp = (j.get("company") or {}).get("name", "Startup")
        city = j.get("city") or j.get("location_text") or "India"
        mode = j.get("work_mode") or "Onsite"
        fresher = "Fresher-friendly" if j.get("fresher_eligible") else (j.get("experience_label") or "Experienced")
        skills = ", ".join((j.get("required_skills") or [])[:5]) or "Core stack"
        jobs_summary.append(f"{idx}. {comp} — {title} ({city}, {mode}, {fresher}; Skills: {skills})")

    llm_cmp = generate_chat_completion(
        system_prompt=(
            "Compare these verified StartupAtlas job opportunities concisely for a candidate. "
            "Highlight differences in role focus, work mode, experience fit, and key skills. "
            "Only reference the listed companies and roles."
        ),
        history_msgs=[],
        user_message="\n".join(jobs_summary),
        temperature=0.4,
    )
    if llm_cmp:
        return llm_cmp

    lines = ["Here is a comparison of the top opportunities from our current conversation:"]
    for idx, j in enumerate(last_jobs[:4], 1):
        title = j.get("title", "Role")
        comp = (j.get("company") or {}).get("name", "Startup")
        city = j.get("city") or j.get("location_text") or "India"
        mode = j.get("work_mode") or "Onsite"
        fresher = "Fresher-friendly" if j.get("fresher_eligible") else (j.get("experience_label") or "Experienced")
        skills = ", ".join((j.get("required_skills") or [])[:4]) or "Core stack"
        lines.append(f"{idx}. **{comp}** — *{title}* ({city}, {mode}, {fresher}) • Key skills: {skills}")
    lines.append("\nAsk me to explain any of these roles or prepare an application email for your top choice.")
    return "\n".join(lines)


def generate_dynamic_prompts(
    intent: str,
    user_msg: str,
    jobs: Optional[List[Any]] = None,
    has_resume: bool = False,
) -> List[str]:
    jobs = jobs or []
    lower = user_msg.lower()

    if intent == "greeting":
        return [
            "Find fresher Python jobs in Hyderabad",
            "Analyze my resume" if has_resume else "Show remote startup internships",
            "Which startups are hiring?",
            "Track my applications",
        ]

    if intent == "job_search":
        role_hint = "Python" if "python" in lower else "Data Analyst" if "analyst" in lower else "AI/ML" if "ai" in lower else "Software"
        has_city = any(c in lower for c in ("hyderabad", "bengaluru", "bangalore", "pune", "mumbai", "chennai", "delhi", "remote"))
        if not has_city:
            return [
                f"{role_hint} jobs in Hyderabad",
                f"{role_hint} jobs in Bengaluru",
                f"Remote {role_hint} jobs",
                f"Fresher {role_hint} internships",
            ]
        if jobs:
            return [
                "Show only fresher opportunities",
                "Which company is best?",
                "Explain the best job",
                "Prepare interview questions",
            ]
        return [
            f"Find {role_hint} jobs across India",
            f"Remote {role_hint} internships",
            "Which startups are hiring?",
        ]

    if intent == "resume":
        return [
            "Find jobs based on my resume",
            "Check my ATS compatibility",
            "Generate a cover letter",
            "Prepare an interview",
        ]

    if intent == "applications":
        return [
            "Prepare a follow-up email",
            "Find similar startup roles",
            "Prepare interview questions",
        ]

    if intent == "interview":
        return [
            "Find jobs based on my resume",
            "Check my skill gaps",
            "Track my applications",
        ]

    return [
        "Find fresher jobs in Bengaluru",
        "Analyze my resume",
        "Track my applications",
        "Prepare interview questions",
    ]
