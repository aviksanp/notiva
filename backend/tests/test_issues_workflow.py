"""Tests for issue assignment, permitted listing, status updates, and history APIs."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "issues_workflow_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_issue_assignment_permitted_listing_status_updates_and_history(
    tmp_path: Path,
):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            admin = User(
                email="admin@notiva.app",
                username="admin",
                hashed_password=hash_password("StrongPassword123!"),
            )
            resident_a = User(
                email="a@notiva.app",
                username="resident_a",
                hashed_password=hash_password("StrongPassword123!"),
            )
            resident_b = User(
                email="b@notiva.app",
                username="resident_b",
                hashed_password=hash_password("StrongPassword123!"),
            )
            outsider = User(
                email="outsider@notiva.app",
                username="outsider",
                hashed_password=hash_password("StrongPassword123!"),
            )
            community = Community(name="Engineering", slug="engineering", creator=admin)
            session.add_all([admin, resident_a, resident_b, outsider, community])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=admin.id,
                        community_id=community.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                    Membership(
                        user_id=resident_a.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=resident_b.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                ]
            )
            session.commit()

            cid = community.id
            admin_id = admin.id
            outsider_id = outsider.id
            tokens = {
                "admin": create_access_token(admin.id, settings),
                "a": create_access_token(resident_a.id, settings),
                "b": create_access_token(resident_b.id, settings),
            }

        # Resident A reports an issue
        r_a = client.post(
            f"/communities/{cid}/issues",
            json={"title": "Leaky pipe", "description": "Basement pipe leak"},
            headers={"Authorization": f"Bearer {tokens['a']}"},
        )
        assert r_a.status_code == 201
        issue_a_id = r_a.json()["id"]

        # Permitted listing: Resident B does NOT see Resident A's issue; Admin sees it
        list_b = client.get(
            f"/communities/{cid}/issues",
            headers={"Authorization": f"Bearer {tokens['b']}"},
        )
        assert list_b.status_code == 200
        assert list_b.json() == []

        list_admin = client.get(
            f"/communities/{cid}/issues",
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert len(list_admin.json()) == 1

        # Resident B denied viewing Resident A's issue detail & history -> 403
        assert (
            client.get(
                f"/communities/{cid}/issues/{issue_a_id}",
                headers={"Authorization": f"Bearer {tokens['b']}"},
            ).status_code
            == 403
        )
        assert (
            client.get(
                f"/communities/{cid}/issues/{issue_a_id}/history",
                headers={"Authorization": f"Bearer {tokens['b']}"},
            ).status_code
            == 403
        )

        # Assignment: regular member denied (403); outsider rejected (400); admin assigns to self (200)
        assert (
            client.patch(
                f"/communities/{cid}/issues/{issue_a_id}/assign",
                json={"assigned_to_id": admin_id},
                headers={"Authorization": f"Bearer {tokens['a']}"},
            ).status_code
            == 403
        )
        assert (
            client.patch(
                f"/communities/{cid}/issues/{issue_a_id}/assign",
                json={"assigned_to_id": outsider_id},
                headers={"Authorization": f"Bearer {tokens['admin']}"},
            ).status_code
            == 400
        )
        assign_resp = client.patch(
            f"/communities/{cid}/issues/{issue_a_id}/assign",
            json={"assigned_to_id": admin_id},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert assign_resp.status_code == 200
        assert assign_resp.json()["assigned_to_id"] == admin_id
        assert assign_resp.json()["assignee"]["username"] == "admin"

        # Status update: Resident A cannot move to in_progress (403), Admin can (200)
        assert (
            client.patch(
                f"/communities/{cid}/issues/{issue_a_id}/status",
                json={"status": "in_progress"},
                headers={"Authorization": f"Bearer {tokens['a']}"},
            ).status_code
            == 403
        )

        s1 = client.patch(
            f"/communities/{cid}/issues/{issue_a_id}/status",
            json={"status": "in_progress", "note": "Plumber dispatched"},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert s1.status_code == 200
        assert s1.json()["status"] == "in_progress"

        s2 = client.patch(
            f"/communities/{cid}/issues/{issue_a_id}/status",
            json={"status": "resolved", "note": "Pipe replaced"},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert s2.status_code == 200
        assert s2.json()["status"] == "resolved"

        # Both Resident A (reporter) and Admin see the full 3-step history
        hist_a = client.get(
            f"/communities/{cid}/issues/{issue_a_id}/history",
            headers={"Authorization": f"Bearer {tokens['a']}"},
        )
        assert hist_a.status_code == 200
        entries = hist_a.json()
        assert [(e["from_status"], e["to_status"], e["note"]) for e in entries] == [
            (None, "open", "Issue reported"),
            ("open", "in_progress", "Plumber dispatched"),
            ("in_progress", "resolved", "Pipe replaced"),
        ]
