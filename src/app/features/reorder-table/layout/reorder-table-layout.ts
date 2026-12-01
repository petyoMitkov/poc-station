import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { GithubLink } from '../../../shared/github-link/github-link';

@Component({
  imports: [GithubLink, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-reorder-table-layout',
  styleUrl: './reorder-table-layout.css',
  templateUrl: './reorder-table-layout.html',
})
export class ReorderTableLayout {}
