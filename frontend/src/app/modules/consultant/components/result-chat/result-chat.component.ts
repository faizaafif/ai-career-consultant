import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CareerResult, ConsultantData } from '../../services/consultant-state.service';
import { ConsultantApiService, ChatMessage, ChatRequest } from '../../services/consultant-api.service';

/**
 * Follow-up chat with the consultant about an analysis result.
 */
@Component({
  selector: 'app-result-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './result-chat.component.html',
  styleUrls: ['./result-chat.component.css']
})
export class ResultChatComponent {

  @Input({ required: true }) profile!: ConsultantData;
  @Input({ required: true }) analysisResult!: CareerResult;

  messages: ChatMessage[] = [
    {
      role: 'assistant',
      content: 'You can ask me any follow-up questions about these career recommendations or your situation.'
    }
  ];
  userMessage = '';
  sending = false;
  error: string | null = null;

  constructor(private api: ConsultantApiService) {}

  ask(): void {
    const trimmed = this.userMessage.trim();
    if (!trimmed || this.sending) {
      return;
    }

    this.error = null;

    const userEntry: ChatMessage = { role: 'user', content: trimmed };
    this.messages.push(userEntry);

    const payload: ChatRequest = {
      profile: this.profile,
      analysisResult: this.analysisResult,
      messages: [...this.messages]
    };

    this.sending = true;

    this.api.chat(payload).subscribe({
      next: (response) => {
        this.messages.push({
          role: 'assistant',
          content: response?.data?.reply || 'Sorry, I could not generate a response right now.'
        });
        this.userMessage = '';
        this.sending = false;
      },
      error: (error) => {
        console.error('Chat error:', error);
        // Roll back the unanswered message so a retry doesn't send it twice.
        // The text stays in the input box (userMessage isn't cleared).
        const index = this.messages.lastIndexOf(userEntry);
        if (index !== -1) {
          this.messages.splice(index, 1);
        }
        this.error = error?.error?.message
          || 'Something went wrong while contacting the consultant. Please try again.';
        this.sending = false;
      }
    });
  }
}
