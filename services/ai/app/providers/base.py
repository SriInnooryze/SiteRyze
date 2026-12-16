from typing import Protocol

from ..models import DraftReply, DraftRequest, RewriteReply, RewriteRequest


class DraftProvider(Protocol):
    name: str
    model: str
    practice: bool

    def draft(self, req: DraftRequest) -> DraftReply: ...

    def rewrite(self, req: RewriteRequest) -> RewriteReply: ...
