"""Tests for Task model and community-scoped task read APIs."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, Task, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "tasks_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_authorized_members_retrieve_tasks_within_permitted_scope(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            admin = User(
                email="admin@notiva.app",
                username="admin",
                hashed_password=hash_password("StrongPassword123!"),
            )
            m1 = User(
                email="m1@notiva.app",
                username="m1",
                hashed_password=hash_password("StrongPassword123!"),
            )
            m2 = User(
                email="m2@notiva.app",
                username="m2",
                hashed_password=hash_password("StrongPassword123!"),
            )
            outsider = User(
                email="outsider@notiva.app",
                username="outsider",
                hashed_password=hash_password("StrongPassword123!"),
            )
            c_eng = Community(name="Engineering", slug="engineering", creator=admin)
            c_other = Community(name="Other", slug="other", creator=outsider)
            session.add_all([admin, m1, m2, outsider, c_eng, c_other])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=admin.id,
                        community_id=c_eng.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                    Membership(
                        user_id=m1.id,
                        community_id=c_eng.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=m2.id,
                        community_id=c_eng.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=outsider.id,
                        community_id=c_other.id,
                        role=MembershipRole.OWNER.value,
                    ),
                ]
            )
            t1 = Task(
                community_id=c_eng.id,
                created_by_id=admin.id,
                assigned_to_id=m1.id,
                title="Inspect HVAC",
                priority="high",
            )
            t2 = Task(
                community_id=c_eng.id,
                created_by_id=admin.id,
                assigned_to_id=m2.id,
                title="Paint lobby",
                priority="low",
            )
            t_other = Task(
                community_id=c_other.id,
                created_by_id=outsider.id,
                title="Other community task",
            )
            session.add_all([t1, t2, t_other])
            session.commit()

            eng_id = c_eng.id
            other_id = c_other.id
            t1_id = t1.id
            t2_id = t2.id
            t_other_id = t_other.id
            tokens = {
                "admin": create_access_token(admin.id, settings),
                "m1": create_access_token(m1.id, settings),
                "outsider": create_access_token(outsider.id, settings),
            }

        # Unauthenticated -> 401; non-member -> 403
        assert client.get(f"/communities/{eng_id}/tasks").status_code == 401
        assert (
            client.get(
                f"/communities/{eng_id}/tasks",
                headers={"Authorization": f"Bearer {tokens['outsider']}"},
            ).status_code
            == 403
        )

        # Staff (admin) sees all tasks in Engineering
        admin_list = client.get(
            f"/communities/{eng_id}/tasks",
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert admin_list.status_code == 200
        assert {t["title"] for t in admin_list.json()} == {
            "Inspect HVAC",
            "Paint lobby",
        }

        # Member m1 sees ONLY t1 (assigned to m1), not t2
        m1_list = client.get(
            f"/communities/{eng_id}/tasks",
            headers={"Authorization": f"Bearer {tokens['m1']}"},
        )
        assert m1_list.status_code == 200
        assert [t["title"] for t in m1_list.json()] == ["Inspect HVAC"]

        # Detail: m1 can view t1 (200), denied t2 (403), cross-community t_other -> 404
        assert (
            client.get(
                f"/communities/{eng_id}/tasks/{t1_id}",
                headers={"Authorization": f"Bearer {tokens['m1']}"},
            ).status_code
            == 200
        )
        assert (
            client.get(
                f"/communities/{eng_id}/tasks/{t2_id}",
                headers={"Authorization": f"Bearer {tokens['m1']}"},
            ).status_code
            == 403
        )
        assert (
            client.get(
                f"/communities/{other_id}/tasks/{t1_id}",
                headers={"Authorization": f"Bearer {tokens['outsider']}"},
            ).status_code
            == 404
        )
        assert (
            client.get(
                f"/communities/{eng_id}/tasks/{t_other_id}",
                headers={"Authorization": f"Bearer {tokens['admin']}"},
            ).status_code
            == 404
        )
