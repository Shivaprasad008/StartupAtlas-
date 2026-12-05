import json
import re
from typing import List, Optional, Tuple
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.logging import logger
from app.models.ai_chat import AIChatMessage, AIConversation, AIConversationAttachment
from app.models.job import Job
from app.models.recommendation import JobRecommendation
from app.models.resume import CandidateProfile, Resume
from app.models.user import User
from app.schemas.ai import (
    AIChatMessageItem,
    AIChatResponse,
    AIConversationAttachmentItem,
    AIConversationDetail,
    AIConversationSummary,
    AISearchResponse,
    OnboardingAnswerRequest,
    OnboardingQuestion,
    OnboardingStateResponse,
    ParsedSearchFilters,
)
from app.schemas.resume import JobPreferences
from app.services.ai_chat_helpers import (
    GUIDED_SETUP_STEPS,
    apply_guided_answer,
    build_applications_summary,
    build_interview_prep,
    build_resume_analysis,
    compare_jobs_from_context,
    explain_job_from_context,
    generate_conversational_reply,
    generate_dynamic_prompts,
    is_job_search_intent,
)
from app.services.job_service import JobService
from app.services.resume_service import CandidateProfileService, ResumeUploadService

ROLE_EXAMPLES = [
    "Python Developer",
    "Software Developer",
    "Frontend Developer",
    "Backend Developer",
    "Data Analyst",
    "AI/ML Engineer",
    "Product Analyst",
    "HR Executive",
    "Business Development Executive",
    "Any suitable fresher role",
]

INDIAN_LOCATIONS = [
    ("bengaluru", "Bengaluru", None),
    ("bangalore", "Bengaluru", None),
    ("hyderabad", "Hyderabad", None),
    ("pune", "Pune", None),
    ("mumbai", "Mumbai", None),
    ("chennai", "Chennai", None),
    ("delhi ncr", "Delhi NCR", None),
    ("delhi", "Delhi", None),
    ("gurugram", "Gurugram", None),
    ("gurgaon", "Gurugram", None),
    ("noida", "Noida", None),
    ("kolkata", "Kolkata", None),
    ("ahmedabad", "Ahmedabad", None),
    ("karnataka", None, "Karnataka"),
    ("telangana", None, "Telangana"),
    ("maharashtra", None, "Maharashtra"),
    ("tamil nadu", None, "Tamil Nadu"),
]


