"""
Analyze Router — builds dependency graph and returns graph JSON.
"""
import logging
from typing import List

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.parser import parse_file
from core.dependency_graph import build_dependency_graph, compute_importance_scores, graph_to_json, find_entry_points

logger = logging.getLogger(__name__)
router = APIRouter()


class AnalyzeRequest(BaseModel):
    raw_sources: dict  # {filename: source_code}


class AnalyzeResponse(BaseModel):
    graph: dict         # {nodes, edges, node_count, edge_count}
    entry_points: List[str]
    dead_code_count: int
    total_units: int


@router.post("/graph", response_model=AnalyzeResponse)
async def analyze_graph(request: AnalyzeRequest):
    """Build and return the dependency graph for a set of source files."""
    if not request.raw_sources:
        raise HTTPException(status_code=400, detail="No source files provided")

    all_units = []
    for fname, source in request.raw_sources.items():
        try:
            units = parse_file(fname, source)
            all_units.extend(units)
        except Exception as e:
            logger.warning(f"Failed to parse {fname}: {e}")

    if not all_units:
        raise HTTPException(status_code=422, detail="Could not parse any code units from provided files")

    G = build_dependency_graph(all_units)
    all_units = compute_importance_scores(G, all_units)

    # Update graph node attributes with new importance/is_dead values
    for unit in all_units:
        if G.has_node(unit.name):
            G.nodes[unit.name]["is_dead"] = unit.is_dead
            G.nodes[unit.name]["importance"] = unit.importance

    graph_json = graph_to_json(G)
    entry_pts = find_entry_points(G)
    dead_count = sum(1 for u in all_units if u.is_dead)

    return AnalyzeResponse(
        graph=graph_json,
        entry_points=entry_pts,
        dead_code_count=dead_count,
        total_units=len(all_units),
    )
