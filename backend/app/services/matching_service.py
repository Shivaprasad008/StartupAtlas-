import json
import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple, cast
from sqlalchemy.orm import Session, joinedload

from app.models.job import Job
from app.models.recommendation import JobRecommendation
from app.models.resume import CandidateProfile
from app.models.user import User
from app.schemas.ai import (
    JobRecommendationItem,
    RecommendationsResponse,
    ScoreBreakdown,
    SkillGapDetail,
)
from app.services.job_service import JobService

# Configurable scoring weights (sum = 100%)
DEFAULT_WEIGHTS = {
    "skills": 0.35,
    "role": 0.20,
    "experience": 0.20,
    "education": 0.10,
    "projects": 0.10,
    "location": 0.05,
}


def _safe_json(raw: Optional[str], default):
    if not raw:
        return default
    try:
        return json.loads(raw)
    except Exception:
        return default


def _normalize_skill(s: str) -> str:
    return re.sub(r"[^a-z0-9+#.]", "", s.lower().strip())


class JobMatchingEngine:
    @staticmethod
    def evaluate_job(
        profile: CandidateProfile,
        job: Job,
        weights: Dict[str, float] = DEFAULT_WEIGHTS,
    ) -> dict:
        skills_obj = _safe_json(profile.skills_json, {})
        candidate_skills_raw: List[str] = (
            skills_obj.get("languages", [])
            + skills_obj.get("frameworks", [])
            + skills_obj.get("tools", [])
            + skills_obj.get("technical_skills", [])
        )
        candidate_skills_norm = {_normalize_skill(s): s for s in candidate_skills_raw if s.strip()}

        projects = _safe_json(profile.projects_json, [])
        project_text = " ".join(
            f"{p.get('name', '')} {p.get('description', '')} {' '.join(p.get('tech_stack', []))}"
            for p in projects
        ).lower()
        experience_entries = _safe_json(profile.experience_json, [])
        exp_text = " ".join(
            f"{e.get('title', '')} {e.get('description', '')}" for e in experience_entries
        ).lower()
        practical_text = f"{project_text} {exp_text}".strip()

        req_skills_raw: List[str] = _safe_json(cast(Optional[str], job.required_skills), [])
        pref_skills_raw: List[str] = _safe_json(cast(Optional[str], job.preferred_skills), [])

        # Fallback: extract known keywords from job description if required_skills is empty
        job_text_lower = f"{job.title} {job.description or ''} {job.required_qualifications or ''}".lower()

        matched_skills: List[str] = []
        missing_req: List[str] = []
        for req in req_skills_raw:
            norm = _normalize_skill(req)
            if norm in candidate_skills_norm or (
                len(norm) >= 2 and re.search(rf"(?<![a-z0-9]){re.escape(req.lower())}(?![a-z0-9])", practical_text)
            ):
                matched_skills.append(req)
            else:
                missing_req.append(req)

        # Also check candidate skills directly mentioned in job title/description
        for norm, orig in candidate_skills_norm.items():
            if orig not in matched_skills and len(orig) >= 2:
                if re.search(rf"(?<![a-z0-9]){re.escape(orig.lower())}(?![a-z0-9])", job_text_lower):
                    matched_skills.append(orig)

        missing_pref: List[str] = []
        for pref in pref_skills_raw:
            norm = _normalize_skill(pref)
            if norm not in candidate_skills_norm:
                missing_pref.append(pref)

        # 1. Skills Score (35%)
        if req_skills_raw:
            req_matched_count = sum(1 for r in req_skills_raw if r in matched_skills)
            skills_ratio = req_matched_count / len(req_skills_raw)
        elif matched_skills:
            skills_ratio = min(1.0, len(matched_skills) / 4.0)
        else:
            skills_ratio = 0.25 if candidate_skills_raw else 0.0
        skills_score = round(skills_ratio * 100, 1)

        # 2. Role & Title Relevance (20%)
        prefs = _safe_json(profile.preferences_json, {})
        target_roles: List[str] = prefs.get("target_roles", [])
        title_lower = (job.title or "").lower()
        role_cat_lower = (job.role_category or "").lower()
        role_score = 40.0
        alt_role_reason: Optional[str] = None

        if target_roles:
            best_role_overlap = 0.0
            for tr in target_roles:
                tr_words = [w for w in tr.lower().split() if len(w) > 2]
                if tr.lower() in title_lower or "any suitable" in tr.lower():
                    best_role_overlap = 1.0
                    break
                if tr_words:
                    hits = sum(1 for w in tr_words if w in title_lower or w in role_cat_lower)
                    best_role_overlap = max(best_role_overlap, hits / len(tr_words))
            role_score = round(30.0 + best_role_overlap * 70.0, 1)
            if best_role_overlap < 0.5 and skills_ratio >= 0.5 and matched_skills:
                alt_role_reason = (
                    f"Recommended via skill transfer ({', '.join(matched_skills[:3])}) "
                    f"even though title '{job.title}' differs from your primary target role."
                )
        elif matched_skills:
            role_score = 70.0

        # 3. Experience Compatibility + Mandatory Gate (20%)
        cand_years = float(profile.experience_years or 0.0)
        job_min: Optional[int] = cast(Optional[int], job.experience_min)
        job_max: Optional[int] = cast(Optional[int], job.experience_max)
        is_fresher_ok = bool(job.fresher_eligible)
        mandatory_eligible = True
        mandatory_gaps: List[str] = []

        if job_min is not None and cand_years < job_min:
            # Allow 0.5 yr grace only if fresher_eligible is True and job_min <= 1
            if not (is_fresher_ok and job_min <= 1):
                mandatory_eligible = False
                mandatory_gaps.append(
                    f"Minimum {job_min} yrs experience required (your reviewed profile shows {cand_years} yrs)."
                )
            exp_ratio = max(0.2, cand_years / max(1.0, float(job_min)))
            exp_compat = f"Gap: requires {job_min}+ yrs (you have {cand_years} yrs)"
        elif job_max is not None and cand_years > job_max + 3:
            exp_ratio = 0.75
            exp_compat = f"Above range ({cand_years} yrs vs {job_min or 0}–{job_max} yrs)"
        else:
            exp_ratio = 1.0
            exp_compat = "Compatible" + (" (Fresher-friendly)" if is_fresher_ok else "")
        experience_score = round(exp_ratio * 100, 1)

        # 4. Education Compatibility (10%)
        education_entries = _safe_json(profile.education_json, [])
        edu_req = (job.education_requirements or "").strip()
        if not edu_req:
            edu_score = 85.0 if education_entries else 60.0
            edu_compat = "No strict degree gate listed"
        else:
            edu_text = " ".join(
                f"{e.get('degree', '')} {e.get('field_of_study', '')}" for e in education_entries
            ).lower()
            if education_entries and any(
                kw in edu_text for kw in ["b.tech", "b.e", "bca", "mca", "b.sc", "m.tech", "bachelor", "master", "computer"]
            ):
                edu_score = 95.0
                edu_compat = "Matches degree background"
            else:
                edu_score = 50.0
                edu_compat = f"Verify requirement: {edu_req[:80]}"

        # 5. Projects & Practical Experience (10%)
        if projects or experience_entries:
            proj_hits = sum(1 for m in matched_skills if m.lower() in practical_text)
            proj_score = round(min(100.0, 50.0 + proj_hits * 18.0), 1)
        else:
            proj_score = 30.0

        # 6. Location & Work Mode Preference (5%)
        pref_cities = [c.lower() for c in prefs.get("preferred_cities", [])]
        all_india = bool(prefs.get("all_india", False))
        pref_modes = [m.lower() for m in prefs.get("work_modes", [])]
        job_city = (job.city or "").lower()
        job_mode = (job.work_mode or "").lower()

        loc_ok = all_india or not pref_cities or any(pc in job_city for pc in pref_cities) or job_mode == "remote"
        mode_ok = not pref_modes or "all modes" in pref_modes or "all" in pref_modes or any(
            pm in job_mode or ("office" in pm and "onsite" in job_mode) for pm in pref_modes
        )
        if loc_ok and mode_ok:
            loc_score = 100.0
            loc_compat = f"Matches preference ({job.city or 'India'} • {job.work_mode or 'Standard'})"
        elif loc_ok or mode_ok:
            loc_score = 65.0
            loc_compat = f"Partial match ({job.city or 'India'} • {job.work_mode or 'Standard'})"
        else:
            loc_score = 30.0
            loc_compat = f"Different location/mode ({job.city or 'India'} • {job.work_mode or 'Standard'})"

        total_score = round(
            skills_score * weights["skills"]
            + role_score * weights["role"]
            + experience_score * weights["experience"]
            + edu_score * weights["education"]
            + proj_score * weights["projects"]
            + loc_score * weights["location"],
            1,
        )

        if total_score >= 80:
            category = "excellent"
        elif total_score >= 60:
            category = "good"
        else:
            category = "potential"

        reasons: List[str] = []
        if matched_skills:
            reasons.append(f"Matched {len(matched_skills)} key skills: {', '.join(matched_skills[:5])}.")
        if bool(job.fresher_eligible) and cand_years <= 1.5:
            reasons.append("Open to freshers / early-career applicants.")
        if alt_role_reason:
            reasons.append(alt_role_reason)
        if not mandatory_eligible:
            reasons.append(f"Mandatory eligibility warning: {mandatory_gaps[0]}")

        learning_suggestions = [
            f"Build familiarity with {sk} to strengthen future applications for similar roles."
            for sk in (missing_req + missing_pref)[:4]
        ]

        return {
            "match_score": total_score,
            "match_category": category,
            "mandatory_eligible": mandatory_eligible,
            "mandatory_gaps": mandatory_gaps,
            "skills_matched": matched_skills,
            "skills_missing_required": missing_req,
            "skills_missing_preferred": missing_pref,
            "score_breakdown": {
                "skills_score": skills_score,
                "role_score": role_score,
                "experience_score": experience_score,
                "education_score": edu_score,
                "projects_score": proj_score,
                "location_score": loc_score,
            },
            "reasons": reasons,
            "learning_suggestions": learning_suggestions,
            "experience_compatibility": exp_compat,
            "education_compatibility": edu_compat,
            "location_compatibility": loc_compat,
            "alternative_role_reason": alt_role_reason,
        }


