import { Injectable } from '@angular/core';

/* ===============================
   DATA MODELS (Strong Typing)
   =============================== */

export interface BackgroundInfo {
  educationLevel: string;
  fieldOfStudy: string;
  experience: string;
}

export interface SkillInfo {
  name: string;
  level: string;
}

export interface PersonalityInfo {
  workStyle: string;
  riskTolerance: string;
  problemApproach: string;
}

export interface ConstraintInfo {
  locationPreference: string;
  higherStudies: string;
  financialPressure: string;
}

/* Must stay in sync with ConsultantRequest in ai-service/schemas/consultant_schema.py */
export interface ConsultantData {
  background?: BackgroundInfo;
  skills?: SkillInfo[];
  interests?: string[];
  personality?: PersonalityInfo;
  constraints?: ConstraintInfo;
}

/* Mirrors ConsultantResponse in ai-service/schemas/consultant_schema.py */
export interface CareerRecommendation {
  title: string;
  confidence: number;
  reasoning: string;
  learningRoadmap: string[];
}

export interface RejectedOption {
  career: string;
  reason: string;
}

export interface NextStep {
  timeframe: string;
  action: string;
}

export interface CareerResult {
  topCareers: CareerRecommendation[];
  alternatives: CareerRecommendation[];
  rejectedOptions: RejectedOption[];
  // Optional: absent in results saved before it was added, or if the AI
  // left it out. The result page then shows generic steps.
  nextSteps?: NextStep[];
}

interface PersistedState {
  data: ConsultantData;
  result: CareerResult | null;
}

/* ===============================
   STATE SERVICE
   State is mirrored to sessionStorage so a page refresh doesn't lose
   the user's answers or result. sessionStorage is per-tab and cleared
   when the tab closes.
   =============================== */

const STORAGE_KEY = 'careerConsultant.state';

@Injectable({
  providedIn: 'root'
})
export class ConsultantStateService {

  /* ----------- Core Consultation Data ----------- */
  private data: ConsultantData = {};

  /* ----------- AI Result ----------- */
  private result: CareerResult | null = null;

  constructor() {
    this.load();
  }

  /* ===============================
     SETTERS (Save user answers)
     =============================== */

  setBackground(background: BackgroundInfo): void {
    this.data.background = background;
    this.save();
  }

  setSkills(skills: SkillInfo[]): void {
    this.data.skills = skills;
    this.save();
  }

  setInterests(interests: string[]): void {
    this.data.interests = interests;
    this.save();
  }

  setPersonality(personality: PersonalityInfo): void {
    this.data.personality = personality;
    this.save();
  }

  setConstraints(constraints: ConstraintInfo): void {
    this.data.constraints = constraints;
    this.save();
  }

  /* ===============================
     GETTERS (Read consultation data)
     =============================== */

  getConsultantData(): ConsultantData {
    return this.data;
  }

  getBackground(): BackgroundInfo | undefined {
    return this.data.background;
  }

  getSkills(): SkillInfo[] {
    return this.data.skills ?? [];
  }

  getInterests(): string[] {
    return this.data.interests ?? [];
  }

  getPersonality(): PersonalityInfo | undefined {
    return this.data.personality;
  }

  getConstraints(): ConstraintInfo | undefined {
    return this.data.constraints;
  }

  /* ===============================
     AI RESULT STORAGE
     =============================== */

  setResult(result: CareerResult): void {
    this.result = result;
    this.save();
  }

  getResult(): CareerResult | null {
    return this.result;
  }

  /* ===============================
     RESET (Start fresh consultation)
     =============================== */

  reset(): void {
    this.data = {};
    this.result = null;
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable: nothing to clear */
    }
  }

  /* ===============================
     PERSISTENCE
     =============================== */

  private save(): void {
    try {
      const state: PersistedState = { data: this.data, result: this.result };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked (e.g. private mode): keep in-memory only */
    }
  }

  private load(): void {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const state = JSON.parse(raw) as Partial<PersistedState>;
      this.data = state.data ?? {};
      this.result = state.result ?? null;
    } catch {
      /* corrupt or unavailable storage: start fresh */
      this.data = {};
      this.result = null;
    }
  }
}