class AIConversationService:
    @staticmethod
    def get_onboarding_state(db: Session, user: User) -> OnboardingStateResponse:
        profile = CandidateProfileService.get_or_create_profile(db, user)
        prefs_dict = {}
        if profile.preferences_json:
            try:
                prefs_dict = json.loads(profile.preferences_json)
            except Exception:
                prefs_dict = {}
        prefs = JobPreferences(**prefs_dict)

        missing: List[OnboardingQuestion] = []

        if not prefs.target_roles:
            missing.append(
                OnboardingQuestion(
                    id="target_roles",
                    question="What role are you looking for?",
                    options=ROLE_EXAMPLES,
                    allow_custom=True,
                    multi_select=True,
                )
            )

        if not prefs.all_india and not prefs.preferred_cities and not prefs.preferred_states:
            prefill_city = [profile.location_city] if profile.location_city else []
            missing.append(
                OnboardingQuestion(
                    id="preferred_locations",
                    question="Where would you like to work?",
                    options=["All India", "Bengaluru", "Hyderabad", "Pune", "Mumbai", "Delhi NCR", "Chennai"],
                    allow_custom=True,
                    multi_select=True,
                    prefilled_value=prefill_city,
                )
            )

        if not profile.experience_level or not profile.onboarding_completed:
            missing.append(
                OnboardingQuestion(
                    id="experience_level",
                    question="What is your experience level?",
                    options=["Fresher", "Internship experience", "0–1 years", "1–3 years", "3–5 years", "5–10 years", "10+ years"],
                    allow_custom=False,
                    multi_select=False,
                    prefilled_value=profile.experience_level or "fresher",
                )
            )

        if not prefs.work_modes:
            missing.append(
                OnboardingQuestion(
                    id="work_modes",
                    question="Which work arrangement do you prefer?",
                    options=["Work from office", "Hybrid", "Remote", "All modes"],
                    allow_custom=False,
                    multi_select=True,
                )
            )

        if not prefs.employment_types:
            missing.append(
                OnboardingQuestion(
                    id="employment_types",
                    question="What employment type are you seeking?",
                    options=["Full-time", "Internship", "Apprenticeship", "Contract", "Part-time", "Any suitable opportunity"],
                    allow_custom=False,
                    multi_select=True,
                )
            )

        return OnboardingStateResponse(
            onboarding_completed=profile.onboarding_completed and len(missing) == 0,
            profile_confirmed=profile.is_confirmed,
            missing_questions=missing,
            current_preferences=prefs,
        )

    @staticmethod
    def save_onboarding_answers(
        db: Session, user: User, payload: OnboardingAnswerRequest
    ) -> OnboardingStateResponse:
        profile = CandidateProfileService.get_or_create_profile(db, user)
        prefs_dict = {}
        if profile.preferences_json:
            try:
                prefs_dict = json.loads(profile.preferences_json)
            except Exception:
                prefs_dict = {}
        prefs = JobPreferences(**prefs_dict)

        if payload.target_roles is not None:
            prefs.target_roles = payload.target_roles
            setattr(user, "preferred_roles", ", ".join(payload.target_roles))
        if payload.preferred_cities is not None:
            prefs.preferred_cities = payload.preferred_cities
            setattr(user, "preferred_cities", ", ".join(payload.preferred_cities))
        if payload.preferred_states is not None:
            prefs.preferred_states = payload.preferred_states
        if payload.all_india is not None:
            prefs.all_india = payload.all_india
        if payload.work_modes is not None:
            prefs.work_modes = payload.work_modes
        if payload.employment_types is not None:
            prefs.employment_types = payload.employment_types
        if payload.experience_level is not None:
            norm = payload.experience_level.lower().strip()
            mapping = {
                "fresher": "fresher",
                "internship experience": "internship",
                "0–1 years": "0-1",
                "0-1 years": "0-1",
                "1–3 years": "1-3",
                "1-3 years": "1-3",
                "3–5 years": "3-5",
                "3-5 years": "3-5",
                "5–10 years": "5-10",
                "5-10 years": "5-10",
                "10+ years": "10+",
            }
            profile.experience_level = mapping.get(norm, payload.experience_level)

        profile.preferences_json = prefs.model_dump_json()
        if payload.mark_completed:
            profile.onboarding_completed = True

        db.commit()
        return AIConversationService.get_onboarding_state(db, user)


