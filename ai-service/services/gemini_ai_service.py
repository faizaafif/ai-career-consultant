import os
import json
import logging
from dotenv import load_dotenv
from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types
from pydantic import ValidationError
from typing import List
from schemas.consultant_schema import (
    ConsultantRequest,
    ConsultantResponse,
    ChatRequest,
    NextStep,
)

load_dotenv()

logger = logging.getLogger(__name__)

API_KEY = os.getenv("GEMINI_API_KEY")
# gemini-1.5-flash is retired; override with GEMINI_MODEL if needed.
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
ANALYZE_MAX_TOKENS = int(os.getenv("GEMINI_ANALYZE_MAX_TOKENS", "8192"))
ANALYZE_ATTEMPTS = 2  # one retry on malformed/truncated output

client = genai.Client(api_key=API_KEY) if API_KEY else None


class AIServiceError(Exception):
    """An error with a client-safe message and the HTTP status to return."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _require_client() -> genai.Client:
    if client is None:
        raise AIServiceError(
            "AI service is not configured (GEMINI_API_KEY is missing).", 503
        )
    return client


def _generate(contents: str, config: dict):
    """Call Gemini, translating SDK errors into AIServiceError."""
    try:
        return _require_client().models.generate_content(
            model=MODEL_NAME, contents=contents, config=config
        )
    except genai_errors.ClientError as exc:
        logger.error("Gemini client error %s: %s", exc.code, exc)
        if exc.code == 429:
            raise AIServiceError(
                "The AI service is busy right now. Please try again shortly.", 503
            ) from exc
        # 400/401/403/404: bad key, unknown model, etc. — a server-side config problem.
        raise AIServiceError("The AI service rejected the request.", 502) from exc
    except genai_errors.ServerError as exc:
        logger.error("Gemini server error %s: %s", exc.code, exc)
        raise AIServiceError(
            "The AI service is temporarily unavailable. Please try again.", 503
        ) from exc
    except genai_errors.APIError as exc:
        logger.error("Gemini API error: %s", exc)
        raise AIServiceError("The AI service returned an error.", 502) from exc


SYSTEM_PROMPT = """
You are an experienced human career consultant.
Analyze the student profile realistically.
Reject unrealistic options.
Recommend feasible career paths.
Return ONLY valid JSON in this exact structure:

{
  "topCareers": [
    {
      "title": "",
      "confidence": 0.0,
      "reasoning": "",
      "learningRoadmap": []
    }
  ],
  "alternatives": [],
  "rejectedOptions": [
    {
      "career": "",
      "reason": ""
    }
  ],
  "nextSteps": [
    {
      "timeframe": "",
      "action": ""
    }
  ]
}

For "nextSteps", give 3 to 5 concrete actions toward the FIRST career in
"topCareers", in the order the student should do them:
- "timeframe" is short and specific: "This week", "This month",
  "Within 3 months" or "Within 6 months".
- "action" is one specific, doable task in one or two sentences. Name the
  skill, resource type, project or application it involves. Avoid generic
  advice such as "keep learning" or "build your network".
- Start from the student's current skills and close the biggest gaps first.
- Respect their constraints: with high financial pressure, put paid
  opportunities (internships, entry-level or freelance work) early; match
  their location preference; include higher studies only if they are open to it.
"""


def _val(value) -> str:
    return value if value else "Not provided"


def format_profile(profile: ConsultantRequest) -> str:
    bg = profile.background
    pers = profile.personality
    cons = profile.constraints

    skills = (
        "\n".join(f"- {s.name} ({s.level})" for s in profile.skills)
        or "- Not provided"
    )
    interests = (
        "\n".join(f"- {i}" for i in profile.interests) or "- Not provided"
    )

    return f"""Student Profile:

Background:
- Education level: {_val(bg and bg.educationLevel)}
- Field of study: {_val(bg and bg.fieldOfStudy)}
- Work experience: {_val(bg and bg.experience)}

