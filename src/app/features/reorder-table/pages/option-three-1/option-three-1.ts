import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  LocalStorageService,
  OrderVersionConflictError,
} from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';

type SortColumn = 'order' | 'request' | 'owner';
type SortDirection = 'ascending' | 'descending';
type MoveDirection = 'up' | 'down';

@Component({
  imports: [DragDropModule, FormsModule],
  selector: 'app-option-three-1',
  styleUrl: './option-three-1.css',
  templateUrl: './option-three-1.html',
})
export class OptionThree1 implements OnInit {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  @ViewChildren('moveControl') private moveControls!: QueryList<ElementRef<HTMLButtonElement>>;
  @ViewChildren('requestRow') private requestRows!: QueryList<ElementRef<HTMLTableRowElement>>;
  @ViewChild('saveError') private saveErrorElement?: ElementRef<HTMLDivElement>;

  protected requests: OrderedRequest[] = [];
  protected ownerFilter = '';
  protected sortColumn: SortColumn | null = null;
  protected sortDirection: SortDirection = 'ascending';
  protected orderingMode = false;
  protected errorMessage: string | null = null;
  protected successMessage: string | null = null;
  protected liveAnnouncement = '';
  private orderRevision = 0;
  private lastSavedRequests: OrderedRequest[] = [];
  private pendingOrder: { requestIds: string[]; movedRequestId: string } | null = null;
  private failedOrder: { requestIds: string[]; movedRequestId: string } | null = null;
  private isSavingOrder = false;

  protected get visibleRequests(): OrderedRequest[] {
    const filter = this.ownerFilter.trim().toLocaleLowerCase();
    const filteredRequests = this.requests.filter((request) =>
      request.owner.toLocaleLowerCase().includes(filter),
    );

    if (!this.sortColumn) {
      return filteredRequests;
    }

    const direction = this.sortDirection === 'ascending' ? 1 : -1;
    return [...filteredRequests].sort((first, second) => {
      if (this.sortColumn === 'order') {
        return (this.requests.indexOf(first) - this.requests.indexOf(second)) * direction;
      }

      const firstValue = this.sortColumn === 'request' ? first.name : first.owner;
      const secondValue = this.sortColumn === 'request' ? second.name : second.owner;
      return firstValue.localeCompare(secondValue, undefined, { sensitivity: 'base' }) * direction;
    });
  }

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((queryParams) => {
      this.ownerFilter = queryParams.get('owner') ?? '';
      this.sortColumn = this.getSortColumn(queryParams.get('sort'));
      this.sortDirection =
        queryParams.get('direction') === 'descending' ? 'descending' : 'ascending';
    });

