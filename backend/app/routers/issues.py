"""Community-scoped issue reporting, assignment, status updates, and history APIs."""

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_admin, require_community_member
from app.models import (
    Issue,
    IssueStatus,
    IssueStatusHistory,
    Membership,
    MembershipRole,
    User,
)
from app.schemas import (
    IssueAssignRequest,
    IssueCreateRequest,
    IssueResponse,
    IssueStatusHistoryResponse,
    IssueStatusUpdateRequest,
)
from app.services.notifications import dispatch_community_notification

router = APIRouter(
    prefix="/communities/{community_id}/issues",
    tags=["Issues"],
)


def _is_staff(membership: Membership) -> bool:
    return membership.role in {
        MembershipRole.OWNER.value,
        MembershipRole.ADMIN.value,
    }


def _get_scoped_issue(db: Session, community_id: int, issue_id: int) -> Issue:
    stmt = (
        select(Issue)
        .options(
            selectinload(Issue.reporter),
            selectinload(Issue.assignee),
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


def _assert_can_view_issue(issue: Issue, membership: Membership) -> None:
    if _is_staff(membership):
        return
    if (
        issue.reporter_id == membership.user_id
        or issue.assigned_to_id == membership.user_id
    ):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Not authorized to view this issue",
    )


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
    summary="List permitted issues in an authorized community",
)
def list_community_issues(
    community_id: int,
    mine: bool = Query(default=False),
    assigned_to_me: bool = Query(default=False),
    status_filter: IssueStatus | None = Query(default=None, alias="status"),
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> list[Issue]:
    """List issues the signed-in user is permitted to view."""
    stmt = (
        select(Issue)
        .options(
            selectinload(Issue.reporter),
            selectinload(Issue.assignee),
            selectinload(Issue.status_history).selectinload(
                IssueStatusHistory.changed_by
            ),
        )
        .where(Issue.community_id == community_id)
    )

    if not _is_staff(membership):
        stmt = stmt.where(
            or_(
                Issue.reporter_id == membership.user_id,
                Issue.assigned_to_id == membership.user_id,
            )
        )

    if mine:
        stmt = stmt.where(Issue.reporter_id == membership.user_id)
    if assigned_to_me:
        stmt = stmt.where(Issue.assigned_to_id == membership.user_id)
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
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> Issue:
    """Return a single issue if the user is permitted to view it."""
    issue = _get_scoped_issue(db, community_id, issue_id)
    _assert_can_view_issue(issue, membership)
    return issue


@router.patch(
    "/{issue_id}/assign",
    response_model=IssueResponse,
    summary="Assign or unassign an issue (staff/admin only)",
)
def assign_issue(
    community_id: int,
    issue_id: int,
    payload: IssueAssignRequest,
    request: Request,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Issue:
    """Assign an issue to an active member of the community, or unassign it."""
    issue = _get_scoped_issue(db, community_id, issue_id)

    if payload.assigned_to_id is not None:
        target_membership = db.scalar(
            select(Membership)
            .join(User, User.id == Membership.user_id)
            .where(
                Membership.community_id == community_id,
                Membership.user_id == payload.assigned_to_id,
                User.is_active.is_(True),
            )
        )
        if target_membership is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Assignee must be an active member of this community",
            )

    issue.assigned_to_id = payload.assigned_to_id
    db.commit()
    if payload.assigned_to_id is not None and payload.assigned_to_id != membership.user_id:
        dispatch_community_notification(
            db,
            community_id,
            [payload.assigned_to_id],
            notification_type="issue_assigned",
            title=f"Issue Assigned: {issue.title}",
            body="You have been assigned to a community issue.",
            push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
        )
    db.expire_all()
    return _get_scoped_issue(db, community_id, issue.id)


@router.patch(
    "/{issue_id}/status",
    response_model=IssueResponse,
    summary="Update issue status and record transition in history",
)
def update_issue_status(
    community_id: int,
    issue_id: int,
    payload: IssueStatusUpdateRequest,
    request: Request,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> Issue:
    """Update an issue's status with role checks and append a history entry."""
    issue = _get_scoped_issue(db, community_id, issue_id)
    is_staff_or_assignee = _is_staff(membership) or (
        issue.assigned_to_id == membership.user_id
    )
    is_reporter_closing = (
        issue.reporter_id == membership.user_id
        and payload.status == IssueStatus.CLOSED.value
    )

    if not (is_staff_or_assignee or is_reporter_closing):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update issue status",
        )

    previous_status = issue.status
    issue.status = payload.status
    history_entry = IssueStatusHistory(
        issue_id=issue.id,
        changed_by_id=membership.user_id,
        from_status=previous_status,
        to_status=payload.status,
        note=payload.note.strip() if payload.note else None,
    )
    db.add(history_entry)
    db.commit()
    recipients = [
        uid
        for uid in (issue.reporter_id, issue.assigned_to_id)
        if uid is not None and uid != membership.user_id
    ]
    dispatch_community_notification(
        db,
        community_id,
        recipients,
        notification_type="issue_status",
        title=f"Issue Updated: {issue.title}",
        body=f"Status changed from {previous_status} to {payload.status}.",
        push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
    )
    db.expire_all()
    return _get_scoped_issue(db, community_id, issue.id)


@router.get(
    "/{issue_id}/history",
    response_model=list[IssueStatusHistoryResponse],
    summary="Get traceable status history for a permitted issue",
)
def get_issue_status_history(
    community_id: int,
    issue_id: int,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> list[IssueStatusHistory]:
    """Return chronological status history entries for a permitted issue."""
    issue = _get_scoped_issue(db, community_id, issue_id)
    _assert_can_view_issue(issue, membership)
    return list(issue.status_history)
