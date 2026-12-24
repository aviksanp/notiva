"""Tests for community resident directory search, pagination, and privacy."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "directory_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_resident_directory_search_pagination_and_privacy(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            alice = User(
                email="alice.private@secret-domain.com",
                username="alice",
                full_name="Alice Johnson",
                hashed_password=hash_password("StrongPassword123!"),
            )
            bob = User(
                email="bob.private@secret-domain.com",
                username="bob",
                full_name="Bob Builder",
                hashed_password=hash_password("StrongPassword123!"),
            )
            carol = User(
                email="carol.private@secret-domain.com",
                username="carol",
                full_name="Carol Lee",
                hashed_password=hash_password("StrongPassword123!"),
            )
            inactive = User(
                email="inactive@notiva.app",
                username="inactive_user",
                full_name="Inactive User",
                hashed_password=hash_password("StrongPassword123!"),
                is_active=False,
            )
            outsider = User(
                email="outsider@notiva.app",
                username="outsider",
                full_name="Outsider",
                hashed_password=hash_password("StrongPassword123!"),
            )
            community = Community(name="Engineering", slug="engineering", creator=alice)
            session.add_all([alice, bob, carol, inactive, outsider, community])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=alice.id,
                        community_id=community.id,
                        role=MembershipRole.OWNER.value,
                    ),
                    Membership(
                        user_id=bob.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=carol.id,
                        community_id=community.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                    Membership(
                        user_id=inactive.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                ]
            )
            session.commit()

            cid = community.id
            alice_token = create_access_token(alice.id, settings)
            outsider_token = create_access_token(outsider.id, settings)

        # Unauthenticated -> 401; non-member -> 403
        assert client.get(f"/communities/{cid}/residents").status_code == 401
        assert (
            client.get(
                f"/communities/{cid}/residents",
                headers={"Authorization": f"Bearer {outsider_token}"},
            ).status_code
            == 403
        )

        # Paginated listing (limit=2, offset=0 -> alice, bob; total=3 active)
        page1 = client.get(
            f"/communities/{cid}/residents?limit=2&offset=0",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert page1.status_code == 200
        body1 = page1.json()
        assert body1["total"] == 3
        assert body1["limit"] == 2
        assert body1["offset"] == 0
        assert [item["username"] for item in body1["items"]] == ["alice", "bob"]

        # Privacy check: no email, hashed_password, or is_active exposed
        first = body1["items"][0]
        assert set(first.keys()) == {
            "user_id",
            "username",
            "full_name",
            "role",
            "joined_at",
        }

        # Page 2 -> carol
        page2 = client.get(
            f"/communities/{cid}/residents?limit=2&offset=2",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert [item["username"] for item in page2.json()["items"]] == ["carol"]

        # Search by full_name ("builder") -> bob
        search_resp = client.get(
            f"/communities/{cid}/residents?q=builder",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert search_resp.status_code == 200
        assert search_resp.json()["total"] == 1
        assert search_resp.json()["items"][0]["username"] == "bob"

        # Searching by private email domain must NOT match
        email_probe = client.get(
            f"/communities/{cid}/residents?q=secret-domain",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert email_probe.status_code == 200
        assert email_probe.json()["total"] == 0
        assert email_probe.json()["items"] == []
