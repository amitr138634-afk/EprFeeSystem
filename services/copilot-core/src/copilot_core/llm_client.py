"""The single seam between copilot-core and whichever LLM provider is in use.

Nothing else in this package may import or mention a provider. The graph, the
nodes and the prompt loader only ever call ``<client>.generate(...)``, so
swapping or combining providers means rewriting this one file and touching
nothing else. Every client here (``LLMClient``, ``GroqClient``,
``FallbackLLMClient``) exposes the identical ``generate(prompt, system=None)
-> str`` shape, so the graph can't tell which one it's holding.
"""
from __future__ import annotations

import json
import logging
import re
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

# Route Python's SSL verification through the OS trust store instead of the
# certifi bundle. Needed on machines running TLS-inspecting security software
# (observed here: the provider's REST call failed CERTIFICATE_VERIFY_FAILED
# against certifi while curl and the OS both trusted the intercepting root
# fine) — without this, every generate() call fails or hangs depending on
# transport. Safe/inert on machines that don't need it.
import truststore

truststore.inject_into_ssl()

DEFAULT_MODEL = "gemini-2.0-flash"


class LLMClient:
    """Thin wrapper exposing exactly one capability: prompt in, text out."""

    def __init__(
        self,
        api_key: str,
        model: str = DEFAULT_MODEL,
        temperature: float = 0.2,
        timeout: int = 30,
    ):
        self.model_name = model
        self.temperature = temperature
        self.timeout = timeout
        self._api_key = api_key
        self._model = None  # built lazily so importing this module is cheap

    def _get_model(self):
        if self._model is None:
            # Imported here, not at module scope, so copilot-core stays
            # importable (and unit-testable with a fake client) on a machine
            # that has no provider SDK installed.
            import google.generativeai as genai

            # transport="rest" is deliberate: the SDK's default gRPC transport
            # hangs indefinitely on some Windows/network setups (observed here —
            # a gRPC call never returned while the equivalent REST call answered
            # instantly). REST is the reliable path and costs nothing.
            genai.configure(api_key=self._api_key, transport="rest")
            self._model = genai.GenerativeModel(self.model_name)
        return self._model

    def generate(self, prompt: str, system: Optional[str] = None) -> str:
        """Return the model's plain-text reply."""
        full_prompt = f"{system.strip()}\n\n{prompt}" if system else prompt
        try:
            response = self._get_model().generate_content(
                full_prompt,
                generation_config={"temperature": self.temperature},
                # Hard ceiling so a stalled provider can never hang a web worker.
                request_options={"timeout": self.timeout},
            )
            return (getattr(response, "text", "") or "").strip()
        except Exception as exc:  # noqa: BLE001 - surfaced to the caller as text
            raise LLMError(str(exc)) from exc


class GroqClient:
    """Groq's OpenAI-compatible chat-completions endpoint, called directly via
    ``requests`` — no SDK needed for one endpoint, and it keeps this file's
    dependency list identical to what the rest of copilot-core already needs.

    Used as the free-tier-friendly fallback: Groq's free tier is far more
    generous than Gemini's (day-one testing kept tripping Gemini's 20
    requests/day cap), and every question here costs 3 LLM calls (intent,
    tool-pick, response), so a fallback is the difference between "testable"
    and "quota-blocked after two questions."
    """

    API_URL = "https://api.groq.com/openai/v1/chat/completions"
    DEFAULT_MODEL = "llama-3.3-70b-versatile"

    def __init__(
        self,
        api_key: str,
        model: str = DEFAULT_MODEL,
        temperature: float = 0.2,
        timeout: int = 30,
    ):
        self.model_name = model
        self.temperature = temperature
        self.timeout = timeout
        self._api_key = api_key

    def generate(self, prompt: str, system: Optional[str] = None) -> str:
        import requests

        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})

        try:
            response = requests.post(
                self.API_URL,
                headers={"Authorization": f"Bearer {self._api_key}", "Content-Type": "application/json"},
                json={"model": self.model_name, "messages": messages, "temperature": self.temperature},
                timeout=self.timeout,
            )
            response.raise_for_status()
            data = response.json()
            return (data["choices"][0]["message"]["content"] or "").strip()
        except Exception as exc:  # noqa: BLE001 - surfaced to the caller as text
            raise LLMError(str(exc)) from exc


class FallbackLLMClient:
    """Tries each client in order, falling through to the next on failure.

    Exposes the same ``generate()`` shape as every other client here, so
    ``graph.py`` never needs to know it's holding more than one provider —
    it just calls ``.generate()`` and either gets text back or an ``LLMError``
    if every provider in the chain failed.
    """

    def __init__(self, clients: List[Any]):
        if not clients:
            raise ValueError("FallbackLLMClient needs at least one client")
        self._clients = clients

    def generate(self, prompt: str, system: Optional[str] = None) -> str:
        errors = []
        for i, client in enumerate(self._clients):
            try:
                return client.generate(prompt, system=system)
            except LLMError as exc:
                provider = type(client).__name__
                logger.warning('[llm-fallback] %s failed (%d/%d): %s', provider, i + 1, len(self._clients), exc)
                errors.append(f"{provider}: {exc}")
        raise LLMError("; ".join(errors))


class LLMError(RuntimeError):
    """Raised when the provider call fails, so nodes can degrade gracefully."""


def parse_json_reply(raw: str) -> Dict[str, Any]:
    """Best-effort JSON extraction from an LLM reply.

    Models wrap JSON in prose or ```json fences often enough that a bare
    ``json.loads`` is unreliable, and a failed parse here would break the whole
    graph — so fall back to the first balanced ``{...}`` block.
    """
    if not raw:
        return {}
    text = raw.strip()

    fenced = re.search(r"```(?:json)?\s*(.+?)\s*```", text, re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()

    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        pass

    start = text.find("{")
    if start == -1:
        return {}
    depth = 0
    for idx in range(start, len(text)):
        if text[idx] == "{":
            depth += 1
        elif text[idx] == "}":
            depth -= 1
            if depth == 0:
                try:
                    parsed = json.loads(text[start : idx + 1])
                    return parsed if isinstance(parsed, dict) else {}
                except json.JSONDecodeError:
                    return {}
    return {}
