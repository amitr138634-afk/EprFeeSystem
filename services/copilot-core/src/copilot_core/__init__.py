"""copilot-core — shared LangGraph orchestration for the School ERP AI Copilot.

Backend-agnostic on purpose. It owns the graph shape, the prompts, the LLM seam
and the tool contract; it owns no tools and no business logic. Every backend
supplies its own tools and calls the same entry point:

    from copilot_core import LLMClient, CopilotTool, run_copilot

    state = run_copilot(
        llm=LLMClient(api_key=...),
        tools=[...],            # this backend's tools
        user_query="...",
        school_id=..., session_id=..., current_page="...",
    )

Adding admin-backend later requires writing only its own tools module — nothing
in this package should need to change.
"""
from .graph import build_graph, execute_confirmed_action, run_copilot
from .llm_client import FallbackLLMClient, GroqClient, LLMClient, LLMError
from .prompt_loader import load_prompt, render_prompt
from .state import CopilotState, build_initial_state
from .tools import CopilotTool, find_tool, render_tool_catalog

__all__ = [
    "CopilotTool",
    "CopilotState",
    "FallbackLLMClient",
    "GroqClient",
    "LLMClient",
    "LLMError",
    "build_graph",
    "build_initial_state",
    "execute_confirmed_action",
    "find_tool",
    "load_prompt",
    "render_prompt",
    "render_tool_catalog",
    "run_copilot",
]

__version__ = "0.1.0"
