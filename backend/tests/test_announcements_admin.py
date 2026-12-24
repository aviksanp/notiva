"""Tests for admin-authorized announcement creation, editing, publishing, and archiving."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "announcements_admin_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_admin_and_owner_manage_announcement_lifecycle(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            owner = User(
                email="owner@notiva.app",
                username="owner",
                hashed_password=hash_password("StrongPassword123!"),
            )
            admin = User(
                email="admin@notiva.app",
                username="admin",
                hashed_password=hash_password("StrongPassword123!"),
            )
            member = User(
                email="member@notiva.app",
                username="member",
                hashed_password=hash_password("StrongPassword123!"),
            )
            outsider = User(
                email="outsider@notiva.app",
                username="outsider",
                hashed_password=hash_password("StrongPassword123!"),
            )
            community = Community(name="Engineering", slug="engineering", creator=owner)
            session.add_all([owner, admin, member, outsider, community])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=owner.id,
                        community_id=community.id,
                        role=MembershipRole.OWNER.value,
                    ),
                    Membership(
                        user_id=admin.id,
                        community_id=community.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                    Membership(
                        user_id=member.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                ]
            )
            session.commit()

            cid = community.id
            tokens = {
                "owner": create_access_token(owner.id, settings),
                "admin": create_access_token(admin.id, settings),
                "member": create_access_token(member.id, settings),
                "outsider": create_access_token(outsider.id, settings),
            }

        # Admin creates a draft announcement
        create_resp = client.post(
            f"/communities/{cid}/announcements",
            json={
                "title": "Release v1.0",
                "body": "Initial release notes.",
                "is_pinned": True,
                "publish": False,
            },
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert create_resp.status_code == 201
        ann = create_resp.json()
        ann_id = ann["id"]
        assert ann["status"] == "draft"
        assert ann["published_at"] is None
        assert ann["is_pinned"] is True

        # Admin edits the announcement
        edit_resp = client.patch(
            f"/communities/{cid}/announcements/{ann_id}",
            json={"title": "Release v1.0 (Updated)", "body": "Updated notes."},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert edit_resp.status_code == 200
        assert edit_resp.json()["title"] == "Release v1.0 (Updated)"

        # Owner publishes the announcement
        pub_resp = client.post(
            f"/communities/{cid}/announcements/{ann_id}/publish",
            headers={"Authorization": f"Bearer {tokens['owner']}"},
        )
        assert pub_resp.status_code == 200
        assert pub_resp.json()["status"] == "published"
        assert pub_resp.json()["published_at"] is not None

        # Admin archives the announcement (also unpins it)
        arch_resp = client.post(
            f"/communities/{cid}/announcements/{ann_id}/archive",
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert arch_resp.status_code == 200
        assert arch_resp.json()["status"] == "archived"
        assert arch_resp.json()["archived_at"] is not None
        assert arch_resp.json()["is_pinned"] is False

        # Unauthorized roles (member & outsider) are denied on all admin actions
        for role_key in ("member", "outsider"):
            headers = {"Authorization": f"Bearer {tokens[role_key]}"}
            assert (
                client.post(
                    f"/communities/{cid}/announcements",
                    json={"title": "Blocked", "body": "No access"},
                    headers=headers,
                ).status_code
                == 403
            )
            assert (
                client.patch(
                    f"/communities/{cid}/announcements/{ann_id}",
                    json={"title": "Blocked"},
                    headers=headers,
                ).status_code
                == 403
            )
            assert (
                client.post(
                    f"/communities/{cid}/announcements/{ann_id}/publish",
                    headers=headers,
                ).status_code
                == 403
            )
            assert (
                client.post(
                    f"/communities/{cid}/announcements/{ann_id}/archive",
                    headers=headers,
                ).status_code
                == 403
            )
