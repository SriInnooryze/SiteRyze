from typing import Protocol

from ..models import DraftReply, DraftRequest


class DraftProvider(Protocol):
    name: str
    model: str
    practice: bool

    def draft(self, req: DraftRequest) -> DraftReply: ...
