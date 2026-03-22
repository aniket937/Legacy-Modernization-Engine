"""
Legacy Code Modernization Engine — FastAPI Main Application
"""
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from routers import parse, analyze, transform, metrics

app = FastAPI(
    title="Legacy Code Modernization Engine",
    description="Intelligently modernize COBOL/Java code using context-optimized LLM prompting.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — allow all origins for hackathon demo; restrict in production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routers
app.include_router(parse.router, prefix="/api/parse", tags=["Parse"])
app.include_router(analyze.router, prefix="/api/analyze", tags=["Analyze"])
app.include_router(transform.router, prefix="/api/transform", tags=["Transform"])
app.include_router(metrics.router, prefix="/api/metrics", tags=["Metrics"])


@app.get("/health")
def health():
    return {"status": "ok", "version": "1.0.0"}


@app.get("/")
def root():
    return {
        "message": "Legacy Code Modernization Engine API",
        "docs": "/docs",
        "health": "/health",
    }
