"""
Code Parser Module — handles COBOL and Java source files.
Produces a normalized list of CodeUnit objects.
"""
from __future__ import annotations

import re
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional

logger = logging.getLogger(__name__)


@dataclass
class CodeUnit:
    """Normalized representation of a parseable code element."""
    name: str
    unit_type: str           # 'class', 'method', 'function', 'paragraph', 'division'
    language: str            # 'java', 'cobol'
    file_path: str
    body: str                # raw source of this unit
    dependencies: List[str] = field(default_factory=list)   # names of other units referenced
    loc: int = 0             # lines of code
    is_dead: bool = False    # flagged by dead-code analysis
    importance: float = 0.0  # set by ranker


# ─────────────────────────── COBOL Parser ────────────────────────────────────

_COBOL_DIVISION = re.compile(
    r"^[ \t]*([A-Z\-]+\s+DIVISION)\s*\.",
    re.MULTILINE | re.IGNORECASE,
)
_COBOL_SECTION = re.compile(
    r"^[ \t]*([A-Z0-9\-]+\s+SECTION)\s*\.",
    re.MULTILINE | re.IGNORECASE,
)
_COBOL_PARAGRAPH = re.compile(
    r"^[ \t]{0,7}([A-Z0-9][A-Z0-9\-]*)\s*\.\s*$",
    re.MULTILINE | re.IGNORECASE,
)
_COBOL_PERFORM = re.compile(
    r"\bPERFORM\s+([A-Z0-9\-]+)", re.IGNORECASE
)
_COBOL_CALL = re.compile(
    r"\bCALL\s+['\"]?([A-Z0-9\-]+)['\"]?", re.IGNORECASE
)
_COBOL_COMMENT = re.compile(r"^\*.*$", re.MULTILINE)
_COBOL_INLINE_COMMENT = re.compile(r"\*>.*$", re.MULTILINE)


def _split_cobol_sections(source: str) -> dict:
    """Split COBOL source into division → text mapping."""
    divisions = {}
    div_matches = list(_COBOL_DIVISION.finditer(source))
    for i, m in enumerate(div_matches):
        start = m.start()
        end = div_matches[i + 1].start() if i + 1 < len(div_matches) else len(source)
        divisions[m.group(1).strip().upper()] = source[start:end]
    return divisions


def parse_cobol(source: str, file_path: str) -> List[CodeUnit]:
    units: List[CodeUnit] = []
    divisions = _split_cobol_sections(source)

    for div_name, div_body in divisions.items():
        # Each division is a top-level unit
        deps = [m.group(1) for m in _COBOL_PERFORM.finditer(div_body)]
        deps += [m.group(1) for m in _COBOL_CALL.finditer(div_body)]
        units.append(CodeUnit(
            name=div_name,
            unit_type="division",
            language="cobol",
            file_path=file_path,
            body=div_body,
            dependencies=list(set(deps)),
            loc=div_body.count("\n"),
        ))

        # Extract paragraphs inside PROCEDURE DIVISION
        if "PROCEDURE" in div_name:
            para_matches = list(_COBOL_PARAGRAPH.finditer(div_body))
            for j, pm in enumerate(para_matches):
                p_start = pm.start()
                p_end = para_matches[j + 1].start() if j + 1 < len(para_matches) else len(div_body)
                p_body = div_body[p_start:p_end]
                p_deps = [m.group(1) for m in _COBOL_PERFORM.finditer(p_body)]
                p_deps += [m.group(1) for m in _COBOL_CALL.finditer(p_body)]
                para_name = pm.group(1).strip()
                if len(para_name) < 2:
                    continue
                units.append(CodeUnit(
                    name=para_name,
                    unit_type="paragraph",
                    language="cobol",
                    file_path=file_path,
                    body=p_body,
                    dependencies=list(set(p_deps)),
                    loc=p_body.count("\n"),
                ))

    if not units:
        # Fallback: treat entire file as one unit
        units.append(CodeUnit(
            name=Path(file_path).stem,
            unit_type="division",
            language="cobol",
            file_path=file_path,
            body=source,
            loc=source.count("\n"),
        ))
    return units


# ─────────────────────────── Java Parser ─────────────────────────────────────

def parse_java(source: str, file_path: str) -> List[CodeUnit]:
    """Parse Java source using javalang AST; fallback to regex if unavailable."""
    try:
        return _parse_java_ast(source, file_path)
    except Exception as e:
        logger.warning(f"javalang parse failed for {file_path}: {e}. Using regex fallback.")
        return _parse_java_regex(source, file_path)


