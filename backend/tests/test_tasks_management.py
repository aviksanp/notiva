"""Tests for task creation, editing, assignment, and status updates with role/assignee checks."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "tasks_mgmt_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_organizers_manage_tasks_and_assignees_update_status(tmp_path: Path):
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
            community = Community(name="Engineering", slug="engineering", creator=admin)
            session.add_all([admin, m1, m2, outsider, community])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=admin.id,
                        community_id=community.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                    Membership(
                        user_id=m1.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=m2.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                ]
            )
            session.commit()

            cid = community.id
            m1_id = m1.id
            outsider_id = outsider.id
            tokens = {
                "admin": create_access_token(admin.id, settings),
                "m1": create_access_token(m1.id, settings),
                "m2": create_access_token(m2.id, settings),
            }

        # Regular member cannot create tasks -> 403
        assert (
            client.post(
                f"/communities/{cid}/tasks",
                json={"title": "Blocked"},
                headers={"Authorization": f"Bearer {tokens['m1']}"},
            ).status_code
            == 403
        )

        # Organizer creates a task
        create_resp = client.post(
            f"/communities/{cid}/tasks",
            json={
                "title": "Check fire exits",
                "description": "Verify all exits on floors 1-3.",
                "priority": "high",
            },
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert create_resp.status_code == 201
        task_id = create_resp.json()["id"]
        assert create_resp.json()["status"] == "todo"

        # Organizer edits task
        edit_resp = client.patch(
            f"/communities/{cid}/tasks/{task_id}",
            json={"title": "Check fire exits (All floors)"},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert edit_resp.status_code == 200
        assert edit_resp.json()["title"] == "Check fire exits (All floors)"

        # Member cannot assign -> 403; assigning outsider -> 400; organizer assigns to m1 -> 200
        assert (
            client.patch(
                f"/communities/{cid}/tasks/{task_id}/assign",
                json={"assigned_to_id": m1_id},
                headers={"Authorization": f"Bearer {tokens['m1']}"},
            ).status_code
            == 403
        )
        assert (
            client.patch(
                f"/communities/{cid}/tasks/{task_id}/assign",
                json={"assigned_to_id": outsider_id},
                headers={"Authorization": f"Bearer {tokens['admin']}"},
            ).status_code
            == 400
        )
        assign_resp = client.patch(
            f"/communities/{cid}/tasks/{task_id}/assign",
            json={"assigned_to_id": m1_id},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert assign_resp.status_code == 200
        assert assign_resp.json()["assigned_to_id"] == m1_id
        assert assign_resp.json()["assignee"]["username"] == "m1"

        # Unassigned member m2 cannot update status -> 403
        assert (
            client.patch(
                f"/communities/{cid}/tasks/{task_id}/status",
                json={"status": "in_progress"},
                headers={"Authorization": f"Bearer {tokens['m2']}"},
            ).status_code
            == 403
        )

        # Assignee m1 updates status -> 200
        s1 = client.patch(
            f"/communities/{cid}/tasks/{task_id}/status",
            json={"status": "in_progress"},
            headers={"Authorization": f"Bearer {tokens['m1']}"},
        )
        assert s1.status_code == 200
        assert s1.json()["status"] == "in_progress"

        s2 = client.patch(
            f"/communities/{cid}/tasks/{task_id}/status",
            json={"status": "done"},
            headers={"Authorization": f"Bearer {tokens['m1']}"},
        )
        assert s2.status_code == 200
        assert s2.json()["status"] == "done"
