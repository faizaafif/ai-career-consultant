import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';

import {
  ConsultantStateService,
  ConsultantData,
  CareerResult
} from '../../services/consultant-state.service';
import { ResultChatComponent } from '../../components/result-chat/result-chat.component';

@Component({
  selector: 'app-result',
  standalone: true,
  imports: [CommonModule, RouterModule, ResultChatComponent],
  templateUrl: './result.component.html',
  styleUrls: ['./result.component.css']
})
export class ResultComponent implements OnInit {

  resultData: CareerResult | null = null;
  profileData: ConsultantData = {};

  constructor(
    private state: ConsultantStateService,
    private router: Router
  ) {}

  ngOnInit(): void {
    const result = this.state.getResult();

    if (!result) {
      // Nothing to show (e.g. opened /result directly or state was cleared):
      // send the user back to the start instead of spinning forever.
      this.router.navigate(['/consultant']);
      return;
    }

    this.resultData = result;
    this.profileData = this.state.getConsultantData();
  }

  restart(): void {
    this.state.reset();
    this.router.navigate(['/consultant']);
  }
}
