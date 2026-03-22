"""
Dependency Graph Builder
Constructs a directed graph (networkx.DiGraph) from CodeUnit objects,
computes importance scores, and detects dead code.
"""
from __future__ import annotations

import logging
from typing import List, Dict, Any

import networkx as nx

from core.parser import CodeUnit

logger = logging.getLogger(__name__)


def build_dependency_graph(units: List[CodeUnit]) -> nx.DiGraph:
    """Build a directed graph where nodes are CodeUnit names and edges represent calls/references."""
    G = nx.DiGraph()
    name_set = {u.name.upper() for u in units}

    for unit in units:
        G.add_node(unit.name, **{
            "unit_type": unit.unit_type,
            "language": unit.language,
            "file_path": unit.file_path,
            "loc": unit.loc,
            "is_dead": unit.is_dead,
            "importance": unit.importance,
        })

    for unit in units:
        for dep in unit.dependencies:
            if dep.upper() in name_set and dep.upper() != unit.name.upper():
                G.add_edge(unit.name, dep)

    return G


def compute_importance_scores(G: nx.DiGraph, units: List[CodeUnit]) -> List[CodeUnit]:
    """
    Compute importance scores using PageRank (models "how often is this unit needed").
    Units with no in-edges and no out-edges to known nodes are marked as potentially dead.
    """
    if len(G.nodes) == 0:
        return units

    # PageRank — higher score = more referenced/important
    try:
        scores = nx.pagerank(G, alpha=0.85, max_iter=200)
    except Exception:
        scores = {n: 1.0 for n in G.nodes}

    score_map = {name: score for name, score in scores.items()}

    # Identify dead code: nodes with in-degree == 0 AND out-degree == 0 (isolated)
    for unit in units:
        unit.importance = score_map.get(unit.name, 0.0)
        in_deg = G.in_degree(unit.name)
        out_deg = G.out_degree(unit.name)
        # Mark as dead if isolated AND not an entry-point type
        if in_deg == 0 and out_deg == 0 and unit.unit_type not in {"division"}:
            unit.is_dead = True

    return units


def graph_to_json(G: nx.DiGraph) -> Dict[str, Any]:
    """Convert networkx graph to JSON-serializable dict for frontend visualization."""
    nodes = []
    for node, data in G.nodes(data=True):
        nodes.append({
            "id": node,
            "label": node,
            "type": data.get("unit_type", "unknown"),
            "language": data.get("language", "unknown"),
            "file": data.get("file_path", ""),
            "loc": data.get("loc", 0),
            "is_dead": data.get("is_dead", False),
            "importance": round(data.get("importance", 0.0), 4),
        })

    edges = []
    for src, dst in G.edges():
        edges.append({"source": src, "target": dst})

    return {
        "nodes": nodes,
        "edges": edges,
        "node_count": len(nodes),
        "edge_count": len(edges),
    }


def find_entry_points(G: nx.DiGraph) -> List[str]:
    """Find likely entry points: nodes with in-degree 0 that have out-edges."""
    return [n for n in G.nodes if G.in_degree(n) == 0 and G.out_degree(n) > 0]
