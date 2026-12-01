import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';
import { OptionThree } from './option-three';

describe('OptionThree', () => {
  const initialRequests: OrderedRequest[] = [
    { id: 'SR-2048', name: 'Authentication service', owner: 'Platform' },
    { id: 'SR-2049', name: 'Customer data sync', owner: 'Integrations' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OptionThree],
      providers: [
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

  it('shows the drag marker at the start of each draggable row without arrow controls', () => {
    const fixture = TestBed.createComponent(OptionThree);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('tbody .drag-handle')).toHaveLength(2);
    expect(compiled.querySelector('tbody tr .drag-handle')).toBe(
      compiled.querySelector('tbody tr td:first-child .drag-handle'),
    );
    expect(compiled.querySelectorAll('tbody tr[cdkDrag]')).toHaveLength(2);
    expect(compiled.querySelectorAll('tbody cdkDragHandle')).toHaveLength(0);
    expect(compiled.querySelectorAll('tbody button')).toHaveLength(0);
  });
});