    try {
      const snapshot = this.localStorageService.loadOrderSnapshot();
      this.requests = snapshot.requests;
      this.lastSavedRequests = [...snapshot.requests];
      this.orderRevision = snapshot.revision;
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error);
      this.liveAnnouncement = this.errorMessage;
    }
  }

  protected updateOwnerFilter(value: string): void {
    this.ownerFilter = value;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { owner: value || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected sortBy(column: SortColumn): void {
    const direction =
      this.sortColumn === column && this.sortDirection === 'ascending' ? 'descending' : 'ascending';

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { sort: column, direction },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected toggleOrderingMode(): void {
    this.orderingMode = !this.orderingMode;
    if (this.orderingMode) {
      this.ownerFilter = '';
      this.sortColumn = null;
      this.sortDirection = 'ascending';
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { owner: null, sort: null, direction: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  protected getSortDirection(column: SortColumn): SortDirection | null {
    return this.sortColumn === column ? this.sortDirection : null;
  }

  protected getPosition(request: OrderedRequest): number {
    return this.requests.indexOf(request) + 1;
  }

  protected get failedOrderCanBeRetried(): boolean {
    return this.failedOrder !== null;
  }

  protected retryOrderSave(): void {
    if (!this.failedOrder || this.isSavingOrder) {
      return;
    }

    const requestsById = new Map(this.lastSavedRequests.map((request) => [request.id, request]));
    const retryRequests = this.failedOrder.requestIds.map((id) => requestsById.get(id));
    const savedRequests = retryRequests.filter(
      (request): request is OrderedRequest => request !== undefined,
    );
    if (savedRequests.length !== retryRequests.length) {
      this.errorMessage = 'The saved requests changed. Reload the page before trying again.';
      this.liveAnnouncement = this.errorMessage;
      return;
    }

    this.requests = savedRequests;
    this.pendingOrder = this.failedOrder;
    this.failedOrder = null;
    this.errorMessage = null;
    this.successMessage = 'Retrying the order save in the background.';
    this.liveAnnouncement = this.successMessage;
    this.changeDetector.detectChanges();
    void this.flushPendingOrder();
  }

  protected isMoveDisabled(request: OrderedRequest, direction: MoveDirection): boolean {
    const currentIndex = this.requests.indexOf(request);
    if (!this.orderingMode || currentIndex === -1) {
      return true;
    }

    return direction === 'up'
      ? currentIndex === 0
      : currentIndex === this.requests.length - 1;
  }

  private getSortColumn(value: string | null): SortColumn | null {
    return value === 'order' || value === 'request' || value === 'owner' ? value : null;
  }

  protected moveRequest(
    request: OrderedRequest,
    direction: MoveDirection,
    activatedButton: HTMLButtonElement,
  ): void {
    if (this.isMoveDisabled(request, direction)) {
      return;
    }

    activatedButton.blur();

    const currentIndex = this.visibleRequests.indexOf(request);
    if (currentIndex === -1) {
      this.errorMessage = 'The selected request is no longer available.';
      return;
    }

    const previousRowTops = new Map(
      this.requestRows.map(({ nativeElement }) => [
        nativeElement.dataset['requestId'] ?? '',
        nativeElement.getBoundingClientRect().top,
      ]),
    );
    this.reorderRequest(currentIndex, currentIndex + (direction === 'up' ? -1 : 1));
    this.changeDetector.detectChanges();
    this.animateReorderedRows(previousRowTops);

    const requestControls = this.moveControls.filter(
      ({ nativeElement }) => nativeElement.dataset['requestId'] === request.id,
    );
    const focusedControl =
      requestControls.find(
        ({ nativeElement }) =>
          nativeElement.dataset['direction'] === direction && !nativeElement.disabled,
      ) ??
      requestControls.find(
        ({ nativeElement }) =>
          nativeElement.dataset['direction'] !== direction && !nativeElement.disabled,
      );
    focusedControl?.nativeElement.focus({ preventScroll: true });
  }

  private animateReorderedRows(previousRowTops: Map<string, number>): void {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    for (const { nativeElement: row } of this.requestRows) {
      const requestId = row.dataset['requestId'];
      const previousTop = requestId ? previousRowTops.get(requestId) : undefined;
      if (previousTop === undefined || typeof row.animate !== 'function') {
        continue;
      }

      const offsetY = previousTop - row.getBoundingClientRect().top;
      if (offsetY === 0) {
        continue;
      }

      // FLIP: animate each row from its old screen position to its new one.
      row.animate(
        [{ transform: `translateY(${offsetY}px)` }, { transform: 'translateY(0)' }],
        { duration: 240, easing: 'ease-out' },
      );
    }
  }

  protected dropRequest(event: CdkDragDrop<OrderedRequest[]>): void {
    if (
      this.isDragDisabled ||
      event.previousIndex === event.currentIndex ||
      !this.visibleRequests[event.previousIndex] ||
      !this.visibleRequests[event.currentIndex]
    ) {
      return;
    }

    this.reorderRequest(event.previousIndex, event.currentIndex);
  }

  protected get isDragDisabled(): boolean {
    return !this.orderingMode;
  }

  private reorderRequest(currentIndex: number, targetIndex: number): void {
    const request = this.visibleRequests[currentIndex];
    const targetRequest = this.visibleRequests[targetIndex];
    if (!request || !targetRequest) {
      this.errorMessage = 'The selected request is no longer available.';
      this.liveAnnouncement = this.errorMessage;
      return;
    }

    const targetPosition = this.requests.indexOf(targetRequest) + 1;
    const currentPosition = this.requests.indexOf(request);
    if (targetPosition === 0 || currentPosition === -1) {
      this.errorMessage = 'The selected request is no longer available.';
      this.liveAnnouncement = this.errorMessage;
      return;
    }

    moveItemInArray(this.requests, currentPosition, targetPosition - 1);
    this.requests = [...this.requests];
    this.errorMessage = null;
    this.successMessage = `${request.name} moved to position ${targetPosition}. Saving locally in the background.`;
    this.liveAnnouncement = `Moved ${request.name} to position ${targetPosition} of ${this.requests.length}.`;
    this.changeDetector.detectChanges();

    // Keep only the newest desired order; the save loop sends it after the active request.
    this.pendingOrder = {
      requestIds: this.requests.map(({ id }) => id),
      movedRequestId: request.id,
    };
    void this.flushPendingOrder();
  }

  private async flushPendingOrder(): Promise<void> {
    if (this.isSavingOrder) {
      return;
    }

    this.isSavingOrder = true;
    try {
      // One request at a time; rapid user moves collapse into the latest pending order.
      while (this.pendingOrder !== null) {
        const orderToSave = this.pendingOrder;
        this.pendingOrder = null;

        try {
          const savedSnapshot = await this.localStorageService.replaceOrder(
            orderToSave.requestIds,
            this.orderRevision,
            orderToSave.movedRequestId,
          );
          this.orderRevision = savedSnapshot.revision;
          this.lastSavedRequests = [...savedSnapshot.requests];

          if (!this.pendingOrder) {
            this.successMessage = 'The latest order is saved locally.';
          }
        } catch (error) {
          this.handleOrderSaveError(error, orderToSave);
          return;
        }
      }
    } finally {
      this.isSavingOrder = false;
      this.changeDetector.markForCheck();
    }
  }

  private handleOrderSaveError(
    error: unknown,
    failedOrder: { requestIds: string[]; movedRequestId: string },
  ): void {
    this.pendingOrder = null;
    this.failedOrder = failedOrder;

    if (error instanceof OrderVersionConflictError) {
      // Do not retry an order based on stale data; show the authoritative version.
      this.requests = error.latestSnapshot.requests;
      this.lastSavedRequests = [...error.latestSnapshot.requests];
      this.orderRevision = error.latestSnapshot.revision;
      this.errorMessage =
        'The order changed elsewhere. The latest saved order has been loaded; please review and try again.';
    } else {
      // Revert optimistic UI changes so the table matches the last confirmed order.
      this.requests = [...this.lastSavedRequests];
      this.errorMessage = this.getErrorMessage(error);
    }

    this.successMessage = null;
    this.liveAnnouncement = `The new order could not be saved. ${this.errorMessage}`;
    this.changeDetector.detectChanges();

    requestAnimationFrame(() => {
      const errorElement = this.saveErrorElement?.nativeElement;
      if (!errorElement) {
        return;
      }

      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const top = errorElement.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    });
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : 'The table could not be updated. Please try again.';
  }
}
