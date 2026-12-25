"""End-to-end backend tests for auth, roles, cross-community isolation, validation, and workflows."""

from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "e2e_security_workflows.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings)


def _register_and_login(
    client: TestClient, *, email: str, username: str, full_name: str
) -> tuple[int, str]:
    reg = client.post(
        "/auth/register",
        json={
            "email": email,
            "username": username,
            "full_name": full_name,
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/auth/login",
        json={"email": email, "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    return reg.json()["id"], login.json()["access_token"]


def test_full_auth_roles_cross_community_isolation_and_workflows(tmp_path: Path):
    app = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)

        # 1. Auth & Validation checks
        assert (
            client.post(
                "/auth/register",
                json={"email": "bad", "username": "x", "password": "123"},
            ).status_code
            == 422
        )
        owner_a_id, token_owner_a = _register_and_login(
            client,
            email="ownera@notiva.app",
            username="owner_a",
            full_name="Owner A",
        )
        member_a_id, token_member_a = _register_and_login(
            client,
            email="membera@notiva.app",
            username="member_a",
            full_name="Member A",
        )
        admin_b_id, token_admin_b = _register_and_login(
            client,
            email="adminb@notiva.app",
            username="admin_b",
            full_name="Admin B",
        )

        # Invalid login & unauthenticated access rejected
        assert (
            client.post(
                "/auth/login",
                json={"email": "ownera@notiva.app", "password": "wrong"},
            ).status_code
            == 401
        )
        assert client.get("/users/me").status_code == 401

        # Seed two isolated communities: Community A (owner_a, member_a) & Community B (admin_b)
        with app.state.session_factory() as session:
            c_a = Community(name="Alpha", slug="alpha", created_by_id=owner_a_id)
            c_b = Community(name="Beta", slug="beta", created_by_id=admin_b_id)
            session.add_all([c_a, c_b])
            session.flush()
            session.add_all(
                [
                    Membership(
                        user_id=owner_a_id,
                        community_id=c_a.id,
                        role=MembershipRole.OWNER.value,
                    ),
                    Membership(
                        user_id=member_a_id,
                        community_id=c_a.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=admin_b_id,
                        community_id=c_b.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                ]
            )
            session.commit()
            cid_a, cid_b = c_a.id, c_b.id

        h_owner_a = {"Authorization": f"Bearer {token_owner_a}"}
        h_member_a = {"Authorization": f"Bearer {token_member_a}"}
        h_admin_b = {"Authorization": f"Bearer {token_admin_b}"}

        # 2. Announcements workflow + role checks
        assert (
            client.post(
                f"/communities/{cid_a}/announcements",
                json={"title": "Member Blocked", "body": "Nope"},
                headers=h_member_a,
            ).status_code
            == 403
        )
        ann = client.post(
            f"/communities/{cid_a}/announcements",
            json={"title": "Welcome", "body": "Alpha launch!", "publish": True},
            headers=h_owner_a,
        )
        assert ann.status_code == 201
        ann_id = ann.json()["id"]
        assert len(
            client.get(
                f"/communities/{cid_a}/announcements", headers=h_member_a
            ).json()
        ) == 1

        # 3. Events workflow + validation + role checks
        starts = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        ev = client.post(
            f"/communities/{cid_a}/events",
            json={"title": "Alpha Meetup", "starts_at": starts, "capacity": 10},
            headers=h_owner_a,
        )
        assert ev.status_code == 201
        ev_id = ev.json()["id"]
        assert (
            client.post(
                f"/communities/{cid_a}/events/{ev_id}/register",
                headers=h_member_a,
            ).status_code
            == 200
        )
        assert (
            client.delete(
                f"/communities/{cid_a}/events/{ev_id}/register",
                headers=h_member_a,
            ).status_code
            == 200
        )

        # 4. Directory search & privacy
        dir_resp = client.get(
            f"/communities/{cid_a}/residents?q=owner", headers=h_member_a
        )
        assert dir_resp.status_code == 200
        assert dir_resp.json()["total"] == 1
        assert "email" not in dir_resp.json()["items"][0]

        # 5. Issues workflow + status history
        issue = client.post(
            f"/communities/{cid_a}/issues",
            json={"title": "Gate stuck", "description": "North gate"},
            headers=h_member_a,
        )
        assert issue.status_code == 201
        issue_id = issue.json()["id"]
        assert (
            client.patch(
                f"/communities/{cid_a}/issues/{issue_id}/assign",
                json={"assigned_to_id": member_a_id},
                headers=h_owner_a,
            ).status_code
            == 200
        )
        assert (
            client.patch(
                f"/communities/{cid_a}/issues/{issue_id}/status",
                json={"status": "resolved", "note": "Lubricated"},
                headers=h_owner_a,
            ).status_code
            == 200
        )
        hist = client.get(
            f"/communities/{cid_a}/issues/{issue_id}/history",
            headers=h_member_a,
        )
        assert [h["to_status"] for h in hist.json()] == ["open", "resolved"]

        # 6. Tasks workflow + assignee status update
        task = client.post(
            f"/communities/{cid_a}/tasks",
            json={"title": "Inspect gate", "assigned_to_id": member_a_id},
            headers=h_owner_a,
        )
        assert task.status_code == 201
        task_id = task.json()["id"]
        assert (
            client.patch(
                f"/communities/{cid_a}/tasks/{task_id}/status",
                json={"status": "done"},
                headers=h_member_a,
            ).status_code
            == 200
        )

        # 7. Cross-community isolation: admin_b (admin of Community B) is FORBIDDEN in Community A
        for url in (
            f"/communities/{cid_a}/announcements",
            f"/communities/{cid_a}/events",
            f"/communities/{cid_a}/residents",
            f"/communities/{cid_a}/issues",
            f"/communities/{cid_a}/tasks",
        ):
            assert client.get(url, headers=h_admin_b).status_code == 403

        # Requesting Community A's IDs under Community B's path returns 404 (no cross-community leak)
        for url in (
            f"/communities/{cid_b}/announcements/{ann_id}",
            f"/communities/{cid_b}/events/{ev_id}",
            f"/communities/{cid_b}/issues/{issue_id}",
            f"/communities/{cid_b}/tasks/{task_id}",
        ):
            assert client.get(url, headers=h_admin_b).status_code == 404

        # Notifications: member_a has notifications from Community A; admin_b has none
        assert len(client.get("/notifications", headers=h_member_a).json()) >= 1
        assert client.get("/notifications", headers=h_admin_b).json() == []
