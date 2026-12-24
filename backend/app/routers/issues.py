"""Community-scoped resident issue reporting and status history endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_member
from app.models import Issue, IssueStatus, IssueStatusHistory, Membership
from app.schemas import IssueCreateRequest, IssueResponse

router = APIRouter(
    prefix="/communities/{community_id}/issues",
    tags=["Issues"],
)


def _get_scoped_issue(db: Session, community_id: int, issue_id: int) -> Issue:
    stmt = (
        select(Issue)
        .options(
            selectinload(Issue.reporter),
            selectinload(Issue.status_history).selectinload(
                IssueStatusHistory.changed_by
            ),
        )
        .where(Issue.id == issue_id, Issue.community_id == community_id)
    )
    issue = db.scalar(stmt)
    if issue is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Issue not found",
        )
    return issue


@router.post(
    "",
    response_model=IssueResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Report a new issue in an authorized community",
)
def report_issue(
    community_id: int,
    payload: IssueCreateRequest,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> Issue:
    """Create an issue and record its initial open status history entry."""
    issue = Issue(
        community_id=community_id,
        reporter_id=membership.user_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category.strip() if payload.category else None,
        priority=payload.priority,
        status=IssueStatus.OPEN.value,
    )
    db.add(issue)
    db.flush()

    initial_history = IssueStatusHistory(
        issue_id=issue.id,
        changed_by_id=membership.user_id,
        from_status=None,
        to_status=IssueStatus.OPEN.value,
        note="Issue reported",
    )
    db.add(initial_history)
    db.commit()
    return _get_scoped_issue(db, community_id, issue.id)


@router.get(
    "",
    response_model=list[IssueResponse],
    summary="List issues in an authorized community",
)
def list_community_issues(
    community_id: int,
    mine: bool = Query(default=False),
    status_filter: IssueStatus | None = Query(default=None, alias="status"),
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> list[Issue]:
    """List issues belonging to the community (optionally filtered by reporter or status)."""
    stmt = (
        select(Issue)
        .options(
            selectinload(Issue.reporter),
            selectinload(Issue.status_history).selectinload(
                IssueStatusHistory.changed_by
            ),
        )
        .where(Issue.community_id == community_id)
    )
    if mine:
        stmt = stmt.where(Issue.reporter_id == membership.user_id)
    if status_filter is not None:
        stmt = stmt.where(Issue.status == status_filter.value)

    stmt = stmt.order_by(Issue.created_at.desc(), Issue.id.desc())
    return list(db.scalars(stmt).all())


@router.get(
    "/{issue_id}",
    response_model=IssueResponse,
    summary="Get an issue and its traceable status history",
)
def get_community_issue(
    community_id: int,
    issue_id: int,
    _membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> Issue:
    """Return a single community issue with its full status history."""
    return _get_scoped_issue(db, community_id, issue_id)
