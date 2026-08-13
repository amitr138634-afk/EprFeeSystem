"""Graph state passed between nodes."""
from typing import Any, Dict, List, Optional, TypedDict


class CopilotState(TypedDict, total=False):
    # --- supplied by the calling backend -------------------------------
    user_query: str
    school_id: Optional[int]
    session_id: Optional[int]
    current_page: str

    # --- produced by the graph -----------------------------------------
    intent: str                      # 'data_query' | 'action'
    tool_results: Any
    requires_confirmation: bool
    final_response: str

    # --- internal plumbing ---------------------------------------------
    selected_tool: Optional[str]
    tool_args: Dict[str, Any]
    # Populated only on the write path, so the backend can hand the user a
    # token that replays exactly this call once they say yes.
    pending_action: Optional[Dict[str, Any]]
    confirmation_prompt: str
    error: Optional[str]


def build_initial_state(
    user_query: str,
    school_id: Optional[int] = None,
    session_id: Optional[int] = None,
    current_page: str = "",
) -> CopilotState:
    return CopilotState(
        user_query=user_query,
        school_id=school_id,
        session_id=session_id,
        current_page=current_page or "",
        intent="",
        tool_results=None,
        requires_confirmation=False,
        final_response="",
        selected_tool=None,
        tool_args={},
        pending_action=None,
        confirmation_prompt="",
        error=None,
    )
