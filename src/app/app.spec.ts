import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('should render the project directory on the home route', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain(
      'Ideas intoworking prototypes.',
    );
    expect(compiled.textContent).toContain('Reorder table entries');
    expect(compiled.textContent).toContain('01 PROJECT');
    expect(compiled.textContent).not.toContain('Angular Material Playground');
  });

  it('should show Option 1 on the reorder-table route', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/reorder-table-entries');
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Option 1');
    expect(compiled.querySelector('[aria-current="page"]')?.textContent).toContain(
      'Option 1',
    );
    const backLink = compiled.querySelector('.back-link');
    const projectLabel = compiled.querySelector('.sidebar-section-label');
    if (!backLink || !projectLabel) {
      throw new Error('Sidebar project navigation is missing.');
    }
    expect(
      backLink.compareDocumentPosition(projectLabel) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('should show Option 2 with 40 requests and a position input per row', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/reorder-table-entries/option-2');
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Set the position');
    expect(compiled.querySelectorAll('tbody tr')).toHaveLength(40);
    expect(compiled.querySelectorAll('tbody input[type="number"]')).toHaveLength(40);
    expect(compiled.querySelector('[aria-current="page"]')?.textContent).toContain(
      'Option 2',
    );
  });
});
