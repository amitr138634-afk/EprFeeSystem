"""The LangGraph orchestration graph.

Backend-agnostic by construction: the tools, the LLM client and the school /
session context are all injected by the caller. Nothing here imports Django or
knows what a "fee" is — which is exactly what lets admin-backend reuse this
package later by supplying its own tools and nothing else.

Shape:

    START -> detect_intent -> execute_tool -+-> generate_response -> END
                                            |
                                            +-> [PAUSE] confirmation -> generate_response -> END

``execute_tool`` runs read-only tools immediately. If it picks a WRITE tool it
does not run it: it records a pending action and the graph is interrupted
before the ``confirmation`` node, so the caller can ask the user first.
"""
from __future__ import annotations

import json
import logging
from typing import Any, Dict, List, Optional

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from .llm_client import LLMError, parse_json_reply
from .prompt_loader import render_prompt
from .state import CopilotState, build_initial_state
from .tools import CopilotTool, find_tool, render_tool_catalog

CONFIRMATION_NODE = "confirmation"

# One line per node, so a backend's console shows the full decision trail for
# every message: intent -> tool picked -> args -> result summary. The calling
# backend decides where this actually goes (console, file, ...) by configuring
# the "copilot_core" logger name — this module only ever logs, never prints,
# so it stays silent unless a backend opts in.
logger = logging.getLogger(__name__)


def _format_args(args: Dict[str, Any]) -> str:
    """Human-readable args for a confirmation prompt — 'admission_no: DEMO0017'
    rather than a raw Python dict repr like {'admission_no': 'DEMO0017'}."""
    if not args:
        return "no arguments"
    return ", ".join(f"{k}: {v}" for k, v in args.items())


def _json_safe(value: Any, limit: int = 6000) -> str:
    """Serialise a tool result for prompting, keeping it small enough to send."""
    try:
        text = json.dumps(value, default=str, ensure_ascii=False)
    except (TypeError, ValueError):
        text = str(value)
    return text[:limit] + " ...(truncated)" if len(text) > limit else text