class JobSearchAgent:
    @staticmethod
    def parse_natural_query(query: str) -> ParsedSearchFilters:
        q_lower = query.lower().strip()

        if settings.GEMINI_API_KEY:
            ai_filters = JobSearchAgent._try_ai_parse_query(query)
            if ai_filters is not None:
                return ai_filters

        city: Optional[str] = None
        state: Optional[str] = None
        all_india = bool(re.search(r"\b(across\s+india|all\s+india|pan\s+india)\b", q_lower))
        for token, c_val, s_val in INDIAN_LOCATIONS:
            if re.search(rf"\b{re.escape(token)}\b", q_lower):
                if c_val:
                    city = c_val
                if s_val:
                    state = s_val
                break

        fresher_only = bool(
            re.search(r"\b(fresher|freshers|fresh\s+graduates?|entry[\s-]level|0[\s–-]+1|0[\s–-]+2)\b", q_lower)
        )
        exp_max: Optional[int] = None
        exp_match = re.search(r"0[\s–-]+(\d+)\s*(?:years?|yrs?)", q_lower)
        if exp_match:
            exp_max = int(exp_match.group(1))

        work_mode: Optional[str] = None
        if re.search(r"\b(work\s+from\s+office|office|onsite|on-site)\b", q_lower):
            work_mode = "onsite"
        elif re.search(r"\bremote\b", q_lower):
            work_mode = "remote"
        elif re.search(r"\bhybrid\b", q_lower):
            work_mode = "hybrid"

        employment_type: Optional[str] = None
        if re.search(r"\bintern(ship|ships)?\b", q_lower):
            employment_type = "internship"
        elif re.search(r"\bapprentice(ship)?\b", q_lower):
            employment_type = "apprenticeship"
        elif re.search(r"\bfull[\s-]time\b", q_lower):
            employment_type = "full-time"
        elif re.search(r"\bcontract\b", q_lower):
            employment_type = "contract"
        elif re.search(r"\bpart[\s-]time\b", q_lower):
            employment_type = "part-time"

        use_resume_matching = bool(
            re.search(r"\b(my\s+resume|my\s+skills|my\s+projects|matching\s+my|based\s+on\s+my)\b", q_lower)
        )

        # Extract meaningful role/skill keywords by stripping boilerplate stop-words
        stop_words = {
            "find", "me", "jobs", "job", "vacancies", "openings", "opportunities", "roles",
            "in", "across", "india", "for", "with", "of", "the", "a", "an", "and", "or",
            "matching", "my", "resume", "skills", "projects", "based", "on", "only",
            "fresher", "freshers", "fresh", "graduate", "graduates", "office", "onsite",
            "remote", "hybrid", "hiring", "startups", "startup", "experience", "years", "yrs",
            "all", "work", "from", "show", "get", "search",
        }
        tokens = re.findall(r"[A-Za-z0-9+#./-]+", query)
        keywords: List[str] = []
        for t in tokens:
            tl = t.lower()
            if tl in stop_words or tl.isdigit() or re.match(r"^\d+[-–]\d+$", tl):
                continue
            if city and tl == city.lower():
                continue
            if state and tl == state.lower():
                continue
            keywords.append(t)

        return ParsedSearchFilters(
            keywords=keywords[:6],
            city=city,
            state=state,
            all_india=all_india,
            fresher_only=fresher_only,
            experience_max=exp_max,
            work_mode=work_mode,
            employment_type=employment_type,
            use_resume_matching=use_resume_matching,
        )

    @staticmethod
    def _try_ai_parse_query(query: str) -> Optional[ParsedSearchFilters]:
        try:
            from google import genai
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            prompt = (
                "Convert this Indian startup job search request into structured JSON filters.\n"
                'Schema: {"keywords": [str], "city": str|null, "state": str|null, "all_india": bool, '
                '"fresher_only": bool, "experience_max": int|null, "work_mode": "onsite"|"hybrid"|"remote"|null, '
                '"employment_type": "full-time"|"internship"|"apprenticeship"|"contract"|"part-time"|null, '
                '"use_resume_matching": bool}\n'
                f"Query: {query}"
            )
            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config={"response_mime_type": "application/json", "temperature": 0.0},
            )
            return ParsedSearchFilters(**json.loads(resp.text or "{}"))
        except Exception as exc:
            logger.warning(f"AI search parse fallback: {exc}")
            return None

    @staticmethod
    def search(
        db: Session,
        user: Optional[User],
        query: str,
        only_resume_matches: bool = False,
        limit: int = 12,
    ) -> AISearchResponse:
        filters = JobSearchAgent.parse_natural_query(query)
        use_resume = only_resume_matches or filters.use_resume_matching

        q = (
            db.query(Job)
            .options(joinedload(Job.company))
            .filter(
                Job.deleted_at.is_(None),
                Job.status == "open",
                Job.lifecycle_status.notin_(["expired", "source_unavailable"]),
            )
        )

        if filters.city and not filters.all_india:
            q = q.filter(Job.city.ilike(f"%{filters.city}%"))
        if filters.state and not filters.all_india:
            q = q.filter(Job.state.ilike(f"%{filters.state}%"))
        if filters.fresher_only:
            q = q.filter(Job.fresher_eligible == True)
        if filters.experience_max is not None:
            q = q.filter(or_(Job.experience_min.is_(None), Job.experience_min <= filters.experience_max))
        if filters.work_mode:
            q = q.filter(Job.work_mode.ilike(f"%{filters.work_mode}%"))
        if filters.employment_type:
            q = q.filter(Job.employment_type.ilike(f"%{filters.employment_type}%"))

        search_terms = list(filters.keywords)
        if use_resume and user:
            profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == user.id).first()
            if profile and profile.skills_json:
                try:
                    sk = json.loads(profile.skills_json)
                    resume_terms = (
                        sk.get("languages", [])
                        + sk.get("frameworks", [])
                        + sk.get("tools", [])
                    )[:5]
                    for rt in resume_terms:
                        if rt not in search_terms:
                            search_terms.append(rt)
                except Exception:
                    pass

        if search_terms:
            term_clauses = []
            for kw in search_terms[:6]:
                like_kw = f"%{kw}%"
                term_clauses.append(Job.title.ilike(like_kw))
                term_clauses.append(Job.required_skills.ilike(like_kw))
                term_clauses.append(Job.description.ilike(like_kw))
            q = q.filter(or_(*term_clauses))

        total_found = q.count()
        jobs = q.order_by(Job.first_seen_at.desc()).limit(limit).all()
        items = [JobService.serialize_list_item(j) for j in jobs]

        fresher_count = sum(1 for j in jobs if bool(j.fresher_eligible))
        if total_found == 0:
            msg = "No live verified vacancies matched those exact filters right now. Try broadening the city or role."
            follow_up = None
        else:
            msg = f"I found {total_found} live startup vacancies matching your request."
            if fresher_count > 0:
                msg += f" {fresher_count} of the shown roles accept freshers."
            follow_up = (
                "Would you like to filter these strictly against your confirmed resume skills?"
                if not use_resume
                else None
            )

        return AISearchResponse(
            assistant_message=msg,
            follow_up_question=follow_up,
            parsed_filters=filters,
            total_found=total_found,
            jobs=items,
        )


