import re
from typing import Any, Dict, List, Optional
import httpx

from app.core.config import settings
from app.core.logging import logger

_THINK_TAG_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)


def _strip_think_tags(text: str) -> str:
    cleaned = _THINK_TAG_RE.sub("", text)
    if "</think>" in cleaned.lower():
        idx = cleaned.lower().rfind("</think>")
        cleaned = cleaned[idx + len("</think>"):]
    return cleaned.strip()


def _detect_ollama_model() -> Optional[str]:
    base = (settings.OLLAMA_BASE_URL or "").rstrip("/")
    if not base:
        return None
    try:
        with httpx.Client(timeout=2.0) as client:
            res = client.get(f"{base}/api/tags")
            if res.status_code != 200:
                return None
            models = (res.json() or {}).get("models") or []
            if not models:
                return None
            names = [m.get("name") or m.get("model") for m in models if (m.get("name") or m.get("model"))]
            if settings.OLLAMA_MODEL in names:
                return settings.OLLAMA_MODEL
            return names[0] if names else None
    except Exception:
        return None


def check_llm_health() -> Dict[str, Any]:
    """Verify whether at least one real LLM provider (Gemini, OpenAI, or Ollama) is reachable."""
    if settings.GEMINI_API_KEY:
        return {"available": True, "provider": "gemini", "model": "gemini-2.5-flash"}
    if settings.OPENAI_API_KEY:
        return {"available": True, "provider": "openai", "model": "gpt-4o-mini"}
    ollama_model = _detect_ollama_model()
    if ollama_model:
        return {"available": True, "provider": "ollama", "model": ollama_model}
    return {"available": False, "provider": "none", "model": None}


def generate_chat_completion(
    system_prompt: str,
    history_msgs: List[Dict[str, str]],
    user_message: str,
    temperature: float = 0.5,
) -> Optional[str]:
    """
    Generate a real conversational response using the configured LLM provider:
    1) Gemini (if GEMINI_API_KEY is set)
    2) OpenAI (if OPENAI_API_KEY is set)
    3) Local Ollama (if running on OLLAMA_BASE_URL)
    """
    if settings.GEMINI_API_KEY:
        try:
            from google import genai

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            history_text = "\n".join(
                f"{m['role'].upper()}: {m['content'][:500]}" for m in history_msgs[-10:]
            )
            full_prompt = (
                f"{system_prompt}\n\n"
                f"Conversation history:\n{history_text}\n\n"
                f"USER: {user_message}"
            )
            resp = client.models.generate_content(model="gemini-2.5-flash", contents=full_prompt)
            if resp.text and resp.text.strip():
                return resp.text.strip()
        except Exception as e:
            logger.warning(f"Gemini chat completion error: {e}")

    if settings.OPENAI_API_KEY:
        try:
            msgs = [{"role": "system", "content": system_prompt}]
            for m in history_msgs[-10:]:
                role = "assistant" if m.get("role") == "assistant" else "user"
                msgs.append({"role": role, "content": m.get("content", "")[:1000]})
            msgs.append({"role": "user", "content": user_message})
            with httpx.Client(timeout=30.0) as client:
                res = client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={"model": "gpt-4o-mini", "messages": msgs, "temperature": temperature},
                )
                if res.status_code == 200:
                    content = res.json()["choices"][0]["message"]["content"]
                    if content and content.strip():
                        return content.strip()
        except Exception as e:
            logger.warning(f"OpenAI chat completion error: {e}")

    ollama_model = _detect_ollama_model()
    if ollama_model:
        base = settings.OLLAMA_BASE_URL.rstrip("/")
        msgs = [{"role": "system", "content": system_prompt}]
        for m in history_msgs[-10:]:
            role = "assistant" if m.get("role") == "assistant" else "user"
            msgs.append({"role": role, "content": m.get("content", "")[:1000]})
        msgs.append({"role": "user", "content": user_message})
        try:
            with httpx.Client(timeout=120.0) as client:
                res = client.post(
                    f"{base}/api/chat",
                    json={
                        "model": ollama_model,
                        "messages": msgs,
                        "stream": False,
                        "keep_alive": "30m",
                        "options": {"temperature": temperature, "num_predict": 1200, "num_ctx": 2048},
                    },
                )
                if res.status_code == 200:
                    raw = ((res.json() or {}).get("message") or {}).get("content") or ""
                    cleaned = _strip_think_tags(raw)
                    if cleaned:
                        return cleaned
        except Exception as e:
            logger.warning(f"Ollama chat completion error: {e}")

    return None
