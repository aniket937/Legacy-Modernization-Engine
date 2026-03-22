"""
Context Optimization Pipeline
The core of the Legacy Code Modernization Engine.

Pipeline:
  1. Strip comments & docstrings from each CodeUnit
  2. Remove unused imports
  3. Flag dead code (isolated nodes in dependency graph)
  4. TF-IDF rank all units against query / entry point
  5. Select top-k units within token budget
  6. Return optimized context string, removed items, and metadata
"""
from __future__ import annotations

import re
import logging
from typing import List, Tuple, Optional, Dict, Any

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

from core.parser import CodeUnit
from core.token_estimator import count_tokens

logger = logging.getLogger(__name__)

# ─────────────────────────── Comment Strippers ───────────────────────────────

_JAVA_SINGLE_COMMENT = re.compile(r"//.*$", re.MULTILINE)
_JAVA_MULTI_COMMENT = re.compile(r"/\*.*?\*/", re.DOTALL)
_JAVA_JAVADOC = re.compile(r"/\*\*.*?\*/", re.DOTALL)
_COBOL_COMMENT_LINE = re.compile(r"^[ \t]*\*.*$", re.MULTILINE)
_COBOL_INLINE_COMMENT = re.compile(r"\*>.*$", re.MULTILINE)
_BLANK_LINES = re.compile(r"\n{3,}")


def strip_comments(source: str, language: str) -> str:
    """Remove comments from source code."""
    if language == "java":
        source = _JAVA_JAVADOC.sub("", source)
        source = _JAVA_MULTI_COMMENT.sub("", source)
        source = _JAVA_SINGLE_COMMENT.sub("", source)
    elif language == "cobol":
        source = _COBOL_COMMENT_LINE.sub("", source)
        source = _COBOL_INLINE_COMMENT.sub("", source)
    # Collapse excessive blank lines
    source = _BLANK_LINES.sub("\n\n", source)
    return source.strip()


# ─────────────────────────── Import Cleaner ──────────────────────────────────

_JAVA_IMPORT_LINE = re.compile(r"^import\s+([\w.]+)(?:\.\*)?\s*;", re.MULTILINE)


def remove_unused_imports(source: str, language: str) -> Tuple[str, List[str]]:
    """Remove import statements whose packages/classes are not referenced in body."""
    removed = []
    if language != "java":
        return source, removed

    imports = list(_JAVA_IMPORT_LINE.finditer(source))
    # Body is everything after import block
    last_import_end = imports[-1].end() if imports else 0
    body = source[last_import_end:]

    lines_to_remove = set()
    for m in imports:
        full_path = m.group(1)
        simple_name = full_path.split(".")[-1]
        # Check if simple class name is actually used in body
        if simple_name and simple_name not in body:
            lines_to_remove.add(m.group(0))
            removed.append(m.group(0).strip())

    for line in lines_to_remove:
        source = source.replace(line, "", 1)

    return source, removed


# ─────────────────────────── TF-IDF Ranker ───────────────────────────────────

def rank_units_tfidf(
    units: List[CodeUnit],
    query: str,
) -> List[CodeUnit]:
    """
    Rank CodeUnits by TF-IDF cosine similarity to the query.
    Boosts units that are NOT dead and have higher PageRank importance.
    """
    if not units:
        return units

    # Combine name + body for vectorization
    documents = [f"{u.name} {u.unit_type} {u.body}" for u in units]
    documents_with_query = documents + [query]

    try:
        vectorizer = TfidfVectorizer(
            max_features=5000,
            stop_words="english",
            ngram_range=(1, 2),
            sublinear_tf=True,
        )
        tfidf_matrix = vectorizer.fit_transform(documents_with_query)
        # Query vector is last row
        query_vec = tfidf_matrix[-1]
        doc_vecs = tfidf_matrix[:-1]
        similarities = cosine_similarity(query_vec, doc_vecs).flatten()
    except Exception as e:
        logger.warning(f"TF-IDF ranking failed: {e}, using uniform scores")
        similarities = np.ones(len(units))

    for i, unit in enumerate(units):
        tfidf_score = float(similarities[i])
        # Combine TF-IDF score with PageRank importance
        # Penalize dead code units
        dead_penalty = 0.3 if unit.is_dead else 1.0
        
        # Boost potential entry points (Main, Start, Process, etc.)
        entry_boost = 1.0
        lower_name = unit.name.lower()
        if any(keyword in lower_name for keyword in ["main", "entry", "start", "process", "run"]):
            entry_boost = 2.0
            
        unit.importance = (0.7 * tfidf_score + 0.3 * unit.importance) * dead_penalty * entry_boost

    # Sort by final importance score descending
    units.sort(key=lambda u: u.importance, reverse=True)
    return units



