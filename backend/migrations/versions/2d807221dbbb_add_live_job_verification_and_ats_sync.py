"""add_live_job_verification_and_ats_sync

Revision ID: 2d807221dbbb
Revises: 
Create Date: 2026-10-15 00:47:44.713927

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect as sa_inspect


# revision identifiers, used by Alembic.
revision: str = '2d807221dbbb'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa_inspect(conn)
    existing_tables = inspector.get_table_names()

    # 1. Create job_audit_logs if not already existing
    if 'job_audit_logs' not in existing_tables:
        op.create_table(
            'job_audit_logs',
            sa.Column('id', sa.String(length=36), nullable=False),
            sa.Column('job_id', sa.String(length=36), nullable=False),
            sa.Column('admin_user', sa.String(length=100), nullable=False),
            sa.Column('action', sa.String(length=100), nullable=False),
            sa.Column('field_name', sa.String(length=100), nullable=True),
            sa.Column('old_value', sa.Text(), nullable=True),
            sa.Column('new_value', sa.Text(), nullable=True),
            sa.Column('notes', sa.Text(), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(['job_id'], ['jobs.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index(op.f('ix_job_audit_logs_created_at'), 'job_audit_logs', ['created_at'], unique=False)
        op.create_index(op.f('ix_job_audit_logs_job_id'), 'job_audit_logs', ['job_id'], unique=False)

    # 2. Batch alter companies
    company_cols = [c['name'] for c in inspector.get_columns('companies')]
    with op.batch_alter_table('companies') as batch_op:
        if 'ats_provider' not in company_cols:
            batch_op.add_column(sa.Column('ats_provider', sa.String(length=50), nullable=True))
            batch_op.create_index(batch_op.f('ix_companies_ats_provider'), ['ats_provider'], unique=False)
        if 'ats_board_token' not in company_cols:
            batch_op.add_column(sa.Column('ats_board_token', sa.String(length=100), nullable=True))
            batch_op.create_index(batch_op.f('ix_companies_ats_board_token'), ['ats_board_token'], unique=False)
        if 'last_synced_at' not in company_cols:
            batch_op.add_column(sa.Column('last_synced_at', sa.DateTime(), nullable=True))
        if 'sync_error' not in company_cols:
            batch_op.add_column(sa.Column('sync_error', sa.Text(), nullable=True))

    # 3. Batch alter job_verifications
    verif_cols = [c['name'] for c in inspector.get_columns('job_verifications')]
    with op.batch_alter_table('job_verifications') as batch_op:
        if 'response_time_ms' not in verif_cols:
            batch_op.add_column(sa.Column('response_time_ms', sa.Integer(), nullable=True))
        if 'final_url' not in verif_cols:
            batch_op.add_column(sa.Column('final_url', sa.String(length=1000), nullable=True))
        if 'error_type' not in verif_cols:
            batch_op.add_column(sa.Column('error_type', sa.String(length=100), nullable=True))

    # 4. Batch alter jobs
    jobs_cols = [c['name'] for c in inspector.get_columns('jobs')]
    with op.batch_alter_table('jobs') as batch_op:
        if 'source_id' not in jobs_cols:
            batch_op.add_column(sa.Column('source_id', sa.String(length=36), nullable=True))
        if 'education_requirements' not in jobs_cols:
            batch_op.add_column(sa.Column('education_requirements', sa.Text(), nullable=True))
        if 'certifications' not in jobs_cols:
            batch_op.add_column(sa.Column('certifications', sa.Text(), nullable=True))
        if 'work_authorization' not in jobs_cols:
            batch_op.add_column(sa.Column('work_authorization', sa.Text(), nullable=True))
        if 'eligibility_label' not in jobs_cols:
            batch_op.add_column(sa.Column('eligibility_label', sa.String(length=50), nullable=True))
            batch_op.create_index(batch_op.f('ix_jobs_eligibility_label'), ['eligibility_label'], unique=False)
        if 'source_publication_date' not in jobs_cols:
            batch_op.add_column(sa.Column('source_publication_date', sa.DateTime(), nullable=True))
        if 'last_successful_verification' not in jobs_cols:
            batch_op.add_column(sa.Column('last_successful_verification', sa.DateTime(), nullable=True))
        if 'verification_status' not in jobs_cols:
            batch_op.add_column(sa.Column('verification_status', sa.String(length=50), nullable=True))
            batch_op.create_index(batch_op.f('ix_jobs_verification_status'), ['verification_status'], unique=False)
        if 'verification_error_details' not in jobs_cols:
            batch_op.add_column(sa.Column('verification_error_details', sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('jobs') as batch_op:
        batch_op.drop_column('verification_error_details')
        batch_op.drop_column('verification_status')
        batch_op.drop_column('last_successful_verification')
        batch_op.drop_column('source_publication_date')
        batch_op.drop_column('eligibility_label')
        batch_op.drop_column('work_authorization')
        batch_op.drop_column('certifications')
        batch_op.drop_column('education_requirements')
        batch_op.drop_column('source_id')

    with op.batch_alter_table('companies') as batch_op:
        batch_op.drop_column('sync_error')
        batch_op.drop_column('last_synced_at')
        batch_op.drop_column('ats_board_token')
        batch_op.drop_column('ats_provider')

    op.drop_table('job_audit_logs')
