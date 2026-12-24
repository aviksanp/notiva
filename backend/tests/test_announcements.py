"""Tests for Announcement model, community-scoped list, and detail APIs."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Announcement, Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "announcements_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_authorized_member_retrieves_only_own_community_announcements(tmp_path: Path):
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
            c_eng = Community(name="Engineering", slug="engineering", creator=alice)
            c_design = Community(name="Design", slug="design", creator=bob)
            session.add_all([alice, bob, c_eng, c_design])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=alice.id,
                        community_id=c_eng.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=bob.id,
                        community_id=c_design.id,
                        role=MembershipRole.OWNER.value,
                    ),
                ]
            )
            a_regular = Announcement(
                community_id=c_eng.id,
                author_id=alice.id,
                title="Sprint Kickoff",
                body="Kickoff at 10am.",
                is_pinned=False,
            )
            a_pinned = Announcement(
                community_id=c_eng.id,
                author_id=alice.id,
                title="Pinned Policy",
                body="Read before deploying.",
                is_pinned=True,
            )
            b_secret = Announcement(
                community_id=c_design.id,
                author_id=bob.id,
                title="Design Secret",
                body="Only for design members.",
                is_pinned=False,
            )
            session.add_all([a_regular, a_pinned, b_secret])
            session.commit()

            eng_id = c_eng.id
            design_id = c_design.id
            eng_ann_id = a_pinned.id
            design_ann_id = b_secret.id
            alice_token = create_access_token(alice.id, settings)

        # Unauthenticated -> 401
        assert client.get(f"/communities/{eng_id}/announcements").status_code == 401

        # Authorized member of Engineering lists only Engineering announcements (pinned first)
        list_resp = client.get(
            f"/communities/{eng_id}/announcements",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert list_resp.status_code == 200
        items = list_resp.json()
        assert [item["title"] for item in items] == ["Pinned Policy", "Sprint Kickoff"]
        assert items[0]["author"]["username"] == "alice"

        # Detail for Engineering announcement -> 200
        detail_resp = client.get(
            f"/communities/{eng_id}/announcements/{eng_ann_id}",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert detail_resp.status_code == 200
        assert detail_resp.json()["title"] == "Pinned Policy"

        # Cross-community ID under Engineering path -> 404
        cross_resp = client.get(
            f"/communities/{eng_id}/announcements/{design_ann_id}",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert cross_resp.status_code == 404

        # Non-member accessing Design announcements -> 403
        forbidden_list = client.get(
            f"/communities/{design_id}/announcements",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert forbidden_list.status_code == 403

        forbidden_detail = client.get(
            f"/communities/{design_id}/announcements/{design_ann_id}",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert forbidden_detail.status_code == 403
