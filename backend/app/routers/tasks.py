"""Community-scoped task read APIs with permitted-scope enforcement."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_member
from app.models import Membership, MembershipRole, Task, TaskStatus
from app.schemas import TaskResponse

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