class AIChatService:
    @staticmethod
    def reset_preferences(db: Session, user: User) -> OnboardingStateResponse:
        profile = CandidateProfileService.get_or_create_profile(db, user)
        profile.preferences_json = JobPreferences().model_dump_json()
        profile.onboarding_completed = False
        user.preferred_roles = None
        user.preferred_cities = None
        db.commit()
        return AIConversationService.get_onboarding_state(db, user)

    @staticmethod
    def create_conversation(
        db: Session,
        user: User,
        title: Optional[str] = None,
        category: Optional[str] = None,
    ) -> AIConversationSummary:
        conv = AIConversation(
            user_id=user.id,
            title=(title or "New Career Chat").strip()[:200],
            category=(category or "all").strip()[:60],
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)
        return AIConversationSummary(
            id=conv.id,
            title=conv.title,
            category=conv.category,
            is_archived=conv.is_archived,
            resume_id=conv.resume_id,
            last_message_preview=None,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
        )

    @staticmethod
    def update_conversation(
        db: Session,
        user: User,
        conv_id: str,
        title: Optional[str] = None,
        category: Optional[str] = None,
        is_archived: Optional[bool] = None,
    ) -> AIConversationSummary:
        from fastapi import HTTPException
        conv = (
            db.query(AIConversation)
            .filter(AIConversation.id == conv_id, AIConversation.user_id == user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if title is not None and title.strip():
            conv.title = title.strip()[:200]
        if category is not None:
            conv.category = category.strip()[:60]
        if is_archived is not None:
            conv.is_archived = is_archived
        db.commit()
        db.refresh(conv)
        return AIConversationSummary(
            id=conv.id,
            title=conv.title,
            category=conv.category,
            is_archived=conv.is_archived,
            resume_id=conv.resume_id,
            last_message_preview=conv.messages[-1].content[:90] if conv.messages else None,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
        )

    @staticmethod
    def list_conversations(
        db: Session,
        user: User,
        category: Optional[str] = None,
        include_archived: bool = False,
        q: Optional[str] = None,
    ) -> List[AIConversationSummary]:
        query = db.query(AIConversation).filter(AIConversation.user_id == user.id)
        if not include_archived:
            query = query.filter(AIConversation.is_archived == False)
        if category and category != "all":
            query = query.filter(AIConversation.category == category)
        if q and q.strip():
            term = f"%{q.strip()}%"
            query = query.filter(AIConversation.title.ilike(term))
        convs = query.order_by(AIConversation.updated_at.desc()).limit(50).all()
        return [
            AIConversationSummary(
                id=c.id,
                title=c.title,
                category=c.category or "all",
                is_archived=bool(c.is_archived),
                resume_id=c.resume_id,
                last_message_preview=c.messages[-1].content[:90] if c.messages else None,
                created_at=c.created_at,
                updated_at=c.updated_at,
            )
            for c in convs
        ]

    @staticmethod
    def get_conversation(db: Session, user: User, conv_id: str) -> AIConversationDetail:
        from fastapi import HTTPException
        conv = (
            db.query(AIConversation)
            .filter(AIConversation.id == conv_id, AIConversation.user_id == user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        msgs: List[AIChatMessageItem] = []
        for m in conv.messages:
            meta = {}
            if m.metadata_json:
                try:
                    meta = json.loads(m.metadata_json)
                except Exception:
                    meta = {}
            msgs.append(
                AIChatMessageItem(
                    id=m.id,
                    role=m.role,
                    content=m.content,
                    message_type=meta.get("message_type", "text"),
                    jobs=meta.get("jobs", []),
                    skill_gaps=meta.get("skill_gaps", []),
                    suggested_actions=meta.get("suggested_actions", []),
                    resume_analysis=meta.get("resume_analysis"),
                    applications=meta.get("applications"),
                    guided_question=meta.get("guided_question"),
                    interview_prep=meta.get("interview_prep"),
                    attachment=meta.get("attachment"),
                    created_at=m.created_at,
                )
            )
        attachments = [
            AIConversationAttachmentItem(
                id=a.id,
                resume_id=a.resume_id,
                file_name=a.file_name,
                file_type=a.file_type,
                file_size_bytes=a.file_size_bytes,
                created_at=a.created_at,
            )
            for a in conv.attachments
        ]
        return AIConversationDetail(
            id=conv.id,
            title=conv.title,
            category=conv.category or "all",
            is_archived=bool(conv.is_archived),
            resume_id=conv.resume_id,
            attachments=attachments,
            messages=msgs,
        )

    @staticmethod
    def delete_conversation(db: Session, user: User, conv_id: str) -> None:
        from fastapi import HTTPException
        conv = (
            db.query(AIConversation)
            .filter(AIConversation.id == conv_id, AIConversation.user_id == user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        db.delete(conv)
        db.commit()

    @staticmethod
    async def attach_resume_to_conversation(
        db: Session,
        user: User,
        conv_id: Optional[str],
        file,
    ) -> AIChatResponse:
        resume = await ResumeUploadService.upload_and_parse(db, user, file)
        conv: Optional[AIConversation] = None
        if conv_id and conv_id not in ("new", "guest"):
            conv = (
                db.query(AIConversation)
                .filter(AIConversation.id == conv_id, AIConversation.user_id == user.id)
                .first()
            )
        if not conv:
            conv = AIConversation(
                user_id=user.id,
                title=f"Resume Analysis — {resume.filename}"[:200],
                category="resume",
                resume_id=resume.id,
            )
            db.add(conv)
            db.flush()
        else:
            conv.resume_id = resume.id
            if conv.category == "all":
                conv.category = "resume"

        attachment_row = AIConversationAttachment(
            conversation_id=conv.id,
            user_id=user.id,
            resume_id=resume.id,
            file_name=resume.filename,
            file_type=resume.content_type,
            file_size_bytes=resume.file_size_bytes,
        )
        db.add(attachment_row)

        attachment_meta = {
            "file_name": resume.filename,
            "file_type": resume.content_type,
            "file_size_bytes": resume.file_size_bytes,
            "resume_id": resume.id,
        }
        db.add(
            AIChatMessage(
                conversation_id=conv.id,
                user_id=user.id,
                role="user",
                content=f"Uploaded resume: {resume.filename}",
                metadata_json=json.dumps({"message_type": "attachment", "attachment": attachment_meta}),
            )
        )

        analysis = build_resume_analysis(db, user, resume)
        reply = (
            f"Your resume **{resume.filename}** has been received and analyzed. "
            "Here is your extracted profile, strengths, missing skills, and improvement suggestions. What would you like to do next?"
        )
        suggested_actions = [
            "Find jobs based on my resume",
            "Improve my resume",
            "Check my ATS compatibility",
            "Generate a cover letter",
            "Prepare an interview",
        ]
        meta_payload = {
            "message_type": "resume_analysis",
            "resume_analysis": analysis,
            "suggested_actions": suggested_actions,
        }
        db.add(
            AIChatMessage(
                conversation_id=conv.id,
                user_id=user.id,
                role="assistant",
                content=reply,
                metadata_json=json.dumps(meta_payload),
            )
        )
        db.commit()

        return AIChatResponse(
            conversation_id=conv.id,
            title=conv.title,
            category=conv.category,
            assistant_message=reply,
            message_type="resume_analysis",
            resume_analysis=analysis,
            suggested_actions=suggested_actions,
            attachment=attachment_meta,
        )

    @staticmethod
    def chat(
        db: Session,
        user: Optional[User],
        message: str,
        conversation_id: Optional[str] = None,
        category: Optional[str] = None,
        guided_step_key: Optional[str] = None,
        guided_answer: Optional[str] = None,
    ) -> AIChatResponse:
        msg_clean = message.strip()
        lower = msg_clean.lower()

        conv: Optional[AIConversation] = None
        history_msgs: List[dict] = []
        last_jobs_context: List[dict] = []
        last_search_query: Optional[str] = None
        if user:
            if conversation_id and conversation_id not in ("new", "guest"):
                conv = (
                    db.query(AIConversation)
                    .filter(AIConversation.id == conversation_id, AIConversation.user_id == user.id)
                    .first()
                )
            if conv:
                for prev in conv.messages[-10:]:
                    history_msgs.append({"role": prev.role, "content": prev.content})
                    if prev.role == "user" and is_job_search_intent(prev.content):
                        last_search_query = prev.content
                    if prev.metadata_json:
                        try:
                            m_meta = json.loads(prev.metadata_json)
                            if m_meta.get("jobs"):
                                last_jobs_context = m_meta["jobs"]
                        except Exception:
                            pass
            if not conv:
                title = msg_clean[:60] + ("..." if len(msg_clean) > 60 else "")
                conv = AIConversation(
                    user_id=user.id,
                    title=title or "New Career Chat",
                    category=category or "all",
                )
                db.add(conv)
                db.flush()

            db.add(AIChatMessage(conversation_id=conv.id, user_id=user.id, role="user", content=msg_clean))

        jobs_out = []
        skill_gaps_out: List[str] = []
        suggested_actions: List[str] = []
        resume_analysis_out = None
        applications_out = None
        guided_question_out = None
        interview_prep_out = None
        message_type = "text"
        detected_category = category or (conv.category if conv else "all")
        reply = ""

        # 1. Conversational Guided Setup (step answer or trigger)
        if guided_step_key and guided_answer is not None:
            detected_category = "guidance"
            if not user:
                reply = "Please sign in so I can save your career preferences."
                suggested_actions = ["Sign In"]
            else:
                next_q = apply_guided_answer(db, user, guided_step_key, guided_answer)
                if next_q:
                    message_type = "guided_setup"
                    guided_question_out = next_q
                    reply = f"Got it! Next question ({next_q['step_index'] + 1}/{next_q['total_steps']}): {next_q['question']}"
                else:
                    reply = "Your career profile preferences are saved! Would you like me to find matching startup jobs now?"
                    suggested_actions = ["Find jobs based on my resume", "Analyze My Resume", "Track Applications"]

        elif any(k in lower for k in ("guided setup", "set my preferences", "career setup", "start setup", "update preferences")):
            detected_category = "guidance"
            if not user:
                reply = "Please sign in to save your guided career setup preferences."
                suggested_actions = ["Sign In"]
            else:
                first_step = GUIDED_SETUP_STEPS[0]
                message_type = "guided_setup"
                guided_question_out = {**first_step, "step_index": 0, "total_steps": len(GUIDED_SETUP_STEPS)}
                reply = f"Let's personalize your job search step by step. {first_step['question']}"

        # 2. Application Tracking
        elif any(k in lower for k in ("my applications", "track applications", "application status", "recent applications", "recent job applications")):
            detected_category = "applications"
            if not user:
                reply = "Sign in to view and track your job applications inside the chat."
                suggested_actions = ["Sign In", "Explore Live Jobs"]
            else:
                apps = build_applications_summary(db, user)
                applications_out = apps
                message_type = "applications"
                if apps:
                    reply = f"Here are your {len(apps)} most recent job applications. You can update statuses, add interview dates, or prepare follow-up emails directly below:"
                else:
                    reply = "You haven't tracked any job applications yet. Search for jobs right here and click Apply or Save to start tracking!"
                suggested_actions = ["Find Jobs", "Prepare for Interview", "Find jobs based on my resume"]

        # 3. Resume Analysis / ATS / Improve Resume / Cover Letter
        elif any(k in lower for k in ("analyze my resume", "analyze everything", "resume analysis", "improve my resume", "ats compatibility", "check my ats", "cover letter")):
            detected_category = "resume"
            if not user:
                reply = "Sign in and upload your PDF, DOCX, or TXT resume using the paperclip icon below to get an instant AI analysis."
                suggested_actions = ["Sign In"]
            else:
                active_resume = None
                if conv and conv.resume_id:
                    active_resume = db.query(Resume).filter(Resume.id == conv.resume_id, Resume.user_id == user.id).first()
                analysis = build_resume_analysis(db, user, active_resume)
                if not analysis:
                    reply = "I don't see an uploaded resume yet. Click the attachment icon in the message bar below to upload your PDF, DOCX, or TXT resume!"
                    suggested_actions = ["Start Guided Setup", "Find Jobs"]
                elif "cover letter" in lower:
                    skills_txt = ", ".join(analysis["technical_skills"][:6]) or "software engineering"
                    reply = (
                        f"Here is a tailored cover letter draft based on your resume ({analysis['filename']}):\n\n"
                        f"**Subject:** Application for Startup Role — {user.name}\n\n"
                        f"Dear Hiring Team,\n"
                        f"I am excited to apply for an opportunity at your startup. With hands-on skills in {skills_txt}, "
                        f"I enjoy building reliable products and shipping quickly in high-ownership teams.\n\n"
                        f"Best regards,\n{user.name}"
                    )
                    suggested_actions = ["Find jobs based on my resume", "Track Applications", "Prepare an interview"]
                else:
                    resume_analysis_out = analysis
                    message_type = "resume_analysis"
                    if "ats" in lower:
                        reply = f"Your estimated ATS compatibility score is **{analysis['ats_score']}%**. Here is your full breakdown and optimization tips:"
                    elif "improve" in lower:
                        reply = f"Here are targeted improvements for **{analysis['filename']}** (current ATS score: **{analysis['ats_score']}%**):"
                    else:
                        reply = f"Here is the complete analysis of **{analysis['filename']}** (ATS score: **{analysis['ats_score']}%**):"
                    suggested_actions = [
                        "Find jobs based on my resume",
                        "Check my ATS compatibility",
                        "Generate a cover letter",
                        "Prepare an interview",
                    ]

        # 4. Interview Preparation
        elif any(k in lower for k in ("interview", "prepare for interview", "interview questions", "prepare an interview")):
            detected_category = "interview"
            skills: List[str] = []
            role_hint = "Startup Engineer"
            if user:
                analysis = build_resume_analysis(db, user)
                if analysis:
                    skills = analysis.get("technical_skills", [])
                profile = CandidateProfileService.get_or_create_profile(db, user)
                if profile.preferences_json:
                    try:
                        prefs = JobPreferences.model_validate_json(profile.preferences_json)
                        if prefs.target_roles:
                            role_hint = prefs.target_roles[0]
                    except Exception:
                        pass
            interview_prep_out = build_interview_prep(role_hint, skills)
            message_type = "interview_prep"
            reply = f"Here is a tailored interview preparation plan for **{interview_prep_out['role']}** roles:"
            suggested_actions = ["Find jobs based on my resume", "Analyze My Resume", "Track Applications"]

        # 5. Career Guidance
        elif any(k in lower for k in ("career guidance", "career advice", "roadmap", "what should i do")):
            detected_category = "guidance"
            reply = (
                "Here is a focused 3-step startup career roadmap:\n"
                "1. **Upload & polish your resume** so your skills and projects are ATS-ready.\n"
                "2. **Run Guided Setup** to lock in your target roles, preferred Indian cities, and work mode.\n"
                "3. **Apply & track** high-match startup roles directly inside this chat."
            )
            suggested_actions = ["Start Guided Setup", "Analyze My Resume", "Find jobs based on my resume"]

        # 6. Skill gaps / what to learn
        elif any(k in lower for k in ("skill gap", "which skill", "skills should i improve", "what should i learn", "missing skill")):
            detected_category = "resume"
            if not user:
                reply = "Sign in and upload your resume so I can compare your verified skills against live startup requirements."
                suggested_actions = ["Sign In", "Explore Live Jobs"]
            else:
                recs = (
                    db.query(JobRecommendation)
                    .filter(JobRecommendation.user_id == user.id, JobRecommendation.is_active == True)
                    .order_by(JobRecommendation.match_score.desc())
                    .limit(10)
                    .all()
                )
                gap_counts: dict[str, int] = {}
                for r in recs:
                    if r.skills_missing_required_json:
                        for sk in json.loads(r.skills_missing_required_json):
                            gap_counts[sk] = gap_counts.get(sk, 0) + 1
                skill_gaps_out = [k for k, _ in sorted(gap_counts.items(), key=lambda x: -x[1])[:6]]
                if skill_gaps_out:
                    reply = f"Based on your top matched live vacancies, the most frequently requested missing skills are: {', '.join(skill_gaps_out)}."
                else:
                    reply = "Your reviewed profile already covers the core required skills for your top matched jobs!"
                suggested_actions = ["Find jobs based on my resume", "Improve my resume"]

        # 7. Resume-based recommendations
        elif any(k in lower for k in ("based on my resume", "recommend", "best match", "matching jobs")):
            detected_category = "recommendations"
            if not user:
                reply = "Sign in and upload your resume to get personalized AI job recommendations."
                suggested_actions = ["Sign In", "Find Fresher Jobs"]
            else:
                from app.services.matching_service import RecommendationEngine
                recs_res = RecommendationEngine.get_recommendations(db, user)
                if recs_res.total == 0:
                    recs_res = RecommendationEngine.refresh_recommendations(db, user)
                jobs_out = [item.job for item in recs_res.items[:6]]
                message_type = "jobs"
                if jobs_out:
                    reply = f"I compared your profile against live open jobs and found {recs_res.total} matches ({recs_res.excellent_count} Excellent, {recs_res.good_count} Good). Here are your top matches:"
                else:
                    reply = "Upload your resume in this chat first so I can match you with live startup vacancies!"
                suggested_actions = ["Analyze My Resume", "Track Applications", "Prepare for Interview"]

        # 8. Follow-up comparison or explanation of previously shown jobs
        elif any(k in lower for k in ("which company is best", "compare", "best company")) and last_jobs_context:
            detected_category = "job_search"
            reply = compare_jobs_from_context(last_jobs_context)
            suggested_actions = generate_dynamic_prompts("job_search", msg_clean, jobs=last_jobs_context)

        elif any(k in lower for k in ("explain the", "best job", "good fit for", "tell me more about", "first job")) and last_jobs_context:
            detected_category = "job_search"
            explained = explain_job_from_context(msg_clean, last_jobs_context)
            reply = explained or "Here are the details of the top matching job from your previous search."
            suggested_actions = generate_dynamic_prompts("job_search", msg_clean, jobs=last_jobs_context)

        # 9. Natural-language job search (including follow-up filter refinement!)
        elif is_job_search_intent(msg_clean):
            detected_category = "job_search"
            is_short_refinement = len(msg_clean.split()) <= 6 and any(
                k in lower for k in ("only ", "fresher", "remote", "hybrid", "internship", "full-time", "in ")
            )
            effective_query = (
                f"{last_search_query} {msg_clean}".strip()
                if (is_short_refinement and last_search_query)
                else msg_clean
            )
            search_res = JobSearchAgent.search(db=db, user=user, query=effective_query, limit=6)
            jobs_out = search_res.jobs
            message_type = "jobs" if jobs_out else "text"
            reply = search_res.assistant_message
            if search_res.follow_up_question:
                reply += f" {search_res.follow_up_question}"
            suggested_actions = generate_dynamic_prompts("job_search", effective_query, jobs=jobs_out)

        # 10. General conversational AI / career assistant fallback
        else:
            reply = generate_conversational_reply(db, user, msg_clean, history_msgs)
            suggested_actions = generate_dynamic_prompts("greeting", msg_clean, has_resume=bool(user))

        if conv and user:
            if conv.category == "all" and detected_category != "all":
                conv.category = detected_category
            meta_payload = {
                "message_type": message_type,
                "jobs": [j.model_dump(mode="json") for j in jobs_out],
                "skill_gaps": skill_gaps_out,
                "suggested_actions": suggested_actions,
                "resume_analysis": resume_analysis_out,
                "applications": applications_out,
                "guided_question": guided_question_out,
                "interview_prep": interview_prep_out,
            }
            db.add(
                AIChatMessage(
                    conversation_id=conv.id,
                    user_id=user.id,
                    role="assistant",
                    content=reply,
                    metadata_json=json.dumps(meta_payload),
                )
            )
            db.commit()

        return AIChatResponse(
            conversation_id=conv.id if conv else "guest",
            title=conv.title if conv else None,
            category=conv.category if conv else detected_category,
            assistant_message=reply,
            message_type=message_type,
            jobs=jobs_out,
            skill_gaps=skill_gaps_out,
            suggested_actions=suggested_actions,
            resume_analysis=resume_analysis_out,
            applications=applications_out,
            guided_question=guided_question_out,
            interview_prep=interview_prep_out,
        )
