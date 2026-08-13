"""The tool contract.

copilot-core defines only the *shape* of a tool — never any actual tool.
Each backend (fee-backend today, admin-backend next) builds its own list of
``CopilotTool`` objects and injects it at call time, which is what keeps this
package free of any business-domain knowledge.

The one thing the graph inspects is ``is_write``: that single flag is what
drives the confirmation pause, so copilot-core never needs to understand fee
logic (or staff logic, or anything else) to decide when to ask the user first.
"""
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional


@dataclass
class CopilotTool:
    name: str
    # Written for the LLM, not for humans: say exactly when to pick this tool.
    description: str
    handler: Callable[..., Any]
    # {arg_name: "what this arg means"} — kept as plain text so any LLM
    # provider can consume it without a provider-specific schema format.
    parameters: Dict[str, str] = field(default_factory=dict)
    # False = read-only (runs immediately). True = mutates state, so the graph
    # pauses and asks the user to confirm before anything happens.
    is_write: bool = False
    # Shown to the user in the confirmation prompt. ``{args}`` is interpolated.
    confirm_template: str = "Are you sure you want to run '{name}' with {args}?"

    def run(self, **kwargs) -> Any:
        return self.handler(**kwargs)

    def describe_for_llm(self) -> str:
        if self.parameters:
            args = "\n".join(f"      - {k}: {v}" for k, v in self.parameters.items())
            params = f"\n    arguments:\n{args}"
        else:
            params = "\n    arguments: none"
        kind = "WRITE ACTION" if self.is_write else "read-only"
        return f"  - name: {self.name}\n    type: {kind}\n    when to use: {self.description}{params}"


def render_tool_catalog(tools: List[CopilotTool]) -> str:
    """The tool list as the LLM sees it when choosing which one to call."""
    if not tools:
        return "  (no tools available)"
    return "\n".join(t.describe_for_llm() for t in tools)


def find_tool(tools: List[CopilotTool], name: Optional[str]) -> Optional[CopilotTool]:
    if not name:
        return None
    for tool in tools:
        if tool.name == name:
            return tool
    return None
