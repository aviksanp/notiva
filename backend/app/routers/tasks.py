"""Community-scoped task read, organizer management, and status update APIs."""

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_admin, require_community_member
from app.models import Issue, Membership, MembershipRole, Task, TaskStatus, User
from app.schemas import (
    TaskAssignRequest,
    TaskCreateRequest,
    TaskResponse,
    TaskStatusUpdateRequest,
    TaskUpdateRequest,
)
from app.services.notifications import dispatch_community_notification

router = APIRouter(
    prefix="/communities/{community_id}/tasks",
    tags=["Tasks"],
)


def _is_staff(membership: Membership) -> bool:
    return membership.role in {
        MembershipRole.OWNER.value,
        MembershipRole.ADMIN.value,
    }


def _get_scoped_task(db: Session, community_id: int, task_id: int) -> Task:
    stmt = (
        select(Task)
        .options(
            selectinload(Task.creator),
            selectinload(Task.assignee),
        )
        .where(Task.id == task_id, Task.community_id == community_id)
    )
    task = db.scalar(stmt)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found",
        )
    return task


def _assert_can_view_task(task: Task, membership: Membership) -> None:
    if _is_staff(membership):
        return
    if (
        task.assigned_to_id == membership.user_id
        or task.created_by_id == membership.user_id
    ):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Not authorized to view this task",
    )


def _validate_assignee(
    db: Session, community_id: int, assigned_to_id: int | None
) -> None:
    if assigned_to_id is None:
        return
    target_membership = db.scalar(
        select(Membership)
        .join(User, User.id == Membership.user_id)
        .where(
            Membership.community_id == community_id,
            Membership.user_id == assigned_to_id,
            User.is_active.is_(True),
        )
    )
    if target_membership is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Assignee must be an active member of this community",
        )


def _validate_issue(db: Session, community_id: int, issue_id: int | None) -> None:
    if issue_id is None:
        return
    issue = db.scalar(
        select(Issue).where(
            Issue.id == issue_id, Issue.community_id == community_id
        )
    )
    if issue is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Linked issue must belong to this community",
        )


@router.get(
    "",
    response_model=list[TaskResponse],
    summary="List tasks within the authorized community and permitted scope",
)
def list_community_tasks(
    community_id: int,
    assigned_to_me: bool = Query(default=False),
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> list[Task]:
    """Return tasks the signed-in member is permitted to view."""
    stmt = (
        select(Task)
        .options(
            selectinload(Task.creator),
            selectinload(Task.assignee),
        )
        .where(Task.community_id == community_id)
    )

    if not _is_staff(membership):
        stmt = stmt.where(
            or_(
                Task.assigned_to_id == membership.user_id,
                Task.created_by_id == membership.user_id,
            )
        )

    if assigned_to_me:
        stmt = stmt.where(Task.assigned_to_id == membership.user_id)
    if status_filter is not None:
        stmt = stmt.where(Task.status == status_filter.value)

    stmt = stmt.order_by(Task.created_at.desc(), Task.id.desc())
    return list(db.scalars(stmt).all())


@router.get(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Get task details within the authorized community and permitted scope",
)
def get_community_task(
    community_id: int,
    task_id: int,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> Task:
    """Return a single task if it belongs to the community and is permitted."""
    task = _get_scoped_task(db, community_id, task_id)
    _assert_can_view_task(task, membership)
    return task


@router.post(
    "",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a community task (organizer/admin only)",
)
def create_community_task(
    community_id: int,
    payload: TaskCreateRequest,
    request: Request,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Task:
    """Create a task in the community with optional assignee and linked issue."""
    _validate_assignee(db, community_id, payload.assigned_to_id)
    _validate_issue(db, community_id, payload.issue_id)

    task = Task(
        community_id=community_id,
        created_by_id=membership.user_id,
        assigned_to_id=payload.assigned_to_id,
        issue_id=payload.issue_id,
        title=payload.title.strip(),
        description=payload.description,
        priority=payload.priority,
        due_at=payload.due_at,
        status=TaskStatus.TODO.value,
    )
    db.add(task)
    db.commit()
    if payload.assigned_to_id is not None and payload.assigned_to_id != membership.user_id:
        dispatch_community_notification(
            db,
            community_id,
            [payload.assigned_to_id],
            notification_type="task_assigned",
            title=f"Task Assigned: {task.title}",
            body="You have been assigned a new community task.",
            push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
        )
    return _get_scoped_task(db, community_id, task.id)


@router.patch(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Edit a community task (organizer/admin only)",
)
def update_community_task(
    community_id: int,
    task_id: int,
    payload: TaskUpdateRequest,
    _membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Task:
    """Edit task title, description, priority, or due date."""
    task = _get_scoped_task(db, community_id, task_id)
    if payload.title is not None:
        task.title = payload.title.strip()
    if payload.description is not None:
        task.description = payload.description
    if payload.priority is not None:
        task.priority = payload.priority
    if payload.due_at is not None:
        task.due_at = payload.due_at

    db.commit()
    db.expire_all()
    return _get_scoped_task(db, community_id, task.id)


@router.patch(
    "/{task_id}/assign",
    response_model=TaskResponse,
    summary="Assign or unassign a task (organizer/admin only)",
)
def assign_community_task(
    community_id: int,
    task_id: int,
    payload: TaskAssignRequest,
    request: Request,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Task:
    """Assign a task to an active community member, or unassign it."""
    task = _get_scoped_task(db, community_id, task_id)
    _validate_assignee(db, community_id, payload.assigned_to_id)
    task.assigned_to_id = payload.assigned_to_id
    db.commit()
    if payload.assigned_to_id is not None and payload.assigned_to_id != membership.user_id:
        dispatch_community_notification(
            db,
            community_id,
            [payload.assigned_to_id],
            notification_type="task_assigned",
            title=f"Task Assigned: {task.title}",
            body="You have been assigned to a community task.",
            push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
        )
    db.expire_all()
    return _get_scoped_task(db, community_id, task.id)


@router.patch(
    "/{task_id}/status",
    response_model=TaskResponse,
    summary="Update task status (organizer/admin or assigned member)",
)
def update_community_task_status(
    community_id: int,
    task_id: int,
    payload: TaskStatusUpdateRequest,
    request: Request,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> Task:
    """Update a task's status when authorized as organizer or assignee."""
    task = _get_scoped_task(db, community_id, task_id)
    if not (_is_staff(membership) or task.assigned_to_id == membership.user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update task status",
        )

    task.status = payload.status
    db.commit()
    recipients = [
        uid
        for uid in (task.created_by_id, task.assigned_to_id)
        if uid is not None and uid != membership.user_id
    ]
    dispatch_community_notification(
        db,
        community_id,
        recipients,
        notification_type="task_status",
        title=f"Task Updated: {task.title}",
        body=f"Task status changed to {payload.status}.",
        push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
    )
    db.expire_all()
    return _get_scoped_task(db, community_id, task.id)
