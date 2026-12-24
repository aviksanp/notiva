"""Tests for Issue and IssueStatusHistory models and resident reporting APIs."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "issues_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_resident_reports_issue_with_traceable_status_history(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            alice = User(
                email="alice@notiva.app",
                username="alice",
                hashed_password=hash_password("StrongPassword123!"),
            )
            outsider = User(
                email="outsider@notiva.app",
                username="outsider",
                hashed_password=hash_password("StrongPassword123!"),
            )
            c_eng = Community(name="Engineering", slug="engineering", creator=alice)
            c_other = Community(name="Other", slug="other", creator=outsider)
            session.add_all([alice, outsider, c_eng, c_other])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=alice.id,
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
            session.commit()

            eng_id = c_eng.id
            other_id = c_other.id
            alice_id = alice.id
            alice_token = create_access_token(alice.id, settings)
            outsider_token = create_access_token(outsider.id, settings)

        # Unauthenticated -> 401; non-member -> 403
        assert (
            client.post(
                f"/communities/{eng_id}/issues",
                json={"title": "No auth", "description": "Blocked"},
            ).status_code
            == 401
        )
        assert (
            client.post(
                f"/communities/{eng_id}/issues",
                json={"title": "Outsider", "description": "Blocked"},
                headers={"Authorization": f"Bearer {outsider_token}"},
            ).status_code
            == 403
        )

        # Resident reports an issue
        create_resp = client.post(
            f"/communities/{eng_id}/issues",
            json={
                "title": "Elevator light flickering",
                "description": "2nd floor lobby elevator light flickers.",
                "category": "Maintenance",
                "priority": "high",
            },
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert create_resp.status_code == 201
        issue = create_resp.json()
        issue_id = issue["id"]
        assert issue["status"] == "open"
        assert issue["priority"] == "high"
        assert issue["reporter_id"] == alice_id
        assert len(issue["status_history"]) == 1
        assert issue["status_history"][0]["from_status"] is None
        assert issue["status_history"][0]["to_status"] == "open"
        assert issue["status_history"][0]["changed_by_id"] == alice_id
        assert issue["status_history"][0]["note"] == "Issue reported"

        # List and detail return the issue with history
        list_resp = client.get(
            f"/communities/{eng_id}/issues?mine=true",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert list_resp.status_code == 200
        assert len(list_resp.json()) == 1

        detail_resp = client.get(
            f"/communities/{eng_id}/issues/{issue_id}",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert detail_resp.status_code == 200
        assert len(detail_resp.json()["status_history"]) == 1

        # Cross-community isolation -> 404
        assert (
            client.get(
                f"/communities/{other_id}/issues/{issue_id}",
                headers={"Authorization": f"Bearer {outsider_token}"},
            ).status_code
            == 404
        )
