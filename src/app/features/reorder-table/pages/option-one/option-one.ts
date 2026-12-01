import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { LocalStorageService } from '../../data-access/local-storage.service';
import { OrderedRequest } from '../../models/ordered-request';

@Component({
  selector: 'app-option-one',
  styleUrl: './option-one.css',
  templateUrl: './option-one.html',
})
export class OptionOne implements OnInit {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  protected entries: OrderedRequest[] = [];
  protected isLoading = false;
  protected loadingEntryId: string | null = null;
  protected errorMessage: string | null = null;
  protected successMessage: string | null = null;

  protected get loadingEntryName(): string {
    return this.entries.find((entry) => entry.id === this.loadingEntryId)?.name ?? 'table order';
  }

  ngOnInit(): void {
    try {
      this.entries = this.localStorageService.loadRequests();
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error);
    }
  }

  protected async moveEntry(id: string, offset: number): Promise<void> {
    if (this.isLoading) {
      return;
    }

    const entry = this.entries.find((item) => item.id === id);
    if (!entry) {
      this.errorMessage = 'The selected request is no longer available.';
      return;
    }

    this.isLoading = true;
    this.loadingEntryId = id;
    this.errorMessage = null;
    this.successMessage = null;
    this.changeDetector.markForCheck();

    try {
      this.entries = await this.localStorageService.moveRequest(id, offset);
      this.successMessage = `${entry.name} moved ${offset < 0 ? 'up' : 'down'}. The new order is saved locally.`;
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error);
    } finally {
      this.isLoading = false;
      this.loadingEntryId = null;
      this.changeDetector.markForCheck();
    }
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : 'The table could not be updated. Please try again.';
  }
}
