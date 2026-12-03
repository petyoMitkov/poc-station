import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  QueryList,
  ViewChildren,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { LocalStorageService } from '../../data-access/local-storage.service';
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

  protected requests: OrderedRequest[] = [];
  protected ownerFilter = '';
  protected sortColumn: SortColumn | null = null;
  protected sortDirection: SortDirection = 'ascending';
  protected orderingMode = false;
  protected isLoading = false;
  protected loadingRequestId: string | null = null;
  protected errorMessage: string | null = null;
  protected successMessage: string | null = null;
  protected liveAnnouncement = '';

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

  protected get isDragDisabled(): boolean {
    return this.isLoading || !this.orderingMode;
  }

  protected get loadingRequestName(): string {
    return (
      this.requests.find((request) => request.id === this.loadingRequestId)?.name ?? 'table order'
    );
  }

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((queryParams) => {
      this.ownerFilter = queryParams.get('owner') ?? '';
      this.sortColumn = this.getSortColumn(queryParams.get('sort'));
      this.sortDirection =
        queryParams.get('direction') === 'descending' ? 'descending' : 'ascending';
    });

    try {
      this.requests = this.localStorageService.loadRequests();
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

  protected isMoveDisabled(request: OrderedRequest, direction: MoveDirection): boolean {
    const currentIndex = this.requests.indexOf(request);
    if (this.isLoading || !this.orderingMode || currentIndex === -1) {
      return true;
    }

    return direction === 'up'
      ? currentIndex === 0
      : currentIndex === this.requests.length - 1;
  }

  private getSortColumn(value: string | null): SortColumn | null {
    return value === 'order' || value === 'request' || value === 'owner' ? value : null;
  }

  protected async moveRequest(
    request: OrderedRequest,
    direction: MoveDirection,
    activatedButton: HTMLButtonElement,
  ): Promise<void> {
    if (this.isMoveDisabled(request, direction)) {
      return;
    }

    activatedButton.blur();

    const currentIndex = this.visibleRequests.indexOf(request);
    if (currentIndex === -1) {
      this.errorMessage = 'The selected request is no longer available.';
      return;
    }

    await this.reorderRequest(currentIndex, currentIndex + (direction === 'up' ? -1 : 1));
    this.changeDetector.detectChanges();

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

  protected async dropRequest(event: CdkDragDrop<OrderedRequest[]>): Promise<void> {
    if (
      this.isDragDisabled ||
      event.previousIndex === event.currentIndex ||
      !this.visibleRequests[event.previousIndex] ||
      !this.visibleRequests[event.currentIndex]
    ) {
      return;
    }

    await this.reorderRequest(event.previousIndex, event.currentIndex);
  }

  private async reorderRequest(currentIndex: number, targetIndex: number): Promise<void> {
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

    const previousOrder = [...this.requests];
    moveItemInArray(this.requests, currentPosition, targetPosition - 1);
    this.requests = [...this.requests];
    this.isLoading = true;
    this.loadingRequestId = request.id;
    this.errorMessage = null;
    this.successMessage = null;
    this.liveAnnouncement = `${request.name} is moving from position ${currentPosition + 1} to position ${targetPosition}.`;
    this.changeDetector.detectChanges();

    try {
      this.requests = await this.localStorageService.updatePosition(request.id, targetPosition);
      this.successMessage = `${request.name} moved to position ${targetPosition}. The new order is saved locally.`;
      this.liveAnnouncement = `${request.name} moved to position ${targetPosition}. The new order is saved.`;
    } catch (error) {
      this.requests = previousOrder;
      this.errorMessage = this.getErrorMessage(error);
      this.liveAnnouncement = `${request.name} could not be moved. ${this.errorMessage}`;
    } finally {
      this.isLoading = false;
      this.loadingRequestId = null;
      this.changeDetector.markForCheck();
    }
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : 'The table could not be updated. Please try again.';
  }
}
