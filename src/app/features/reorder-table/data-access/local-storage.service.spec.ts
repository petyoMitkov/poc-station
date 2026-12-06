import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalStorageService } from './local-storage.service';

describe('LocalStorageService', () => {
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('applies versioned order updates and rejects stale versions', async () => {
    localStorage.clear();
    vi.useFakeTimers();

    const service = new LocalStorageService();
    const originalSnapshot = service.loadOrderSnapshot();
    const reorderedIds = originalSnapshot.requests.map(({ id }) => id);
    [reorderedIds[0], reorderedIds[1]] = [reorderedIds[1], reorderedIds[0]];

    const movedRequestId = originalSnapshot.requests[0].id;
    const save = service.replaceOrder(reorderedIds, originalSnapshot.revision, movedRequestId);
    const staleSave = service.replaceOrder(reorderedIds, originalSnapshot.revision, movedRequestId);

    await vi.advanceTimersByTimeAsync(4000);

    await expect(save).resolves.toMatchObject({
      revision: originalSnapshot.revision + 1,
      requests: reorderedIds.map((id) =>
        originalSnapshot.requests.find((request) => request.id === id),
      ),
    });
    await expect(staleSave).rejects.toThrow('order changed');
    expect(service.loadOrderSnapshot().revision).toBe(originalSnapshot.revision + 1);
    expect(service.loadRequests().map(({ id }) => id)).toEqual(reorderedIds);
  });

  it('simulates a backend error when the fifth request is moved', async () => {
    localStorage.clear();
    vi.useFakeTimers();

    const service = new LocalStorageService();
    const originalSnapshot = service.loadOrderSnapshot();
    const reorderedIds = originalSnapshot.requests.map(({ id }) => id);
    const movedRequestId = reorderedIds[4];
    [reorderedIds[4], reorderedIds[5]] = [reorderedIds[5], reorderedIds[4]];

    const save = service.replaceOrder(reorderedIds, originalSnapshot.revision, movedRequestId);
    const rejection = expect(save).rejects.toThrow(
      'Simulated backend error: the fifth request could not be saved.',
    );
    await vi.advanceTimersByTimeAsync(2000);
    await rejection;

    expect(service.loadOrderSnapshot()).toEqual(originalSnapshot);

    const retry = service.replaceOrder(reorderedIds, originalSnapshot.revision, movedRequestId);
    const retryRejection = expect(retry).rejects.toThrow(
      'Simulated backend error: the fifth request could not be saved.',
    );
    await vi.advanceTimersByTimeAsync(2000);
    await retryRejection;
    expect(service.loadOrderSnapshot()).toEqual(originalSnapshot);
  });
});
