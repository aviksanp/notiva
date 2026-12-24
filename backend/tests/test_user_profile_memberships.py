"""Tests for signed-in user profile and community membership endpoints."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "user_profile_memberships_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_user_retrieves_own_profile_and_only_own_memberships(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            alice = User(
                email="alice@notiva.app",
                username="alice",
                full_name="Alice",
                hashed_password=hash_password("StrongPassword123!"),
            )
            bob = User(
                email="bob@notiva.app",
                username="bob",
                full_name="Bob",
                hashed_password=hash_password("StrongPassword123!"),
            )
            charlie = User(
                email="charlie@notiva.app",
                username="charlie",
                hashed_password=hash_password("StrongPassword123!"),
            )
            c_eng = Community(name="Engineering", slug="engineering", creator=alice)
            c_shared = Community(name="General", slug="general", creator=bob)
            c_bob_only = Community(
                name="Design Private",
                slug="design-private",
                is_private=True,
                creator=bob,
            )
            session.add_all([alice, bob, charlie, c_eng, c_shared, c_bob_only])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=alice.id,
                        community_id=c_eng.id,
                        role=MembershipRole.OWNER.value,
                    ),
                    Membership(
                        user_id=alice.id,
                        community_id=c_shared.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=bob.id,
                        community_id=c_shared.id,
                        role=MembershipRole.OWNER.value,
                    ),
                    Membership(
                        user_id=bob.id,
                        community_id=c_bob_only.id,
                        role=MembershipRole.OWNER.value,
                    ),
                ]
            )
            session.commit()

            alice_token = create_access_token(alice.id, settings)
            charlie_token = create_access_token(charlie.id, settings)

        # Unauthenticated -> 401
        assert client.get("/users/me").status_code == 401
        assert client.get("/users/me/memberships").status_code == 401

        # Alice's profile
        profile_resp = client.get(
            "/users/me",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert profile_resp.status_code == 200
        profile = profile_resp.json()
        assert profile["email"] == "alice@notiva.app"
        assert profile["username"] == "alice"
        assert profile["full_name"] == "Alice"
        assert "hashed_password" not in profile

        # Alice's memberships (only Engineering and General, never Design Private)
        memberships_resp = client.get(
            "/users/me/memberships",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert memberships_resp.status_code == 200
        memberships = memberships_resp.json()
        assert len(memberships) == 2
        slugs_and_roles = {
            (m["community"]["slug"], m["role"]) for m in memberships
        }
        assert slugs_and_roles == {
            ("engineering", "owner"),
            ("general", "member"),
        }

        # Charlie has no memberships -> []
        charlie_resp = client.get(
            "/users/me/memberships",
            headers={"Authorization": f"Bearer {charlie_token}"},
        )
        assert charlie_resp.status_code == 200
        assert charlie_resp.json() == []
