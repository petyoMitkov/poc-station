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

  it('should render the lab directory on the home route', async () => {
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
    expect(compiled.textContent).toContain('01 LAB');
    expect(compiled.textContent).not.toContain('Angular Material Playground');
    expect(
      compiled.querySelector<HTMLAnchorElement>(
        'a.github-link[href="https://github.com/petyoMitkov/poc-station"]',
      )?.target,
    ).toBe('_blank');
  });

  it('should show Option 1 on the reorder-table route', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/reorder-table-entries');
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Move one row at a time');
    expect(compiled.querySelector('[aria-current="page"]')?.textContent).toContain(
      'Option 1',
    );
    const backLink = compiled.querySelector('.back-link');
    const labLabel = compiled.querySelector('.sidebar-section-label');
    if (!backLink || !labLabel) {
      throw new Error('Sidebar lab navigation is missing.');
    }
    expect(
      backLink.compareDocumentPosition(labLabel) &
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
    expect(compiled.querySelector('h1')?.textContent).toContain('Set an exact position');
    expect(compiled.querySelectorAll('tbody tr')).toHaveLength(40);
    expect(compiled.querySelectorAll('tbody input[type="number"]')).toHaveLength(40);
    expect(compiled.querySelector('[aria-current="page"]')?.textContent).toContain(
      'Option 2',
    );
  });

  it('should show Option 4 with quick-move actions', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/reorder-table-entries/option-4');
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain(
      'Move a row to either end',
    );
    expect(compiled.querySelectorAll('tbody tr')).toHaveLength(40);
    expect(compiled.querySelectorAll('tbody .move-button')).toHaveLength(80);
    expect(compiled.querySelector('[aria-current="page"]')?.textContent).toContain(
      'Option 4',
    );
    expect(compiled.querySelector('.undo-button')).toBeNull();
  });
});
