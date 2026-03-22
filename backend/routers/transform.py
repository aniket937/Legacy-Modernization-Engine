"""
Transform Router — runs full context optimization pipeline and calls LLM.
"""
import logging
import os
from typing import List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.parser import parse_file
from core.dependency_graph import build_dependency_graph, compute_importance_scores
from core.context_optimizer import optimize_context
from core.llm_client import call_llm, compute_confidence_score

logger = logging.getLogger(__name__)
router = APIRouter()


class TransformRequest(BaseModel):
    raw_sources: dict           # {filename: source_code}
    target_language: str = "python"   # python | go
    query: str = "main business logic entry point"
    max_tokens: int = 8000
    top_k: int = 15
    llm_provider: Optional[str] = None  # openai | gemini | mock


class TransformResponse(BaseModel):
    # Original
    original_sources: dict          # {filename: source}

    # Context optimization
    optimized_context: str          # what was sent to LLM
    selected_units: List[dict]      # units chosen for context
    removed_dead_code: List[str]    # excluded unit names
    removed_imports: List[str]      # removed import statements
    removed_comment_chars: int      # characters removed by comment stripping

    # LLM output
    generated_code: str
    target_language: str

    # Metrics
    metrics: dict                   # token stats + confidence


@router.post("/run", response_model=TransformResponse)
async def transform_code(request: TransformRequest):
    """Run the full modernization pipeline on provided source files."""
    if not request.raw_sources:
        raise HTTPException(status_code=400, detail="No source files provided")

    # Step 1: Parse all files into CodeUnits
    all_units = []
    for fname, source in request.raw_sources.items():
        try:
            units = parse_file(fname, source)
            all_units.extend(units)
        except Exception as e:
            logger.warning(f"Failed to parse {fname}: {e}")

    if not all_units:
        raise HTTPException(status_code=422, detail="Could not parse any code units")

    # Step 2: Build dependency graph + compute importance
    G = build_dependency_graph(all_units)
    all_units = compute_importance_scores(G, all_units)

    # Step 3: Context optimization pipeline
    provider = request.llm_provider or os.getenv("LLM_PROVIDER", "mock")
    result = optimize_context(
        units=all_units,
        query=request.query,
        max_tokens=request.max_tokens,
        top_k=request.top_k,
    )

    optimized_context = result["optimized_context"]
    selected_units = result["selected_units"]
    removed_dead = result["removed_dead_code"]
    removed_imports = result["removed_imports"]
    removed_comments = result["removed_comments"]
    stats = result["stats"]

    # Step 4: Detect source language
    source_lang = "cobol"
    for u in all_units:
        if u.language == "java":
            source_lang = "java"
            break

    # Step 5: Call LLM with optimized context only
    generated_code = call_llm(
        optimized_context=optimized_context,
        target_language=request.target_language,
        source_language=source_lang,
        provider=provider,
    )

    # Step 6: Compute confidence score
    confidence = compute_confidence_score(
        original_units_count=len(all_units),
        selected_units_count=len(selected_units),
        reduction_percent=stats.get("reduction_percent", 0),
    )

    metrics = {
        **stats,
        "confidence_score": confidence,
        "files_analyzed": len(request.raw_sources),
        "total_units_parsed": len(all_units),
        "units_selected": len(selected_units),
        "dead_code_excluded": len(removed_dead),
        "imports_removed": len(removed_imports),
        "comment_chars_removed": removed_comments,
        "source_language": source_lang,
        "target_language": request.target_language,
        "llm_provider": provider,
    }

    return TransformResponse(
        original_sources=request.raw_sources,
        optimized_context=optimized_context,
        selected_units=selected_units,
        removed_dead_code=removed_dead,
        removed_imports=removed_imports,
        removed_comment_chars=removed_comments,
        generated_code=generated_code,
        target_language=request.target_language,
        metrics=metrics,
    )
