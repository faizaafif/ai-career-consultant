import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { CareerResult, ConsultantData } from './consultant-state.service';

/* Backend wraps the AI service response as { success, data } */
export interface CareerAnalysisResponse {
  success: boolean;
  data: CareerResult;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  profile: any;
  analysisResult: any;
  messages: ChatMessage[];
}

export interface ChatResponse {
  reply: string;
}

@Injectable({
  providedIn: 'root'
})
export class ConsultantApiService {

  // Relative: `ng serve` proxies /api to the backend (see proxy.conf.js).
  // In production, serve the app and the API from the same origin.
  private API_URL = '/api/consultant';

  constructor(private http: HttpClient) {}

  analyzeCareer(data: ConsultantData): Observable<CareerAnalysisResponse> {
    return this.http.post<CareerAnalysisResponse>(`${this.API_URL}/analyze`, data);
  }

  chat(payload: ChatRequest): Observable<{ success: boolean; data: ChatResponse }> {
    return this.http.post<{ success: boolean; data: ChatResponse }>(
      `${this.API_URL}/chat`,
      payload
    );
  }
}
