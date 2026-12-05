from fastapi import APIRouter
from app.api.v1.endpoints import (
    companies,
    jobs,
    industries,
    locations,
    search,
    stats,
    contacts,
    admin,
    auth,
    resumes,
    ai,
    recommendations,
    gmail,
    applications,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(resumes.router, tags=["resumes-profile"])
api_router.include_router(ai.router, prefix="/ai", tags=["ai-assistant"])
api_router.include_router(recommendations.router, prefix="/recommendations", tags=["recommendations"])
api_router.include_router(gmail.router, prefix="/gmail", tags=["gmail"])
api_router.include_router(applications.router, prefix="/applications", tags=["applications"])
api_router.include_router(companies.router, prefix="/companies", tags=["companies"])
api_router.include_router(jobs.router, prefix="/jobs", tags=["jobs"])
api_router.include_router(industries.router, prefix="/industries", tags=["industries"])
api_router.include_router(locations.router, prefix="/locations", tags=["locations"])
api_router.include_router(search.router, prefix="/search", tags=["search"])
api_router.include_router(stats.router, prefix="/stats", tags=["stats"])
api_router.include_router(contacts.router, prefix="/contacts", tags=["contacts"])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"])
