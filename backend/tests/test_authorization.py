"""Tests for active user resolution, membership checks, and role authorization."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "authz_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    app = create_app(settings)
    return app, settings


def test_inactive_user_with_valid_token_is_rejected(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            user = User(
                email="deactivated@notiva.app",
                username="deactivated",
                hashed_password=hash_password("StrongPassword123!"),
                is_active=False,
            )
            session.add(user)
            session.commit()
            user_id = user.id

        token = create_access_token(subject=user_id, settings=settings)
        resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 403
        assert resp.json()["detail"] == "Inactive user account"


def test_community_membership_and_role_enforcement(tmp_path: Path):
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
            community = Community(name="Core", slug="core", creator=owner)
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

        # Unauthenticated -> 401
        assert client.get(f"/communities/{cid}/membership").status_code == 401

        # Unknown community -> 404
        assert (
            client.get(
                "/communities/99999/membership",
                headers={"Authorization": f"Bearer {tokens['owner']}"},
            ).status_code
            == 404
        )

        # Outsider -> 403 on member, admin, owner routes
        assert (
            client.get(
                f"/communities/{cid}/membership",
                headers={"Authorization": f"Bearer {tokens['outsider']}"},
            ).status_code
            == 403
        )

        # Member -> 200 on member route, 403 on admin & owner routes
        member_resp = client.get(
            f"/communities/{cid}/membership",
            headers={"Authorization": f"Bearer {tokens['member']}"},
        )
        assert member_resp.status_code == 200
        assert member_resp.json()["role"] == "member"
        assert (
            client.patch(
                f"/communities/{cid}",
                json={"name": "Nope"},
                headers={"Authorization": f"Bearer {tokens['member']}"},
            ).status_code
            == 403
        )
        assert (
            client.delete(
                f"/communities/{cid}",
                headers={"Authorization": f"Bearer {tokens['member']}"},
            ).status_code
            == 403
        )

        # Admin -> 200 on admin route, 403 on owner route
        admin_patch = client.patch(
            f"/communities/{cid}",
            json={"name": "Core Updated"},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert admin_patch.status_code == 200
        assert admin_patch.json()["name"] == "Core Updated"
        assert (
            client.delete(
                f"/communities/{cid}",
                headers={"Authorization": f"Bearer {tokens['admin']}"},
            ).status_code
            == 403
        )

        # Owner -> 204 on owner route
        owner_del = client.delete(
            f"/communities/{cid}",
            headers={"Authorization": f"Bearer {tokens['owner']}"},
        )
        assert owner_del.status_code == 204
