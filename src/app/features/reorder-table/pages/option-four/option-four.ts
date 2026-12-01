import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';

@Component({
  selector: 'app-option-four',
  styleUrl: './option-four.css',
  templateUrl: './option-four.html',
})
export class OptionFour implements OnInit {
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

  protected async moveToPosition(requestId: string, newPosition: number): Promise<void> {
    if (this.isLoading) {
      return;
    }

    const previousPosition = this.requests.findIndex(
      (request) => request.id === requestId,
    );
    const request = this.requests[previousPosition];
    if (!request) {
      this.errorMessage = 'The selected request is no longer available.';
      return;
    }

    if (previousPosition + 1 === newPosition) {
      return;
    }

    this.isLoading = true;
    this.loadingRequestId = requestId;
    this.errorMessage = null;
    this.successMessage = null;
    this.changeDetector.markForCheck();

    try {
      this.requests = await this.localStorageService.updatePosition(
        requestId,
        newPosition,
      );
      this.successMessage = `${request.name} moved to ${
        newPosition === 1 ? 'the top' : 'the bottom'
      }. The new order is saved locally.`;
    } catch (error) {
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
