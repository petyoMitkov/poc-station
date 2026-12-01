import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GithubLink } from '../shared/github-link/github-link';

@Component({
  imports: [GithubLink, RouterLink],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {}
