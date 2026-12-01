import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';

@Component({
  imports: [FormsModule],
  selector: 'app-option-two',
  styleUrl: './option-two.css',
  templateUrl: './option-two.html',
})
export class OptionTwo implements OnInit {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  protected requests: OrderedRequest[] = [];
  protected readonly positionInputs: Record<string, number | null> = {};
  protected isLoading = false;
  protected hasLoaded = false;
  protected loadingRequestId: string | null = null;
  protected errorMessage: string | null = null;
  protected successMessage: string | null = null;

  protected get loadingRequestName(): string {
    return (
      this.requests.find((request) => request.id === this.loadingRequestId)?.name ??
      'table order'
    );
  }

  protected canApplyPosition(requestId: string): boolean {
    const position = this.positionInputs[requestId];
    return (
      position !== null &&
      position !== undefined &&
      Number.isInteger(position) &&
      position >= 1 &&
      position <= this.requests.length
    );
  }

  ngOnInit(): void {
    try {
      this.requests = this.localStorageService.loadRequests();
      this.syncPositionInputs();
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error);
    } finally {
      this.hasLoaded = true;
    }
  }

  protected async applyPosition(requestId: string): Promise<void> {
    const newPosition = this.positionInputs[requestId];
    if (
      this.isLoading ||
      newPosition === null ||
      newPosition === undefined ||
      !Number.isInteger(newPosition) ||
      newPosition < 1 ||
      newPosition > this.requests.length
    ) {
      return;
    }

    const request = this.requests.find((item) => item.id === requestId);
    if (!request) {
      this.errorMessage = 'The selected request is no longer available.';
      return;
    }

    this.isLoading = true;
    this.loadingRequestId = requestId;
    this.errorMessage = null;
    this.successMessage = null;
    this.changeDetector.markForCheck();

    try {
      this.requests = await this.localStorageService.updatePosition(requestId, newPosition);
      this.syncPositionInputs();
      this.successMessage = `${request.name} moved to position ${newPosition}.`;
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error);
    } finally {
      this.isLoading = false;
      this.loadingRequestId = null;
      this.changeDetector.markForCheck();
    }
  }

  private syncPositionInputs(): void {
    this.requests.forEach((request, index) => {
      this.positionInputs[request.id] = index + 1;
    });
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : 'The table could not be updated. Please try again.';
  }
}
