"""Tests for User, Community, and Membership models, constraints, and relationships."""

from pathlib import Path

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.db import Base
from app.models import Community, Membership, MembershipRole, User


@pytest.fixture()
def db_session(tmp_path: Path):
    db_file = tmp_path / "models_test.db"
    engine = create_engine(f"sqlite:///{db_file.as_posix()}")

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    with SessionLocal() as session:
        yield session

    engine.dispose()


def test_user_community_membership_relationships(db_session: Session):
    user = User(
        email="alice@notiva.app",
        username="alice",
        full_name="Alice",
        hashed_password="hashed-secret",
    )
    community = Community(
        name="Engineering",
        slug="engineering",
        description="Engineering notes",
        creator=user,
    )
    membership = Membership(
        user=user,
        community=community,
        role=MembershipRole.OWNER.value,
    )
    db_session.add_all([user, community, membership])
    db_session.commit()

    db_session.refresh(user)
    db_session.refresh(community)

    assert len(user.memberships) == 1
    assert user.memberships[0].community.slug == "engineering"
    assert user.memberships[0].role == "owner"
    assert len(community.memberships) == 1
    assert community.memberships[0].user.username == "alice"
    assert community.creator.id == user.id


def test_unique_membership_per_user_and_community(db_session: Session):
    user = User(
        email="bob@notiva.app",
        username="bob",
        hashed_password="hashed-secret",
    )
    community = Community(name="Design", slug="design")
    db_session.add_all([user, community])
    db_session.commit()

    m1 = Membership(user_id=user.id, community_id=community.id, role="member")
    db_session.add(m1)
    db_session.commit()

    m2 = Membership(user_id=user.id, community_id=community.id, role="admin")
    db_session.add(m2)
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_membership_role_check_constraint(db_session: Session):
    user = User(
        email="carol@notiva.app",
        username="carol",
        hashed_password="hashed-secret",
    )
    community = Community(name="Product", slug="product")
    db_session.add_all([user, community])
    db_session.commit()

    invalid_membership = Membership(
        user_id=user.id,
        community_id=community.id,
        role="superadmin",
    )
    db_session.add(invalid_membership)
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_cascade_delete_user_removes_memberships_and_nulls_creator(db_session: Session):
    user = User(
        email="dave@notiva.app",
        username="dave",
        hashed_password="hashed-secret",
    )
    community = Community(name="Ops", slug="ops", creator=user)
    membership = Membership(user=user, community=community, role="owner")
    db_session.add_all([user, community, membership])
    db_session.commit()

    community_id = community.id
    db_session.delete(user)
    db_session.commit()
    db_session.expire_all()

    refreshed_community = db_session.get(Community, community_id)
    assert refreshed_community is not None
    assert refreshed_community.created_by_id is None
    assert refreshed_community.memberships == []
