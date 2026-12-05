-- StartupJobs India PostgreSQL Initialization Script

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Core Companies Table
CREATE TABLE IF NOT EXISTS companies (
    id VARCHAR(36) PRIMARY KEY,
    slug VARCHAR(120) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    alt_names VARCHAR(500),
    website_url VARCHAR(500),
    logo_url VARCHAR(500),
    short_description VARCHAR(500),
    description TEXT,
    product_name VARCHAR(200),
    product_description TEXT,
    business_model VARCHAR(50),
    company_stage VARCHAR(50),
    employee_range VARCHAR(50),
    founded_year INTEGER,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    office_address TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    map_url VARCHAR(500),
    careers_url VARCHAR(500),
    contact_page_url VARCHAR(500),
    linkedin_url VARCHAR(500),
    twitter_url VARCHAR(500),
    verification_status VARCHAR(50) DEFAULT 'unverified',
    last_verified_at TIMESTAMP,
    source_url VARCHAR(500),
    source_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_companies_city ON companies(city);
CREATE INDEX IF NOT EXISTS idx_companies_slug ON companies(slug);
CREATE INDEX IF NOT EXISTS idx_companies_status ON companies(verification_status);

-- Industries Table
CREATE TABLE IF NOT EXISTS industries (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description VARCHAR(500),
    parent_id VARCHAR(36) REFERENCES industries(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Company Industry Mapping
CREATE TABLE IF NOT EXISTS company_industries (
    id VARCHAR(36) PRIMARY KEY,
    company_id VARCHAR(36) REFERENCES companies(id) ON DELETE CASCADE,
    industry_id VARCHAR(36) REFERENCES industries(id) ON DELETE CASCADE,
    is_primary BOOLEAN DEFAULT FALSE,
    UNIQUE(company_id, industry_id)
);

-- Jobs Table
CREATE TABLE IF NOT EXISTS jobs (
    id VARCHAR(36) PRIMARY KEY,
    company_id VARCHAR(36) REFERENCES companies(id) ON DELETE CASCADE,
    industry_id VARCHAR(36) REFERENCES industries(id),
    external_job_id VARCHAR(200),
    source_platform VARCHAR(50),
    title VARCHAR(250) NOT NULL,
    department VARCHAR(100),
    role_category VARCHAR(100),
    description TEXT,
    responsibilities TEXT,
    required_qualifications TEXT,
    preferred_qualifications TEXT,
    required_skills TEXT,
    preferred_skills TEXT,
    experience_min INTEGER,
    experience_max INTEGER,
    experience_label VARCHAR(50),
    fresher_eligible BOOLEAN,
    internship_eligible BOOLEAN,
    employment_type VARCHAR(50),
    work_mode VARCHAR(50),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    location_text VARCHAR(250),
    salary_min DOUBLE PRECISION,
    salary_max DOUBLE PRECISION,
    salary_currency VARCHAR(10) DEFAULT 'INR',
    salary_period VARCHAR(20) DEFAULT 'annual',
    posted_at TIMESTAMP,
    application_deadline TIMESTAMP,
    first_seen_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_seen_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_verified_at TIMESTAMP,
    application_url VARCHAR(1000),
    source_url VARCHAR(1000),
    status VARCHAR(50) DEFAULT 'open',
    data_confidence VARCHAR(50) DEFAULT 'medium',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_jobs_company_id ON jobs(company_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_city ON jobs(city);
CREATE INDEX IF NOT EXISTS idx_jobs_fresher ON jobs(fresher_eligible);
