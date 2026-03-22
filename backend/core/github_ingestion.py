"""
GitHub Repository Ingestion Module
Clones/downloads public GitHub repos and extracts COBOL/Java source files.
"""
from __future__ import annotations

import os
import re
import shutil
import tempfile
import logging
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

SUPPORTED_EXTENSIONS = {".cob", ".cbl", ".cobol", ".cpy", ".pco", ".java", ".ccp"}
MAX_FILE_SIZE_BYTES = 500_000  # 500 KB limit per file
MAX_TOTAL_FILES = 100


def _normalize_github_url(url: str) -> Optional[Tuple[str, str, str]]:
    """Extract (owner, repo, branch) from a GitHub URL."""
    url = url.strip().rstrip("/") # Remove trailing slash
    patterns = [
        r"github\.com/([^/]+)/([^/]+)(?:\.git)?/tree/([^/]+)/?$",
        r"github\.com/([^/]+)/([^/]+)(?:\.git)?/?$",
    ]

    for pat in patterns:
        m = re.search(pat, url)
        if m:
            owner = m.group(1)
            repo = m.group(2)
            branch = m.group(3) if m.lastindex >= 3 and m.group(3) else None
            return owner, repo, branch

    return None


def _fetch_github_file_list(owner: str, repo: str, branch: str) -> List[dict]:
    """Use GitHub API to get flat file tree (no auth needed for public repos)."""
    api_url = f"https://api.github.com/repos/{owner}/{repo}/git/trees/{branch}?recursive=1"
    headers = {"Accept": "application/vnd.github.v3+json"}
    try:
        with httpx.Client(timeout=30) as client:
            resp = client.get(api_url, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            return [item for item in data.get("tree", []) if item.get("type") == "blob"]
    except Exception as e:
        logger.warning(f"GitHub API tree fetch failed: {e}")
        return []


import urllib.parse

def _fetch_raw_file(owner: str, repo: str, branch: str, path: str) -> Optional[str]:
    """Fetch raw content of a single file from GitHub."""
    encoded_path = urllib.parse.quote(path)
    raw_url = f"https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{encoded_path}"
    try:
        with httpx.Client(timeout=15, follow_redirects=True) as client:
            resp = client.get(raw_url)
            if resp.status_code == 200:
                text = resp.text
                if len(text.encode()) <= MAX_FILE_SIZE_BYTES:
                    return text
    except Exception as e:
        logger.debug(f"Failed to fetch {raw_url}: {e}")
    return None



def ingest_github_repo(url: str) -> Dict[str, str]:
    """
    Ingest a public GitHub repository.
    Returns a dict of {relative_path: source_code} for all COBOL/Java files.
    """
    parsed = _normalize_github_url(url)
    if not parsed:
        raise ValueError(f"Cannot parse GitHub URL: {url}")

    owner, repo, branch = parsed
    logger.info(f"Ingesting GitHub repo: {owner}/{repo} @ {branch}")

    # Try specified branch, then common defaults
    branches_to_try = [branch] if branch else ["main", "master"]
    file_list = []
    
    for br in branches_to_try:
        file_list = _fetch_github_file_list(owner, repo, br)
        if file_list:
            branch = br
            break

    if not file_list:
        # Final fallback: if main/master both failed, try both one last time reversed
        # (This handles cases where the user URL was specific but wrong)
        for br in ["master", "main"]:
            if br not in branches_to_try:
                file_list = _fetch_github_file_list(owner, repo, br)
                if file_list:
                    branch = br
                    break

    if not file_list:
        raise RuntimeError(f"Could not retrieve file list from {owner}/{repo}. Check branch name or public access.")


    # Filter to supported extensions
    relevant = [
        f for f in file_list
        if Path(f["path"]).suffix.lower() in SUPPORTED_EXTENSIONS
    ][:MAX_TOTAL_FILES]

    result: Dict[str, str] = {}
    for file_info in relevant:
        path = file_info["path"]
        content = _fetch_raw_file(owner, repo, branch, path)
        if content:
            result[path] = content
            logger.debug(f"Fetched: {path} ({len(content)} chars)")

    logger.info(f"Ingested {len(result)} files from {owner}/{repo}")
    return result


def ingest_uploaded_files(files: List[Tuple[str, str]]) -> Dict[str, str]:
    """
    Accept uploaded files as (filename, content) tuples.
    Returns {filename: content} dict.
    """
    result: Dict[str, str] = {}
    for filename, content in files:
        if Path(filename).suffix.lower() in SUPPORTED_EXTENSIONS:
            if len(content.encode()) <= MAX_FILE_SIZE_BYTES:
                result[filename] = content
    return result
