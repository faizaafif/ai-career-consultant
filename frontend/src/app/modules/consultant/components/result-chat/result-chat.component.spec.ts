import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ResultChatComponent } from './result-chat.component';

const CHAT_URL = 'http://localhost:5000/api/consultant/chat';

describe('ResultChatComponent', () => {
  let component: ResultChatComponent;
  let fixture: ComponentFixture<ResultChatComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResultChatComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(ResultChatComponent);
    component = fixture.componentInstance;
    component.profile = {};
    component.analysisResult = { topCareers: [], alternatives: [], rejectedOptions: [] };
    fixture.detectChanges();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const userMessages = () => component.messages.filter(m => m.role === 'user');

  it('starts with the consultant greeting', () => {
    expect(component.messages.length).toBe(1);
    expect(component.messages[0].role).toBe('assistant');
  });

  it('sends the question and appends the reply', () => {
    component.userMessage = '  What about remote work?  ';
    component.ask();

    const req = http.expectOne(CHAT_URL);
    expect(req.request.body.messages.at(-1)).toEqual({ role: 'user', content: 'What about remote work?' });
    req.flush({ success: true, data: { reply: 'Remote is feasible.' } });

    expect(component.messages.map(m => m.content)).toContain('Remote is feasible.');
    expect(component.userMessage).toBe('');
    expect(component.sending).toBeFalse();
  });

  it('ignores blank input', () => {
    component.userMessage = '   ';
    component.ask();
    http.expectNone(CHAT_URL);
    expect(component.messages.length).toBe(1);
  });

  it('rolls back a failed message, keeps the text and shows the server message', () => {
    component.userMessage = 'Hello?';
    component.ask();
    http.expectOne(CHAT_URL).flush(
      { success: false, message: 'The AI service is busy right now.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    expect(userMessages().length).toBe(0);
    expect(component.userMessage).toBe('Hello?');
    expect(component.error).toBe('The AI service is busy right now.');
    expect(component.sending).toBeFalse();
  });

  it('does not duplicate the message when retrying after a failure', () => {
    component.userMessage = 'Hello?';
    component.ask();
    http.expectOne(CHAT_URL).flush(null, { status: 500, statusText: 'Error' });

    component.ask(); // retry with the text still in the input
    const retry = http.expectOne(CHAT_URL);
    const sentUser = retry.request.body.messages.filter((m: { role: string }) => m.role === 'user');
    expect(sentUser.length).toBe(1);
    retry.flush({ success: true, data: { reply: 'Hi!' } });

    expect(userMessages().length).toBe(1);
    expect(component.error).toBeNull();
  });
});
