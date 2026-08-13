"""File-based prompt loading.

Prompts live in copilot-core (not in a backend) because intent detection and
response generation are the *shared* part of the copilot. The only
backend-specific input is the tool catalog, and that arrives at runtime from
each backend's own tools module — never from these files.

DB-backed prompt versioning is intentionally out of scope for the MVP.
"""
from __future__ import annotations

from pathlib import Path
from typing import Dict

PROMPTS_DIR = Path(__file__).parent / "prompts"

# Read once per process; these files never change at runtime.
_cache: Dict[str, str] = {}


def load_prompt(name: str) -> str:
    """Return the raw text of ``prompts/<name>.txt``."""
    key = name[:-4] if name.endswith(".txt") else name
    if key not in _cache:
        path = PROMPTS_DIR / f"{key}.txt"
        if not path.exists():
            raise FileNotFoundError(f"Prompt template not found: {path}")
        _cache[key] = path.read_text(encoding="utf-8")
    return _cache[key]


def render_prompt(name: str, **kwargs) -> str:
    """Load a template and interpolate ``{placeholders}``.

    Uses ``str.replace`` rather than ``str.format`` on purpose: these templates
    contain literal JSON braces as output examples, which ``format`` would try
    to interpret as fields and crash on.
    """
    text = load_prompt(name)
    for key, value in kwargs.items():
        text = text.replace("{" + key + "}", str(value))
    return text
