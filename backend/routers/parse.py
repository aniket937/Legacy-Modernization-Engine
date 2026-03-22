"""
Parse Router — accepts uploaded files or a GitHub repo URL.
Returns normalized file tree and code unit list.
"""
import logging
from typing import List, Optional

from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from pydantic import BaseModel

from core.github_ingestion import ingest_github_repo, ingest_uploaded_files
from core.parser import parse_file

logger = logging.getLogger(__name__)
router = APIRouter()


class ParseResponse(BaseModel):
    files: List[dict]        # [{name, language, loc, size}]
    file_count: int
    languages_detected: List[str]
    raw_sources: dict        # {filename: source}  (for frontend display)


@router.post("/upload", response_model=ParseResponse)
async def parse_upload(files: List[UploadFile] = File(...)):
    """Parse uploaded COBOL/Java files."""
    raw_sources = {}
    for f in files:
        content = await f.read()
        try:
            text = content.decode("utf-8")
        except UnicodeDecodeError:
            text = content.decode("latin-1")
        raw_sources[f.filename] = text

    file_pairs = list(raw_sources.items())
    ingested = ingest_uploaded_files(file_pairs)
    if not ingested:
        raise HTTPException(status_code=400, detail="No supported files found (.cob, .cbl, .java)")

    return _build_parse_response(ingested)


@router.post("/github", response_model=ParseResponse)
async def parse_github(github_url: str = Form(...)):
    """Clone/fetch a public GitHub repo and parse its COBOL/Java files."""
    try:
        ingested = ingest_github_repo(github_url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    if not ingested:
        raise HTTPException(status_code=404, detail="No COBOL/Java files found in repository")

    return _build_parse_response(ingested)


def _build_parse_response(ingested: dict) -> ParseResponse:
    file_meta = []
    languages = set()
    for fname, source in ingested.items():
        units = parse_file(fname, source)
        lang = units[0].language if units else "unknown"
        languages.add(lang)
        file_meta.append({
            "name": fname,
            "language": lang,
            "loc": source.count("\n"),
            "size": len(source),
            "unit_count": len(units),
        })

    return ParseResponse(
        files=file_meta,
        file_count=len(ingested),
        languages_detected=list(languages),
        raw_sources=ingested,
    )
