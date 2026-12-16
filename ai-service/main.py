from fastapi import BackgroundTasks, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
import logging
import os
from datetime import datetime, timezone
from dotenv import load_dotenv
from pymongo import MongoClient

# Settings come from the nearest .env, searching up from this folder
# (the project-root .env, or ai-service/.env if you keep one there).
load_dotenv()

from schemas.consultant_schema import (
    ConsultantRequest,
    ConsultantResponse,
    ChatRequest,
    ChatResponse,
)
from services.gemini_ai_service import (
    AIServiceError,
    analyze_profile,
    chat_with_consultant,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="AI Career Consultant - Gemini")

# MongoDB is optional: leave MONGO_URI empty to run without saving history.
MONGO_URI = os.getenv("MONGO_URI", "").strip()
# pymongo's defaults (30s server selection, 20s connect) would stall each
# save for ~30s when Mongo is down. Keep them short; saves are best-effort.
MONGO_TIMEOUT_MS = int(os.getenv("MONGO_TIMEOUT_MS", "2000"))

responses_collection = None
if not MONGO_URI:
    logger.info("MONGO_URI is not set: consultation history will not be saved.")
else:
    try:
        # MongoClient connects lazily, so this only fails on a malformed URI.
        # An unreachable server surfaces later, as a timeout in save_record().
        mongo_client = MongoClient(
            MONGO_URI,
            serverSelectionTimeoutMS=MONGO_TIMEOUT_MS,
            connectTimeoutMS=MONGO_TIMEOUT_MS,
            socketTimeoutMS=MONGO_TIMEOUT_MS,
        )
        responses_collection = mongo_client["ai_career"]["gemini_responses"]
    except Exception as e:
        logger.error("Invalid MONGO_URI, history will not be saved: %s", e)


def save_record(kind: str, request: dict, response) -> None:
    """Persist a request/response pair. Runs after the HTTP response is sent."""
    if responses_collection is None:
        return
    try:
        responses_collection.insert_one({
            "type": kind,
            "request": request,
            "response": response,
            "timestamp": datetime.now(timezone.utc),
        })
    except Exception as e:
        logger.warning("Could not save %s record to MongoDB: %s", kind, e)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()}
    )

@app.exception_handler(AIServiceError)
async def ai_service_exception_handler(request: Request, exc: AIServiceError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message}
    )

@app.post("/analyze", response_model=ConsultantResponse)
def analyze(request: ConsultantRequest, background_tasks: BackgroundTasks):
    result = analyze_profile(request)
    background_tasks.add_task(
        save_record, "analyze", request.model_dump(), result.model_dump()
    )
    return result


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest, background_tasks: BackgroundTasks):
    """
    Lightweight chat endpoint to answer follow-up questions
    based on the student's profile, previous analysis, and
    the ongoing conversation history.
    """
    reply = chat_with_consultant(request)
    background_tasks.add_task(save_record, "chat", request.model_dump(), reply)
    return ChatResponse(reply=reply)