def build_graph(llm, tools: List[CopilotTool], panel: str = "fees"):
    """Compile the copilot graph for one backend's tool set."""

    system_prompt = render_prompt("system_prompt", panel=panel, current_page="{current_page}")
    tool_catalog = render_tool_catalog(tools)

    # ---------------------------------------------------------------- node 1
    def detect_intent(state: CopilotState) -> Dict[str, Any]:
        logger.info('[1/4 intent] query=%r page=%r', state["user_query"], state.get("current_page"))
        prompt = render_prompt(
            "intent_detection",
            user_query=state["user_query"],
            current_page=state.get("current_page") or "unknown",
        )
        try:
            reply = llm.generate(prompt)
            intent = (parse_json_reply(reply).get("intent") or "").strip()
        except LLMError as exc:
            logger.warning('[1/4 intent] LLM unavailable: %s', exc)
            return {"intent": "data_query", "error": f"LLM unavailable: {exc}"}

        if intent not in ("data_query", "action"):
            intent = "data_query"  # safest default: read, never write
        logger.info('[1/4 intent] -> %s', intent)
        return {"intent": intent}

    # ---------------------------------------------------------------- node 2
    def execute_tool(state: CopilotState) -> Dict[str, Any]:
        if state.get("error"):
            return {}

        selection_prompt = (
            f"{system_prompt.replace('{current_page}', state.get('current_page') or 'unknown')}\n\n"
            f"Available tools:\n{tool_catalog}\n\n"
            f"The user's message (already classified as intent='{state.get('intent')}'):\n"
            f"{state['user_query']}\n\n"
            "Pick the single best tool for this message and extract its arguments from the "
            "message. Only include an argument if the user actually supplied it — never "
            "invent a value. If no tool fits, use null for the tool.\n\n"
            'Reply with ONLY JSON, exactly: {"tool": "tool_name_or_null", "args": {}}'
        )

        try:
            selection = parse_json_reply(llm.generate(selection_prompt))
        except LLMError as exc:
            logger.warning('[2/4 tool] LLM unavailable: %s', exc)
            return {"error": f"LLM unavailable: {exc}"}

        tool_name = selection.get("tool")
        raw_args = selection.get("args")
        args: Dict[str, Any] = raw_args if isinstance(raw_args, dict) else {}
        tool = find_tool(tools, tool_name)

        if tool is None:
            logger.info('[2/4 tool] LLM picked=%r (no matching tool)', tool_name)
            return {
                "selected_tool": None,
                "tool_args": {},
                "tool_results": {"error": "no_matching_tool"},
            }

        # Drop anything the tool doesn't accept, so a hallucinated argument
        # name can never reach the handler as an unexpected kwarg.
        if tool.parameters:
            dropped = {k: v for k, v in args.items() if k not in tool.parameters}
            args = {k: v for k, v in args.items() if k in tool.parameters}
            if dropped:
                logger.warning('[2/4 tool] %s: dropped unexpected args %r', tool.name, dropped)
        else:
            args = {}

        if tool.is_write:
            logger.info('[2/4 tool] %s(%s)  [WRITE - paused for confirmation]', tool.name, args)
            # Deliberately NOT executed here — this is the whole point of the
            # confirmation pause. Everything needed to replay the call is
            # recorded so the caller can execute it after the user says yes.
            return {
                "selected_tool": tool.name,
                "tool_args": args,
                "requires_confirmation": True,
                "pending_action": {"tool": tool.name, "args": args},
                "confirmation_prompt": tool.confirm_template.format(
                    name=tool.name, args=_format_args(args)
                ),
            }

        logger.info('[2/4 tool] %s(%s)  [READ]', tool.name, args)
        try:
            result = tool.run(**args)
            logger.info('[2/4 tool] %s -> %s', tool.name, _json_safe(result, limit=400))
        except Exception as exc:  # noqa: BLE001 - reported back as data
            logger.exception('[2/4 tool] %s raised', tool.name)
            result = {"error": str(exc)}

        return {
            "selected_tool": tool.name,
            "tool_args": args,
            "tool_results": result,
            "requires_confirmation": False,
        }

    # ---------------------------------------------------------------- node 3
    def confirmation(state: CopilotState) -> Dict[str, Any]:
        """Runs ONLY after the user approved (i.e. after the interrupt resumes).

        Reaching this node at all means consent was given, so this is where the
        write tool finally executes.
        """
        pending = state.get("pending_action") or {}
        tool = find_tool(tools, pending.get("tool"))
        if tool is None:
            logger.warning('[3/4 confirm] pending tool %r not found', pending.get("tool"))
            return {"tool_results": {"error": "pending_action_not_found"}, "requires_confirmation": False}

        logger.info('[3/4 confirm] executing %s(%s)  [WRITE - approved]', tool.name, pending.get("args"))
        try:
            result = tool.run(**(pending.get("args") or {}))
            logger.info('[3/4 confirm] %s -> %s', tool.name, _json_safe(result, limit=400))
        except Exception as exc:  # noqa: BLE001
            logger.exception('[3/4 confirm] %s raised', tool.name)
            result = {"error": str(exc)}

        return {"tool_results": result, "requires_confirmation": False, "pending_action": None}

    # ---------------------------------------------------------------- node 4
    def generate_response(state: CopilotState) -> Dict[str, Any]:
        if state.get("error"):
            logger.warning('[4/4 respond] skipped, upstream error: %s', state.get("error"))
            return {"final_response": "Abhi AI service available nahi hai, thodi der baad try karein."}

        prompt = render_prompt(
            "response_generation",
            user_query=state["user_query"],
            tool_name=state.get("selected_tool") or "none",
            tool_results=_json_safe(state.get("tool_results")),
        )
        system = system_prompt.replace("{current_page}", state.get("current_page") or "unknown")
        try:
            text = llm.generate(prompt, system=system)
        except LLMError as exc:
            logger.warning('[4/4 respond] LLM unavailable: %s', exc)
            return {"final_response": "Abhi AI service available nahi hai, thodi der baad try karein."}

        logger.info('[4/4 respond] %r', text[:200] if text else text)
        return {"final_response": text or "Iska koi data nahi mila."}

    # ------------------------------------------------------------------ wire
    def route_after_tool(state: CopilotState) -> str:
        return CONFIRMATION_NODE if state.get("requires_confirmation") else "generate_response"

    graph = StateGraph(CopilotState)
    graph.add_node("detect_intent", detect_intent)
    graph.add_node("execute_tool", execute_tool)
    graph.add_node(CONFIRMATION_NODE, confirmation)
    graph.add_node("generate_response", generate_response)

    graph.add_edge(START, "detect_intent")
    graph.add_edge("detect_intent", "execute_tool")
    graph.add_conditional_edges(
        "execute_tool",
        route_after_tool,
        {CONFIRMATION_NODE: CONFIRMATION_NODE, "generate_response": "generate_response"},
    )
    graph.add_edge(CONFIRMATION_NODE, "generate_response")
    graph.add_edge("generate_response", END)

    # interrupt_before pauses execution *before* the write is performed.
    # A checkpointer is required for interrupts; MemorySaver is per-process and
    # is used only for the interrupt mechanism, not as conversation memory
    # (single-turn only in this MVP). Cross-request resumption goes through the
    # signed pending_action token instead, which survives process restarts.
    return graph.compile(checkpointer=MemorySaver(), interrupt_before=[CONFIRMATION_NODE])


