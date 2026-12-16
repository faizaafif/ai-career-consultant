import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { ResultComponent } from './result.component';
import { CareerResult, ConsultantStateService } from '../../services/consultant-state.service';

const BASE_RESULT: CareerResult = {
  topCareers: [{ title: 'Data Analyst', confidence: 0.8, reasoning: 'Fits your skills.', learningRoadmap: [] }],
  alternatives: [],
  rejectedOptions: []
};

describe('ResultComponent', () => {
  function render(result: CareerResult | null) {
    TestBed.configureTestingModule({
      imports: [ResultComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ConsultantStateService,
          useValue: {
            getResult: () => result,
            getConsultantData: () => ({}),
            reset: () => {}
          }
        }
      ]
    });
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(ResultComponent);
    fixture.detectChanges();
    const text = (selector: string) =>
      Array.from(fixture.nativeElement.querySelectorAll(selector) as NodeListOf<HTMLElement>)
        .map(el => el.textContent!.replace(/\s+/g, ' ').trim());
    return { fixture, navigate, text };
  }

  it('shows the AI-generated next steps with their timeframes', () => {
    const { text } = render({
      ...BASE_RESULT,
      nextSteps: [
        { timeframe: 'This week', action: 'Finish an SQL course.' },
        { timeframe: 'This month', action: 'Build a dashboard project.' }
      ]
    });

    expect(text('.next-steps li')).toEqual([
      'This week Finish an SQL course.',
      'This month Build a dashboard project.'
    ]);
    expect(text('.next-steps .timeframe')).toEqual(['This week', 'This month']);
    expect(text('.section-subtitle').join(' ')).toContain('toward Data Analyst');
    expect(text('.next-steps-list li').length).toBe(0);
  });

  it('falls back to generic steps when the result has none', () => {
    const { text } = render(BASE_RESULT);

    expect(text('.next-steps li').length).toBe(0);
    expect(text('.next-steps-list li').length).toBe(3);
  });

  it('falls back to generic steps when the list is empty', () => {
    const { text } = render({ ...BASE_RESULT, nextSteps: [] });

    expect(text('.next-steps-list li').length).toBe(3);
  });

  it('sends the user back to the start when there is no result', () => {
    const { navigate, text } = render(null);

    expect(navigate).toHaveBeenCalledWith(['/consultant']);
    expect(text('.career-card').length).toBe(0);
  });
});
