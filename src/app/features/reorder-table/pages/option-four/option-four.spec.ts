import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';
import { OptionFour } from './option-four';

describe('OptionFour', () => {
  const initialRequests: OrderedRequest[] = [
    { id: 'SR-2048', name: 'Authentication service', owner: 'Platform' },
    { id: 'SR-2049', name: 'Customer data sync', owner: 'Integrations' },
    { id: 'SR-2050', name: 'Reporting dashboard', owner: 'Analytics' },
  ];
  let storedRequests: OrderedRequest[];

  beforeEach(async () => {
    storedRequests = [...initialRequests];
    await TestBed.configureTestingModule({
      imports: [OptionFour],
      providers: [
        {
          provide: LocalStorageService,
          useValue: {
            loadRequests: () => [...storedRequests],
            updatePosition: async (id: string, newPosition: number) => {
              const currentIndex = storedRequests.findIndex(
                (request) => request.id === id,
              );
              const [request] = storedRequests.splice(currentIndex, 1);
              storedRequests.splice(newPosition - 1, 0, request);
              return [...storedRequests];
            },
          },
        },
      ],
    }).compileComponents();
  });

  it('moves a request to the top and persists the new order', async () => {
    const fixture = TestBed.createComponent(OptionFour);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const moveToTopButton = compiled.querySelector<HTMLButtonElement>(
      'button[aria-label="Move Reporting dashboard to the top"]',
    );
    if (!moveToTopButton) {
      throw new Error('The quick-move action is missing.');
    }

    moveToTopButton.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('tbody tr .request-name')?.textContent).toContain(
      'Reporting dashboard',
    );
    expect(storedRequests[0]?.id).toBe('SR-2050');
    expect(compiled.querySelector('.move-icon')?.tagName.toLowerCase()).toBe('svg');
    expect(compiled.querySelector('.undo-button')).toBeNull();
  });

  it('disables quick moves when a request is already at that end', () => {
    const fixture = TestBed.createComponent(OptionFour);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(
      compiled.querySelector<HTMLButtonElement>(
        'button[aria-label="Move Authentication service to the top"]',
      )?.disabled,
    ).toBe(true);
    expect(
      compiled.querySelector<HTMLButtonElement>(
        'button[aria-label="Move Reporting dashboard to the bottom"]',
      )?.disabled,
    ).toBe(true);
  });
});
