from typing import Optional, List
from sqlalchemy.orm import Session
from app.models.source import DataSource, SourceRecord
from app.models.sync_run import SyncRun

class SourceRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_sources(self) -> List[DataSource]:
        return self.db.query(DataSource).all()

    def get_by_id(self, source_id: str) -> Optional[DataSource]:
        return self.db.query(DataSource).filter(DataSource.id == source_id).first()

    def get_by_name(self, name: str) -> Optional[DataSource]:
        return self.db.query(DataSource).filter(DataSource.name == name).first()

    def create_or_get_source(self, name: str, source_type: str, base_url: Optional[str] = None) -> DataSource:
        src = self.get_by_name(name)
        if not src:
            src = DataSource(name=name, source_type=source_type, base_url=base_url)
            self.db.add(src)
            self.db.commit()
            self.db.refresh(src)
        return src

    def create_sync_run(self, source_id: str) -> SyncRun:
        run = SyncRun(source_id=source_id, status="running")
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)
        return run

    def list_sync_runs(self, limit: int = 50) -> List[SyncRun]:
        return self.db.query(SyncRun).order_by(SyncRun.started_at.desc()).limit(limit).all()
