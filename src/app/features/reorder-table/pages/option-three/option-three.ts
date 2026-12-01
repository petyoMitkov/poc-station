import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';

@Component({
  imports: [DragDropModule],
  selector: 'app-option-three',
  styleUrl: './option-three.css',
  templateUrl: './option-three.html',
})
export class OptionThree implements OnInit {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  protected requests: OrderedRequest[] = [];
  protected isLoading = false;
  protected loadingRequestId: string | null = null;
  protected errorMessage: string | null = null;
  protected successMessage: string | null = null;

  protected get loadingRequestName(): string {
    return (
      this.requests.find((request) => request.id === this.loadingRequestId)?.name ??
      'table order'
    );
  }

  ngOnInit(): void {
    try {
      this.requests = this.localStorageService.loadRequests();
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error);
    }
  }

  protected async dropRequest(event: CdkDragDrop<OrderedRequest[]>): Promise<void> {
    if (this.isLoading || event.previousIndex === event.currentIndex) {
      return;
    }

    await this.reorderRequest(event.previousIndex, event.currentIndex);
  }

  private async reorderRequest(currentIndex: number, targetIndex: number): Promise<void> {
    const request = this.requests[currentIndex];
    if (!request) {
      this.errorMessage = 'The selected request is no longer available.';
      return;
    }

    const previousOrder = [...this.requests];
    moveItemInArray(this.requests, currentIndex, targetIndex);
    this.requests = [...this.requests];
    this.isLoading = true;
    this.loadingRequestId = request.id;
    this.errorMessage = null;
    this.successMessage = null;
    this.changeDetector.markForCheck();

    try {
      this.requests = await this.localStorageService.updatePosition(
        request.id,
        targetIndex + 1,
      );
      this.successMessage = `${request.name} moved to position ${targetIndex + 1}. The new order is saved locally.`;
    } catch (error) {
      this.requests = previousOrder;
      this.errorMessage = this.getErrorMessage(error);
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