def _parse_java_ast(source: str, file_path: str) -> List[CodeUnit]:
    import javalang

    tree = javalang.parse.parse(source)
    units: List[CodeUnit] = []
    lines = source.splitlines()

    def _body_for_position(start_line: int, depth_hint: int = 0) -> str:
        """Extract brace-balanced block starting at start_line (1-indexed)."""
        result = []
        depth = 0
        started = False
        for i in range(start_line - 1, len(lines)):
            line = lines[i]
            result.append(line)
            for ch in line:
                if ch == "{":
                    depth += 1
                    started = True
                elif ch == "}" and started:
                    depth -= 1
            if started and depth == 0:
                break
        return "\n".join(result)

    # Collect imports
    import_names = [imp.path for imp in tree.imports] if tree.imports else []

    for path, node in tree:
        if isinstance(node, (javalang.tree.ClassDeclaration, javalang.tree.InterfaceDeclaration)):
            pos = node.position
            body = _body_for_position(pos.line if pos else 1)
            # Dependencies: all type references in class
            deps = list({
                ref.name for _, ref in javalang.ast.Node.__subclasses__()
                if hasattr(ref, "name")
            }) if False else []  # simplified
            units.append(CodeUnit(
                name=node.name,
                unit_type="class",
                language="java",
                file_path=file_path,
                body=body,
                dependencies=import_names,
                loc=body.count("\n"),
            ))

        elif isinstance(node, javalang.tree.MethodDeclaration):
            pos = node.position
            if pos is None:
                continue
            body = _body_for_position(pos.line)
            # Extract method calls as dependencies
            method_calls = [
                inv.member for _, inv in javalang.ast.Node.__subclasses__()
            ] if False else []  # simplified
            units.append(CodeUnit(
                name=node.name,
                unit_type="method",
                language="java",
                file_path=file_path,
                body=body,
                dependencies=[],
                loc=body.count("\n"),
            ))

    if not units:
        return _parse_java_regex(source, file_path)
    return units


_JAVA_CLASS = re.compile(
    r"((?:public|private|protected|abstract|final|static)\s+)*(?:class|interface|enum)\s+(\w+)",
    re.MULTILINE,
)
_JAVA_METHOD = re.compile(
    r"((?:public|private|protected|static|final|synchronized|abstract|native)\s+)*"
    r"(?:[\w<>\[\]]+)\s+(\w+)\s*\([^)]*\)\s*(?:throws\s+[\w,\s]+)?\s*\{",
    re.MULTILINE,
)
_JAVA_IMPORT = re.compile(r"^import\s+([\w.]+)\s*;", re.MULTILINE)
_JAVA_SINGLE_COMMENT = re.compile(r"//.*$", re.MULTILINE)
_JAVA_MULTI_COMMENT = re.compile(r"/\*.*?\*/", re.DOTALL)


def _extract_brace_block(source: str, start: int) -> str:
    """Extract a brace-balanced block from source starting at index start."""
    depth = 0
    i = start
    started = False
    while i < len(source):
        c = source[i]
        if c == "{":
            depth += 1
            started = True
        elif c == "}" and started:
            depth -= 1
            if depth == 0:
                return source[start : i + 1]
        i += 1
    return source[start:]


def _parse_java_regex(source: str, file_path: str) -> List[CodeUnit]:
    units: List[CodeUnit] = []
    imports = _JAVA_IMPORT.findall(source)

    # Classes
    for m in _JAVA_CLASS.finditer(source):
        brace_pos = source.find("{", m.end())
        if brace_pos == -1:
            continue
        body = _extract_brace_block(source, brace_pos)
        units.append(CodeUnit(
            name=m.group(2),
            unit_type="class",
            language="java",
            file_path=file_path,
            body=m.group(0) + body,
            dependencies=imports,
            loc=body.count("\n"),
        ))

    # Methods
    for m in _JAVA_METHOD.finditer(source):
        name = m.group(2)
        if name in {"if", "for", "while", "switch", "catch"}:
            continue
        brace_pos = source.find("{", m.start())
        if brace_pos == -1:
            continue
        body = _extract_brace_block(source, brace_pos)
        # Find method calls inside body
        calls = re.findall(r"\b(\w+)\s*\(", body)
        units.append(CodeUnit(
            name=name,
            unit_type="method",
            language="java",
            file_path=file_path,
            body=m.group(0)[: m.end() - m.start()] + body,
            dependencies=list(set(calls)),
            loc=body.count("\n"),
        ))

    if not units:
        units.append(CodeUnit(
            name=Path(file_path).stem,
            unit_type="class",
            language="java",
            file_path=file_path,
            body=source,
            dependencies=imports,
            loc=source.count("\n"),
        ))
    return units


# ─────────────────────────── Dispatcher ──────────────────────────────────────

def parse_file(file_path: str, source: str) -> List[CodeUnit]:
    """Parse a source file and return list of CodeUnit objects."""
    ext = Path(file_path).suffix.lower()
    if ext in {".cob", ".cbl", ".cpy", ".pco"}:
        return parse_cobol(source, file_path)
    elif ext in {".java"}:
        return parse_java(source, file_path)
    else:
        # Generic fallback
        return [CodeUnit(
            name=Path(file_path).stem,
            unit_type="function",
            language="unknown",
            file_path=file_path,
            body=source,
            loc=source.count("\n"),
        )]
