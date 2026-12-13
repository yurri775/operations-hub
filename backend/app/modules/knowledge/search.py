"""Recherche lexicale et citations littérales, sans exécution des consignes du corpus."""

import re
import unicodedata
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from heapq import nsmallest
from textwrap import wrap

# fmt: off
STOP_WORDS = frozenset({
    "ai", "au", "aux", "avec", "ca", "ce", "ces", "cet", "cette", "comment", "dans", "de", "des", "du",
    "elle", "est", "et", "faire", "faut", "il", "je", "la", "le", "les", "leur", "lui", "me", "mes",
    "mon", "nous", "on", "ou", "par", "peut", "pour", "puis", "qu", "quand", "que", "quel", "quelle",
    "quelles", "quels", "qui", "se", "ses", "si", "sont", "sur", "un", "une", "vos", "votre", "vous",
})
# fmt: on


@dataclass(frozen=True)
class SourceDocument:
    key: str
    title: str
    pages: list[str]


@dataclass(frozen=True)
class Citation:
    document: SourceDocument
    page: int
    excerpt: str


def terms(text: str) -> set[str]:
    normalized = unicodedata.normalize("NFKD", text.casefold())
    plain = "".join(char for char in normalized if not unicodedata.combining(char))
    return {
        word.removesuffix("s") if len(word) > 4 and not word.endswith("ss") else word
        for word in re.findall(r"[a-z0-9]+", plain)
        if word not in STOP_WORDS and (len(word) >= 2 or word.isdecimal())
    }


def _passages(page: str) -> Iterator[str]:
    for paragraph in re.split(r"\n\s*\n", page):
        normalized = " ".join(paragraph.split())
        yield from wrap(normalized, width=650, break_long_words=False, break_on_hyphens=False)


def search(question: str, documents: Iterable[SourceDocument]) -> list[Citation]:
    query = terms(question)
    if len(query) < 2:
        return []

    def matches() -> Iterator[tuple[int, Citation]]:
        for document in documents:
            for number, page in enumerate(document.pages, start=1):
                for excerpt in _passages(page):
                    words = terms(excerpt)
                    if query <= words:
                        yield len(words), Citation(document, number, excerpt)

    return [citation for _, citation in nsmallest(3, matches(), key=lambda match: match[0])]
