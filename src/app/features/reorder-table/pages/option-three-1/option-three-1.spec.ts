import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';
import { OptionThree1 } from './option-three-1';

describe('OptionThree1', () => {
  const initialRequests: OrderedRequest[] = [
    { id: 'SR-2048', name: 'Authentication service', owner: 'Platform' },
    { id: 'SR-2049', name: 'Customer data sync', owner: 'Integrations' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OptionThree1],
      providers: [
        provideRouter([{ path: '', component: OptionThree1 }]),
        {
          provide: LocalStorageService,
          useValue: {
            loadRequests: () => [...initialRequests],
            updatePosition: async (id: string, newPosition: number) => {
              const requests = [...initialRequests];
              const currentIndex = requests.findIndex((request) => request.id === id);
              const [request] = requests.splice(currentIndex, 1);
              requests.splice(newPosition - 1, 0, request);
              return requests;
            },
          },
        },
      ],
    }).compileComponents();
  });

  it('shows drag markers only while ordering mode is enabled', () => {
    const fixture = TestBed.createComponent(OptionThree1);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const orderingToggle = compiled.querySelector(
      'button[role="switch"][aria-label="Ordering mode"]',
    ) as HTMLButtonElement;

    expect(orderingToggle.getAttribute('aria-checked')).toBe('false');
    expect(compiled.querySelectorAll('tbody .drag-handle')).toHaveLength(0);
    expect(compiled.querySelectorAll('tbody tr[cdkDrag]')).toHaveLength(2);
    expect(compiled.querySelectorAll('tbody cdkDragHandle')).toHaveLength(0);

    orderingToggle.click();
    fixture.detectChanges();

    expect(orderingToggle.getAttribute('aria-checked')).toBe('true');
    expect(compiled.querySelectorAll('tbody .drag-handle')).toHaveLength(2);
    expect(compiled.querySelector('tbody tr .drag-handle')).toBe(
      compiled.querySelector('tbody tr td:first-child .drag-handle'),
    );
    expect(compiled.querySelectorAll('tbody tr[cdkDrag]')).toHaveLength(2);
    expect(compiled.querySelectorAll('tbody [cdkDragHandle]')).toHaveLength(2);
    expect(compiled.querySelectorAll('thead .sort-button:disabled')).toHaveLength(3);
    expect(compiled.querySelectorAll('tbody .row-move-button')).toHaveLength(4);
    expect(
      compiled.querySelector<HTMLButtonElement>(
        'tbody tr:first-child .row-move-button[aria-label="Move Authentication service up"]',
      )?.disabled,
    ).toBe(true);
    expect(
      compiled.querySelector<HTMLButtonElement>(
        'tbody tr:last-child .row-move-button[aria-label="Move Customer data sync down"]',
      )?.disabled,
    ).toBe(true);

    orderingToggle.click();
    fixture.detectChanges();
    expect(orderingToggle.getAttribute('aria-checked')).toBe('false');
    expect(compiled.querySelectorAll('tbody .drag-handle')).toHaveLength(0);
    expect(compiled.querySelectorAll('tbody [cdkDragHandle]')).toHaveLength(0);
    expect(compiled.querySelectorAll('tbody .row-move-button')).toHaveLength(0);
    expect(compiled.querySelectorAll('thead .sort-button:disabled')).toHaveLength(0);
  });

  it('reorders rows with the move buttons and keeps drag handles available', async () => {
    const fixture = TestBed.createComponent(OptionThree1);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    compiled.querySelector<HTMLButtonElement>('button[aria-label="Ordering mode"]')?.click();
    fixture.detectChanges();

    const movedRowUpButton = compiled.querySelector<HTMLButtonElement>(
      'button[aria-label="Move Authentication service up"]',
    );
    const movedRowDownButton = compiled.querySelector<HTMLButtonElement>(
      'button[aria-label="Move Authentication service down"]',
    );
    movedRowDownButton?.focus();
    movedRowDownButton?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(
      Array.from(compiled.querySelectorAll('.request-name')).map((element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(['Customer data sync', 'Authentication service']);
    expect(compiled.querySelectorAll('tbody [cdkDragHandle]')).toHaveLength(2);
    expect(
      compiled.querySelector<HTMLButtonElement>(
        'tbody tr:first-child .row-move-button[aria-label="Move Customer data sync up"]',
      )?.disabled,
    ).toBe(true);
    expect(compiled.querySelector('.feedback.success')?.textContent).toContain(
      'Authentication service moved to position 2',
    );
    expect(compiled.querySelector('[role="status"][aria-live="polite"]')?.textContent).toContain(
      'Authentication service moved to position 2. The new order is saved.',
    );
    expect(compiled.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
    expect(compiled.querySelector('.feedback.success')?.getAttribute('aria-hidden')).toBe('true');
    expect(document.activeElement).toBe(movedRowUpButton);
    expect(compiled.querySelectorAll('.row-move-button:focus')).toHaveLength(1);

    movedRowUpButton?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(document.activeElement).toBe(
      compiled.querySelector('button[aria-label="Move Authentication service down"]'),
    );
    expect(compiled.querySelectorAll('.row-move-button:focus')).toHaveLength(1);
  });

  it('announces the move while saving and after it completes', async () => {
    const fixture = TestBed.createComponent(OptionThree1);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    compiled.querySelector<HTMLButtonElement>('button[aria-label="Ordering mode"]')?.click();
    fixture.detectChanges();

    let completeUpdate!: (requests: OrderedRequest[]) => void;
    vi.spyOn(TestBed.inject(LocalStorageService), 'updatePosition').mockReturnValue(
      new Promise((resolve) => {
        completeUpdate = resolve;
      }),
    );

    compiled
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Move Authentication service down"]',
      )
      ?.click();
    fixture.detectChanges();

    const liveRegion = compiled.querySelector('[role="status"][aria-live="polite"]');
    expect(liveRegion?.textContent).toContain(
      'Authentication service is moving from position 1 to position 2.',
    );
    expect(compiled.querySelector('.request-status')?.getAttribute('aria-hidden')).toBe('true');

    completeUpdate([initialRequests[1], initialRequests[0]]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(liveRegion?.textContent).toContain(
      'Authentication service moved to position 2. The new order is saved.',
    );
  });

  it('keeps the original order until the user chooses a sort', () => {
    const fixture = TestBed.createComponent(OptionThree1);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(
      Array.from(compiled.querySelectorAll('.request-name')).map((element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(['Authentication service', 'Customer data sync']);
    expect(compiled.querySelector('th[aria-sort]')).toBeNull();
  });

  it('sorts the rows and synchronizes the sort to the query string', async () => {
    const fixture = TestBed.createComponent(OptionThree1);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    const ownerSort = fixture.nativeElement.querySelector(
      'th:nth-child(3) button',
    ) as HTMLButtonElement;
    ownerSort.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const owners = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.owner-cell'),
    ).map((element) => element.textContent?.trim());
    expect(owners).toEqual(['Integrations', 'Platform']);
    expect(ownerSort.parentElement?.getAttribute('aria-sort')).toBe('ascending');
    expect(router.parseUrl(router.url).queryParams).toEqual({
      sort: 'owner',
      direction: 'ascending',
    });

    ownerSort.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.owner-cell')).map(
        (element) => element.textContent?.trim(),
      ),
    ).toEqual(['Platform', 'Integrations']);
    expect(ownerSort.parentElement?.getAttribute('aria-sort')).toBe('descending');
    expect(router.parseUrl(router.url).queryParams).toEqual({
      sort: 'owner',
      direction: 'descending',
    });
  });

  it('filters by owner and synchronizes the search value to the query string', async () => {
    const fixture = TestBed.createComponent(OptionThree1);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    const search = fixture.nativeElement.querySelector(
      'input[aria-label="Filter by owner"]',
    ) as HTMLInputElement;
    search.value = 'plat';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toContain('owner=plat');
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr[cdkDrag]'),
    ).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Platform');
  });

  it('clears filter and sorting and disables those controls while ordering mode is on', async () => {
    const fixture = TestBed.createComponent(OptionThree1);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const search = compiled.querySelector(
      'input[aria-label="Filter by owner"]',
    ) as HTMLInputElement;
    search.value = 'plat';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const ownerSort = compiled.querySelector('th:nth-child(3) button') as HTMLButtonElement;
    ownerSort.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.parseUrl(router.url).queryParams).toEqual({
      owner: 'plat',
      sort: 'owner',
      direction: 'ascending',
    });

    const orderingToggle = compiled.querySelector(
      'button[role="switch"][aria-label="Ordering mode"]',
    ) as HTMLButtonElement;
    orderingToggle.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const activeSearch = compiled.querySelector(
      'input[aria-label="Filter by owner"]',
    ) as HTMLInputElement;
    expect(activeSearch.value).toBe('');
    expect(activeSearch.disabled).toBe(true);
    expect(compiled.querySelectorAll('tbody tr[cdkDrag]')).toHaveLength(2);
    expect(
      Array.from(compiled.querySelectorAll('.request-name')).map((element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(['Authentication service', 'Customer data sync']);
    expect(compiled.querySelector('th[aria-sort]')).toBeNull();
    expect(compiled.querySelectorAll('thead .sort-button:disabled')).toHaveLength(3);
    expect(activeSearch.title).toContain('unavailable while ordering mode is active');
    expect(compiled.querySelector('th:nth-child(3)')?.getAttribute('title')).toContain(
      'unavailable while ordering mode is active',
    );
    expect(router.parseUrl(router.url).queryParams).toEqual({});

    (
      compiled.querySelector(
        'button[role="switch"][aria-label="Ordering mode"]',
      ) as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(
      compiled.querySelector<HTMLInputElement>('input[aria-label="Filter by owner"]')?.disabled,
    ).toBe(false);
    expect(compiled.querySelectorAll('thead .sort-button:disabled')).toHaveLength(0);
    expect(
      compiled.querySelector<HTMLInputElement>('input[aria-label="Filter by owner"]')?.title,
    ).toBe('');
    expect(compiled.querySelector('th:nth-child(3)')?.getAttribute('title')).toBeNull();
  });

  it('initializes the filter from the owner query parameter', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?owner=Platform', OptionThree1);

    const compiled = harness.routeNativeElement as HTMLElement;
    expect(
      compiled.querySelector<HTMLInputElement>('input[aria-label="Filter by owner"]')?.value,
    ).toBe('Platform');
    expect(compiled.querySelectorAll('tbody tr[cdkDrag]')).toHaveLength(1);
  });

  it('initializes the sort from the sorting query parameters', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?sort=owner&direction=descending', OptionThree1);

    const compiled = harness.routeNativeElement as HTMLElement;
    expect(compiled.querySelector('th:nth-child(3)')?.getAttribute('aria-sort')).toBe('descending');
    expect(
      Array.from(compiled.querySelectorAll('.owner-cell')).map((element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(['Platform', 'Integrations']);
  });
});
