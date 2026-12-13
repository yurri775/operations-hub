"""Filtres communs au pilotage et aux listes détaillées."""

import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Any

from fastapi import Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import ColumnElement, Select, func
from sqlalchemy.orm import InstrumentedAttribute, Session


@dataclass(frozen=True)
class ReportingFilters:
    date_from: date | None = None
    date_to: date | None = None
    team_id: uuid.UUID | None = None
    category_id: uuid.UUID | None = None

    def __post_init__(self) -> None:
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, "La date de début doit précéder la date de fin."
            )

    @property
    def active(self) -> bool:
        return any((self.date_from, self.date_to, self.team_id, self.category_id))

    def by_date[S: Select[Any]](
        self, stmt: S, column: InstrumentedAttribute[datetime] | ColumnElement[datetime]
    ) -> S:
        if self.date_from:
            stmt = stmt.where(column >= datetime.combine(self.date_from, time.min, tzinfo=UTC))
        if self.date_to:
            stmt = stmt.where(column <= datetime.combine(self.date_to, time.max, tzinfo=UTC))
        return stmt


ReportScope = Annotated[ReportingFilters, Depends()]


class WeeklyCount(BaseModel):
    start: date
    end: date
    count: int


def weekly_counts(
    db: Session,
    scoped: Select[Any],
    column: InstrumentedAttribute[datetime],
    scope: ReportingFilters,
) -> list[WeeklyCount]:
    end = scope.date_to or datetime.now(UTC).date()
    last_monday = end - timedelta(days=end.weekday())
    first_monday = date.fromordinal(max(1, last_monday.toordinal() - 7 * 7))
    start = max(first_monday, scope.date_from or first_monday)
    if start > end:
        return []

    bucket = func.date_trunc("week", func.timezone("UTC", column))
    window = ReportingFilters(date_from=start, date_to=end)
    stmt = window.by_date(scoped.with_only_columns(bucket, func.count()).group_by(bucket), column)
    counts = {week.date(): count for week, count in db.execute(stmt)}
    first_week = start - timedelta(days=start.weekday())
    return [
        WeeklyCount(
            start=max(start, date.fromordinal(ordinal)),
            end=date.fromordinal(min(end.toordinal(), ordinal + 6)),
            count=counts.get(date.fromordinal(ordinal), 0),
        )
        for ordinal in range(first_week.toordinal(), last_monday.toordinal() + 1, 7)
    ]
