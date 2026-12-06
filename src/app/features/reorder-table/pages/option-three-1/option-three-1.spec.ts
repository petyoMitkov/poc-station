import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, vi } from 'vitest';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';
import { OptionThree1 } from './option-three-1';

describe('OptionThree1', () => {
  let originalAnimateDescriptor: PropertyDescriptor | undefined;
  let originalScrollToDescriptor: PropertyDescriptor | undefined;
  let originalRequestAnimationFrameDescriptor: PropertyDescriptor | undefined;
  const animateMock = vi.fn();
  const scrollToMock = vi.fn();
  const pendingAnimationFrames: FrameRequestCallback[] = [];
  const requestAnimationFrameMock = vi.fn((callback: FrameRequestCallback) => {
    pendingAnimationFrames.push(callback);
    return pendingAnimationFrames.length;
  });

  const initialRequests: OrderedRequest[] = [
    { id: 'SR-2048', name: 'Authentication service', owner: 'Platform' },
    { id: 'SR-2049', name: 'Customer data sync', owner: 'Integrations' },
  ];

  beforeEach(async () => {
    originalAnimateDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animateMock,
    });
    originalScrollToDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollTo');
    Object.defineProperty(window, 'scrollTo', {
      configurable: true,
      value: scrollToMock,
    });
    originalRequestAnimationFrameDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'requestAnimationFrame',
    );
    Object.defineProperty(window, 'requestAnimationFrame', {
      configurable: true,
      value: requestAnimationFrameMock,
    });

    await TestBed.configureTestingModule({
      imports: [OptionThree1],
      providers: [
        provideRouter([{ path: '', component: OptionThree1 }]),
        {
          provide: LocalStorageService,
          useValue: {
            loadRequests: () => [...initialRequests],
            loadOrderSnapshot: () => ({ revision: 0, requests: [...initialRequests] }),
            replaceOrder: vi.fn().mockImplementation(
              async (orderedIds: string[], expectedRevision: number) => ({
                revision: expectedRevision + 1,
                requests: orderedIds.map((id) =>
                  initialRequests.find((request) => request.id === id)!,
                ),
              }),
            ),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    animateMock.mockClear();
    scrollToMock.mockClear();
    requestAnimationFrameMock.mockClear();
    pendingAnimationFrames.length = 0;
    if (originalAnimateDescriptor) {
      Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimateDescriptor);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    }
    if (originalScrollToDescriptor) {
      Object.defineProperty(window, 'scrollTo', originalScrollToDescriptor);
    } else {
      Reflect.deleteProperty(window, 'scrollTo');
    }
    if (originalRequestAnimationFrameDescriptor) {
      Object.defineProperty(
        window,
        'requestAnimationFrame',
        originalRequestAnimationFrameDescriptor,
      );
    } else {
      Reflect.deleteProperty(window, 'requestAnimationFrame');
    }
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
    for (const row of compiled.querySelectorAll<HTMLTableRowElement>('tbody tr[cdkDrag]')) {
      vi.spyOn(row, 'getBoundingClientRect').mockImplementation(
        () =>
          new DOMRect(
            0,
            Array.from(row.parentElement?.children ?? []).indexOf(row) * 60,
            0,
            60,
          ),
      );
    }
    movedRowDownButton?.focus();
    movedRowDownButton?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(animateMock).toHaveBeenCalledTimes(2);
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
      'The latest order is saved locally.',
    );
    expect(compiled.querySelector('[role="status"][aria-live="polite"]')?.textContent).toContain(
      'Moved Authentication service to position 2 of 2.',
    );
    expect(compiled.querySelector('.row-loading')).toBeNull();
    expect(compiled.querySelector('.request-status')).toBeNull();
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

  it('coalesces reorders and sends them sequentially using the returned revision', async () => {
    const fixture = TestBed.createComponent(OptionThree1);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    compiled.querySelector<HTMLButtonElement>('button[aria-label="Ordering mode"]')?.click();
    fixture.detectChanges();

    const sentOrders: string[][] = [];
    const expectedRevisions: number[] = [];
    const movedRequestIds: string[] = [];
    const completeSaves: Array<
      (snapshot: { revision: number; requests: OrderedRequest[] }) => void
    > = [];
    vi.spyOn(TestBed.inject(LocalStorageService), 'replaceOrder').mockImplementation(
      (orderIds, expectedRevision, movedRequestId) => {
        sentOrders.push([...orderIds]);
        expectedRevisions.push(expectedRevision);
        movedRequestIds.push(movedRequestId);
        return new Promise((resolve) => completeSaves.push(resolve));
      },
    );

    compiled
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Move Authentication service down"]',
      )
      ?.click();
    fixture.detectChanges();

    const liveRegion = compiled.querySelector('[role="status"][aria-live="polite"]');
    expect(liveRegion?.textContent).toContain(
      'Moved Authentication service to position 2 of 2.',
    );
    expect(
      compiled.querySelector<HTMLButtonElement>(
        'button[aria-label="Move Authentication service up"]',
      )?.disabled,
    ).toBe(false);
    compiled
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Move Authentication service up"]',
      )
      ?.click();
    fixture.detectChanges();

    expect(
      Array.from(compiled.querySelectorAll('.request-name')).map((element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(['Authentication service', 'Customer data sync']);
    expect(sentOrders).toEqual([['SR-2049', 'SR-2048']]);
    expect(compiled.querySelector('.row-loading')).toBeNull();
    expect(compiled.querySelectorAll('.row-spinner')).toHaveLength(0);

    completeSaves[0]({
      revision: 1,
      requests: [initialRequests[1], initialRequests[0]],
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(sentOrders).toEqual([
      ['SR-2049', 'SR-2048'],
      ['SR-2048', 'SR-2049'],
    ]);
    expect(expectedRevisions).toEqual([0, 1]);
    expect(movedRequestIds).toEqual(['SR-2048', 'SR-2048']);

    completeSaves[1]({ revision: 2, requests: initialRequests });
    await fixture.whenStable();
    expect(compiled.querySelector('.feedback.success')?.textContent).toContain(
      'The latest order is saved locally.',
    );
    expect(liveRegion?.textContent).toContain('Moved Authentication service to position 1 of 2.');
  });

  it('shows an error and restores the saved order when moving the fifth request fails', async () => {
    const requests: OrderedRequest[] = [
      ...initialRequests,
      { id: 'SR-2050', name: 'Reporting dashboard', owner: 'Analytics' },
      { id: 'SR-2051', name: 'Payment gateway', owner: 'Operations' },
      { id: 'SR-2052', name: 'User permissions', owner: 'Security' },
      { id: 'SR-2053', name: 'Inventory imports', owner: 'Infrastructure' },
    ];
    const originalOrder = requests.map(({ name }) => name);
    const localStorageService = TestBed.inject(LocalStorageService);
    vi.spyOn(localStorageService, 'loadOrderSnapshot').mockReturnValue({
      revision: 3,
      requests,
    });
    const failedSave = vi.spyOn(localStorageService, 'replaceOrder').mockRejectedValue(
      new Error('Simulated backend error: the fifth request could not be saved.'),
    );

    const fixture = TestBed.createComponent(OptionThree1);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    compiled.querySelector<HTMLButtonElement>('button[aria-label="Ordering mode"]')?.click();
    fixture.detectChanges();
    compiled
      .querySelector<HTMLButtonElement>('button[aria-label="Move User permissions down"]')
      ?.click();

    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(failedSave).toHaveBeenCalled();
    expect(compiled.querySelector('.feedback.error')?.textContent).toContain(
      'Simulated backend error: the fifth request could not be saved.',
    );
    expect(compiled.querySelector('.feedback.error')?.getAttribute('role')).toBe('alert');
    expect(compiled.querySelector('.retry-button')?.textContent?.trim()).toBe('Retry');
    expect(compiled.querySelector('.failure-demo-label')?.textContent).toContain(
      'Move this row to simulate a save error',
    );
    expect(requestAnimationFrameMock).toHaveBeenCalled();
    for (const callback of pendingAnimationFrames) {
      callback(0);
    }
    expect(scrollToMock).toHaveBeenCalledWith({
      top: expect.any(Number),
      behavior: 'smooth',
    });
    expect(
      Array.from(compiled.querySelectorAll('.request-name')).map((element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(originalOrder);
    expect(compiled.querySelector('.feedback.success')).toBeNull();
    expect(compiled.querySelector('[role="status"][aria-live="polite"]')?.textContent).toContain(
      'The new order could not be saved.',
    );

    compiled.querySelector<HTMLButtonElement>('.retry-button')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(failedSave).toHaveBeenCalledTimes(2);
    expect(compiled.querySelector('.feedback.error')?.textContent).toContain(
      'Simulated backend error: the fifth request could not be saved.',
    );
    expect(compiled.querySelector('.feedback.success')).toBeNull();
    expect(
      Array.from(compiled.querySelectorAll('.request-name')).map((element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(originalOrder);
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