def run_copilot(
    llm,
    tools: List[CopilotTool],
    user_query: str,
    school_id: Optional[int] = None,
    session_id: Optional[int] = None,
    current_page: str = "",
    panel: str = "fees",
    thread_id: str = "copilot-single-turn",
) -> CopilotState:
    """Single entry point used by every backend's chat endpoint."""
    compiled = build_graph(llm, tools, panel=panel)
    initial = build_initial_state(
        user_query=user_query,
        school_id=school_id,
        session_id=session_id,
        current_page=current_page,
    )
    final = compiled.invoke(initial, config={"configurable": {"thread_id": thread_id}})
    return CopilotState(**final)


def execute_confirmed_action(
    llm,
    tools: List[CopilotTool],
    pending_action: Dict[str, Any],
    user_query: str = "",
    current_page: str = "",
    panel: str = "fees",
) -> CopilotState:
    """Run a write tool the user has explicitly approved, then narrate it.

    Used by the confirm endpoint. Kept separate from the graph's own interrupt
    resume so approval survives a server restart (the in-process checkpoint
    would not) — the signed token carries everything needed to replay the call.
    """
    tool = find_tool(tools, pending_action.get("tool"))
    if tool is None:
        logger.warning('[confirm-endpoint] pending tool %r not found', pending_action.get("tool"))
        return CopilotState(
            final_response="Ye action ab valid nahi hai, dobara try karein.",
            requires_confirmation=False,
            tool_results={"error": "pending_action_not_found"},
        )
    if not tool.is_write:
        # Guard against a tampered token pointing at a non-write tool.
        logger.warning('[confirm-endpoint] tampered token: %s is not a write tool', tool.name)
        return CopilotState(
            final_response="Ye action confirm karne ki zaroorat nahi thi.",
            requires_confirmation=False,
            tool_results={"error": "not_a_write_action"},
        )

    logger.info('[confirm-endpoint] executing %s(%s)  [WRITE - approved]', tool.name, pending_action.get("args"))
    try:
        result = tool.run(**(pending_action.get("args") or {}))
        logger.info('[confirm-endpoint] %s -> %s', tool.name, _json_safe(result, limit=400))
    except Exception as exc:  # noqa: BLE001
        logger.exception('[confirm-endpoint] %s raised', tool.name)
        result = {"error": str(exc)}

    system = render_prompt("system_prompt", panel=panel, current_page=current_page or "unknown")
    prompt = render_prompt(
        "response_generation",
        user_query=user_query or f"{tool.name} chalao",
        tool_name=tool.name,
        tool_results=_json_safe(result),
    )
    try:
        text = llm.generate(prompt, system=system)
    except LLMError:
        text = "Action ho gaya, lekin summary generate nahi ho payi."

    return CopilotState(
        final_response=text or "Action complete.",
        tool_results=result,
        requires_confirmation=False,
        selected_tool=tool.name,
        pending_action=None,
    )
