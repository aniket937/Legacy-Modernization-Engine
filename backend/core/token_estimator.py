"""
Token Estimator Module
Uses tiktoken to count tokens for OpenAI-compatible models.
"""
from __future__ import annotations

import logging
from typing import List

logger = logging.getLogger(__name__)

# Lazy-load tiktoken to avoid import errors in environments without it
_ENCODER = None


def _get_encoder():
    global _ENCODER
    if _ENCODER is None:
        try:
            import tiktoken
            _ENCODER = tiktoken.get_encoding("cl100k_base")
        except Exception as e:
            logger.warning(f"tiktoken unavailable, falling back to word estimate: {e}")
            _ENCODER = None
    return _ENCODER


def count_tokens(text: str) -> int:
    """Count the number of tokens in text."""
    enc = _get_encoder()
    if enc is not None:
        try:
            return len(enc.encode(text))
        except Exception:
            pass
    # Fallback: rough estimate (1 token ≈ 0.75 words)
    return int(len(text.split()) / 0.75)


def count_tokens_batch(texts: List[str]) -> List[int]:
    """Count tokens for a list of texts."""
    return [count_tokens(t) for t in texts]


def estimate_reduction(original: str, optimized: str) -> dict:
    """Calculate token reduction statistics."""
    orig_tokens = count_tokens(original)
    opt_tokens = count_tokens(optimized)
    reduction = orig_tokens - opt_tokens
    pct = round((reduction / max(orig_tokens, 1)) * 100, 1)
    return {
        "original_tokens": orig_tokens,
        "optimized_tokens": opt_tokens,
        "tokens_saved": reduction,
        "reduction_percent": pct,
    }