Skills:
{skills}

Interests:
{interests}

Personality:
- Preferred work style: {_val(pers and pers.workStyle)}
- Risk tolerance: {_val(pers and pers.riskTolerance)}
- Problem-solving approach: {_val(pers and pers.problemApproach)}

Constraints:
- Preferred work location: {_val(cons and cons.locationPreference)}
- Open to higher studies: {_val(cons and cons.higherStudies)}
- Financial pressure: {_val(cons and cons.financialPressure)}
"""


def build_prompt(profile: ConsultantRequest) -> str:
    return f"""
{format_profile(profile)}
Analyze and return structured JSON only.
"""


class _GeminiConsultantResponse(ConsultantResponse):
    """The schema Gemini must follow. Gemini treats fields with defaults as
    optional and may skip them, so nextSteps is required here; replies are
    still validated against the lenient ConsultantResponse."""

    nextSteps: List[NextStep]


def _finish_reason(response):
    candidates = getattr(response, "candidates", None) or []
    return candidates[0].finish_reason if candidates else None


def analyze_profile(profile: ConsultantRequest) -> ConsultantResponse:
    contents = SYSTEM_PROMPT + "\n\n" + build_prompt(profile)
    config = {
        "temperature": 0.4,
        "max_output_tokens": ANALYZE_MAX_TOKENS,
        "response_mime_type": "application/json",
        # Gemini constrains its output to this schema.
        "response_schema": _GeminiConsultantResponse,
    }

    for attempt in range(1, ANALYZE_ATTEMPTS + 1):
        response = _generate(contents, config)
        reason = _finish_reason(response)

        if reason == genai_types.FinishReason.MAX_TOKENS:
            logger.warning(
                "Analyze attempt %d truncated at %d tokens",
                attempt, ANALYZE_MAX_TOKENS,
            )
            continue

        text = response.text
        if not text:
            # Blocked by safety filters or otherwise empty; retrying won't help.
            logger.warning("Analyze returned no text (finish_reason=%s)", reason)
            raise AIServiceError(
                "The AI service could not produce a recommendation for this profile.",
                502,
            )

        try:
            return ConsultantResponse.model_validate_json(text)
        except ValidationError as exc:
            logger.warning(
                "Analyze attempt %d returned invalid output: %s", attempt, exc
            )

    raise AIServiceError(
        "The AI service returned an incomplete recommendation. Please try again.",
        502,
    )


CHAT_SYSTEM_PROMPT = """
You are an experienced, friendly career consultant.
You will be given:
- The student's profile data
- A structured career analysis that was previously generated
- A chat history between you and the student

Your job:
- Answer the student's follow-up questions clearly and concisely.
- Use the profile and analysis result as primary context.
- If you don't know something, say so honestly instead of making things up.
- Keep answers practical and actionable for a student.
- Give reply in plain text(No bold/italic/underline).
"""


def build_chat_prompt(chat: ChatRequest) -> str:
    profile = chat.profile
    analysis = chat.analysisResult or {}

    profile_block = format_profile(profile) if profile else ""

    analysis_block = json.dumps(analysis, indent=2, ensure_ascii=False)

    history_lines = []
    for msg in chat.messages:
        prefix = "Student" if msg.role == "user" else "Consultant"
        history_lines.append(f"{prefix}: {msg.content}")

    history_block = "\n".join(history_lines)

    return f"""{profile_block}

Previous Analysis (JSON):
{analysis_block}

Conversation so far:
{history_block}

Now provide the best next reply as the career consultant.
"""


def chat_with_consultant(chat: ChatRequest) -> str:
    prompt = build_chat_prompt(chat)

    response = _generate(
        CHAT_SYSTEM_PROMPT + "\n\n" + prompt,
        {
            "temperature": 0.5,
            "max_output_tokens": 1024,
        },
    )

    if not response.text:
        raise AIServiceError("The AI service could not produce a reply.", 502)
    return response.text.strip()
