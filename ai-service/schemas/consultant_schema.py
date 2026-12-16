from pydantic import BaseModel
from typing import List, Optional


class Skill(BaseModel):
    name: str
    level: str


class Background(BaseModel):
    educationLevel: Optional[str] = None
    fieldOfStudy: Optional[str] = None
    experience: Optional[str] = None


class Personality(BaseModel):
    workStyle: Optional[str] = None
    riskTolerance: Optional[str] = None
    problemApproach: Optional[str] = None


class Constraints(BaseModel):
    locationPreference: Optional[str] = None
    higherStudies: Optional[str] = None
    financialPressure: Optional[str] = None


# Mirrors ConsultantData in the Angular consultant-state.service.ts
class ConsultantRequest(BaseModel):
    background: Optional[Background] = None
    skills: List[Skill] = []
    interests: List[str] = []
    personality: Optional[Personality] = None
    constraints: Optional[Constraints] = None


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    profile: Optional[ConsultantRequest] = None
    analysisResult: Optional[dict] = None
    messages: List[ChatMessage]


class ChatResponse(BaseModel):
    reply: str


class CareerRecommendation(BaseModel):
    title: str
    confidence: float
    reasoning: str
    learningRoadmap: List[str] = []


class RejectedOption(BaseModel):
    career: str
    reason: str


class NextStep(BaseModel):
    timeframe: str  # e.g. "This week", "This month", "Within 3 months"
    action: str


class ConsultantResponse(BaseModel):
    topCareers: List[CareerRecommendation]
    alternatives: List[CareerRecommendation] = []
    rejectedOptions: List[RejectedOption] = []
    # Optional so a reply without it still validates; the frontend then
    # falls back to generic steps.
    nextSteps: List[NextStep] = []