class RecommendationEngine:
    @staticmethod
    def refresh_recommendations(db: Session, user: User, max_jobs: int = 80) -> RecommendationsResponse:
        profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == user.id).first()
        if not profile:
            return RecommendationsResponse(
                last_updated_at=None,
                total=0,
                excellent_count=0,
                good_count=0,
                potential_count=0,
                items=[],
            )

        # Clean up recommendations for expired/closed jobs
        expired_recs = (
            db.query(JobRecommendation)
            .join(Job, JobRecommendation.job_id == Job.id)
            .filter(
                JobRecommendation.user_id == user.id,
                (Job.status != "open") | (Job.lifecycle_status == "expired") | (Job.deleted_at.isnot(None)),
            )
            .all()
        )
        for er in expired_recs:
            db.delete(er)

        live_jobs = (
            db.query(Job)
            .options(joinedload(Job.company))
            .filter(
                Job.deleted_at.is_(None),
                Job.status == "open",
                Job.lifecycle_status.notin_(["expired", "source_unavailable"]),
            )
            .order_by(Job.first_seen_at.desc())
            .limit(max_jobs)
            .all()
        )

        now = datetime.utcnow()
        for job in live_jobs:
            res = JobMatchingEngine.evaluate_job(profile, job)
            existing = (
                db.query(JobRecommendation)
                .filter(JobRecommendation.user_id == user.id, JobRecommendation.job_id == job.id)
                .first()
            )
            if existing:
                rec = existing
            else:
                rec = JobRecommendation(user_id=user.id, job_id=job.id)
                db.add(rec)

            rec.match_score = res["match_score"]
            rec.match_category = res["match_category"]
            rec.mandatory_eligible = res["mandatory_eligible"]
            rec.mandatory_gaps_json = json.dumps(res["mandatory_gaps"])
            rec.skills_matched_json = json.dumps(res["skills_matched"])
            rec.skills_missing_required_json = json.dumps(res["skills_missing_required"])
            rec.skills_missing_preferred_json = json.dumps(res["skills_missing_preferred"])
            rec.score_breakdown_json = json.dumps(res["score_breakdown"])
            rec.reasons_json = json.dumps(res["reasons"])
            rec.learning_suggestions_json = json.dumps(res["learning_suggestions"])
            rec.experience_compatibility = res["experience_compatibility"]
            rec.education_compatibility = res["education_compatibility"]
            rec.location_compatibility = res["location_compatibility"]
            rec.alternative_role_reason = res["alternative_role_reason"]
            rec.is_active = True
            rec.recommended_at = rec.recommended_at or now
            rec.updated_at = now

        db.commit()
        return RecommendationEngine.get_recommendations(db, user)

    @staticmethod
    def get_recommendations(
        db: Session,
        user: User,
        category: Optional[str] = None,
        fresher_only: bool = False,
        city: Optional[str] = None,
        work_mode: Optional[str] = None,
        sort_by: str = "relevance",
    ) -> RecommendationsResponse:
        q = (
            db.query(JobRecommendation)
            .join(Job, JobRecommendation.job_id == Job.id)
            .options(joinedload(JobRecommendation.job).joinedload(Job.company))
            .filter(
                JobRecommendation.user_id == user.id,
                JobRecommendation.is_active == True,
                Job.deleted_at.is_(None),
                Job.status == "open",
                Job.lifecycle_status.notin_(["expired", "source_unavailable"]),
            )
        )

        if category in ("excellent", "good", "potential"):
            q = q.filter(JobRecommendation.match_category == category)
        if fresher_only:
            q = q.filter(Job.fresher_eligible == True)
        if city:
            q = q.filter(Job.city.ilike(f"%{city}%"))
        if work_mode:
            q = q.filter(Job.work_mode.ilike(f"%{work_mode}%"))

        if sort_by == "freshness":
            q = q.order_by(Job.first_seen_at.desc(), JobRecommendation.match_score.desc())
        elif sort_by == "eligibility":
            q = q.order_by(JobRecommendation.mandatory_eligible.desc(), JobRecommendation.match_score.desc())
        else:
            q = q.order_by(JobRecommendation.match_score.desc())

        recs = q.all()
        items: List[JobRecommendationItem] = []
        exc_count = good_count = pot_count = 0
        latest_ts: Optional[datetime] = None

        for r in recs:
            if r.match_category == "excellent":
                exc_count += 1
            elif r.match_category == "good":
                good_count += 1
            else:
                pot_count += 1

            if latest_ts is None or (r.updated_at and r.updated_at > latest_ts):
                latest_ts = r.updated_at

            breakdown = ScoreBreakdown(**_safe_json(r.score_breakdown_json, {
                "skills_score": 0, "role_score": 0, "experience_score": 0,
                "education_score": 0, "projects_score": 0, "location_score": 0,
            }))
            skill_gap = SkillGapDetail(
                skills_matched=_safe_json(r.skills_matched_json, []),
                skills_missing_required=_safe_json(r.skills_missing_required_json, []),
                skills_missing_preferred=_safe_json(r.skills_missing_preferred_json, []),
                experience_compatibility=r.experience_compatibility or "",
                education_compatibility=r.education_compatibility or "",
                location_compatibility=r.location_compatibility or "",
                learning_suggestions=_safe_json(r.learning_suggestions_json, []),
            )
            items.append(
                JobRecommendationItem(
                    id=r.id,
                    job_id=r.job_id,
                    match_score=r.match_score,
                    match_category=r.match_category,
                    mandatory_eligible=r.mandatory_eligible,
                    mandatory_gaps=_safe_json(r.mandatory_gaps_json, []),
                    score_breakdown=breakdown,
                    skill_gap=skill_gap,
                    reasons=_safe_json(r.reasons_json, []),
                    alternative_role_reason=r.alternative_role_reason,
                    recommended_at=r.recommended_at,
                    job=JobService.serialize_list_item(r.job),
                )
            )

        return RecommendationsResponse(
            last_updated_at=latest_ts,
            total=len(items),
            excellent_count=exc_count,
            good_count=good_count,
            potential_count=pot_count,
            items=items,
        )