# ─────────────────────────── Main Pipeline ───────────────────────────────────

def optimize_context(
    units: List[CodeUnit],
    query: str = "main entry point business logic",
    max_tokens: int = 8000,
    top_k: int = 15,
) -> Dict[str, Any]:
    """
    Run the full context optimization pipeline.

    Returns:
        {
            "optimized_context": str,       # final LLM prompt context
            "selected_units": [...],        # list of unit metadata dicts
            "removed_comments": int,        # chars removed by comment stripping
            "removed_dead_code": [...],     # names of dead code units excluded
            "removed_imports": [...],       # list of removed import statements
            "stats": {                      # token stats
                "original_tokens": int,
                "optimized_tokens": int,
                "reduction_percent": float,
            }
        }
    """
    if not units:
        return {
            "optimized_context": "",
            "selected_units": [],
            "removed_comments": 0,
            "removed_dead_code": [],
            "removed_imports": [],
            "stats": {"original_tokens": 0, "optimized_tokens": 0, "reduction_percent": 0.0},
        }

    # Step 1: collect original source for token comparison
    original_combined = "\n\n".join(u.body for u in units)
    original_tokens = count_tokens(original_combined)

    # Step 2: Strip comments from each unit
    comment_chars_before = sum(len(u.body) for u in units)
    for unit in units:
        unit.body = strip_comments(unit.body, unit.language)
    comment_chars_after = sum(len(u.body) for u in units)
    removed_comment_chars = comment_chars_before - comment_chars_after

    # Step 3: Remove unused imports
    all_removed_imports: List[str] = []
    for unit in units:
        clean_body, removed_imp = remove_unused_imports(unit.body, unit.language)
        unit.body = clean_body
        all_removed_imports.extend(removed_imp)

    # Step 4: TF-IDF rank
    units = rank_units_tfidf(units, query)

    # Step 5: Select top-k within token budget
    selected: List[CodeUnit] = []
    excluded_dead: List[str] = []
    token_budget = max_tokens
    k = 0

    for unit in units:
        if unit.is_dead:
            excluded_dead.append(unit.name)
            continue
        unit_tokens = count_tokens(unit.body)
        if unit_tokens <= token_budget and k < top_k:
            selected.append(unit)
            token_budget -= unit_tokens
            k += 1
        else:
            if k >= top_k:
                break

    # Step 6: Build optimized context string
    context_parts = []
    for unit in selected:
        header = f"--- [{unit.language.upper()}] {unit.unit_type.upper()}: {unit.name} (file: {unit.file_path}) ---"
        context_parts.append(f"{header}\n{unit.body}")

    optimized_context = "\n\n".join(context_parts)
    optimized_tokens = count_tokens(optimized_context)

    reduction_pct = round(((original_tokens - optimized_tokens) / max(original_tokens, 1)) * 100, 1)

    selected_units_meta = [
        {
            "name": u.name,
            "type": u.unit_type,
            "language": u.language,
            "file": u.file_path,
            "loc": u.loc,
            "importance": round(u.importance, 4),
            "tokens": count_tokens(u.body),
        }
        for u in selected
    ]

    return {
        "optimized_context": optimized_context,
        "selected_units": selected_units_meta,
        "removed_comments": removed_comment_chars,
        "removed_dead_code": excluded_dead,
        "removed_imports": all_removed_imports,
        "stats": {
            "original_tokens": original_tokens,
            "optimized_tokens": optimized_tokens,
            "tokens_saved": original_tokens - optimized_tokens,
            "reduction_percent": reduction_pct,
        },
    }
