import { Injectable } from '@angular/core';
import { OrderedRequest } from '../models/ordered-request';

const STORAGE_KEY = 'poc-station.reorder-table.option-2';
const UPDATE_DELAY_MS = 2000;
const SIMULATED_FAILURE_POSITION = 5;

export interface OrderedRequestSnapshot {
  revision: number;
  requests: OrderedRequest[];
}

function isOrderSnapshot(value: unknown): value is OrderedRequestSnapshot {
  if (typeof value !== 'object' || value === null || !('revision' in value)) {
    return false;
  }

  return (
    typeof value.revision === 'number' &&
    Number.isInteger(value.revision) &&
    value.revision >= 0 &&
    'requests' in value &&
    Array.isArray(value.requests)
  );
}

export class OrderVersionConflictError extends Error {
  constructor(readonly latestSnapshot: OrderedRequestSnapshot) {
    super('The service request order changed before this update could be saved.');
    this.name = 'OrderVersionConflictError';
  }
}

const REQUEST_NAMES = [
  'Authentication service',
  'Customer data sync',
  'Reporting dashboard',
  'Payment gateway',
  'User permissions',
  'Inventory imports',
  'Notification rules',
  'Audit log export',
  'Search indexing',
  'Profile management',
  'Invoice processing',
  'Catalog updates',
  'Session monitoring',
  'Data retention',
  'Email delivery',
  'Usage analytics',
  'Access review',
  'Order fulfillment',
  'Document storage',
  'Webhook retries',
  'Billing reconciliation',
  'Support portal',
  'Account provisioning',
  'Product recommendations',
  'API rate limits',
  'Backup verification',
  'Tax calculation',
  'Mobile app release',
  'Fraud detection',
  'Partner integration',
  'Cache invalidation',
  'Service health checks',
  'Feature flags',
  'Data warehouse load',
  'Subscription updates',
  'SAML configuration',
  'Content moderation',
  'Encryption rotation',
  'Incident follow-up',
  'Performance review',
];

const OWNERS = [
  'Platform',
  'Integrations',
  'Analytics',
  'Operations',
  'Security',
  'Product',
  'Infrastructure',
  'Customer Success',
];

@Injectable({ providedIn: 'root' })
export class LocalStorageService {
  // A real backend must enforce this queue's version check in a database transaction.
  private orderUpdateQueue: Promise<void> = Promise.resolve();

  loadRequests(): OrderedRequest[] {
    return this.loadOrderSnapshot().requests;
  }

  loadOrderSnapshot(): OrderedRequestSnapshot {
    const storedRequests = localStorage.getItem(STORAGE_KEY);
    if (storedRequests === null) {
      const initialRequests = this.createInitialRequests();
      const initialSnapshot = { revision: 0, requests: initialRequests };
      this.writeSnapshot(initialSnapshot);
      return initialSnapshot;
    }

    let parsedValue: unknown;
    try {
      parsedValue = JSON.parse(storedRequests);
    } catch {
      throw new Error('Saved table data is invalid JSON. Clear the saved data and reload.');
    }

    // Continue to read the array format written by earlier versions of the demo.
    if (this.isOrderedRequests(parsedValue)) {
      return { revision: 0, requests: parsedValue };
    }

    if (!isOrderSnapshot(parsedValue) || !this.isOrderedRequests(parsedValue.requests)) {
      throw new Error('Saved table data has an invalid format. Clear the saved data and reload.');
    }

    return parsedValue;
  }

  replaceOrder(
    orderedRequestIds: string[],
    expectedRevision: number,
    movedRequestId: string,
  ): Promise<OrderedRequestSnapshot> {
    const update = this.orderUpdateQueue.then(() =>
      this.replaceOrderTransaction(orderedRequestIds, expectedRevision, movedRequestId),
    );

    // A failed request must not leave the queue rejected and block later updates.
    this.orderUpdateQueue = update.then(
      () => undefined,
      () => undefined,
    );
    return update;
  }

  private async replaceOrderTransaction(
    orderedRequestIds: string[],
    expectedRevision: number,
    movedRequestId: string,
  ): Promise<OrderedRequestSnapshot> {
    await this.simulateRequestDelay();

    const currentSnapshot = this.loadOrderSnapshot();
    if (currentSnapshot.revision !== expectedRevision) {
      throw new OrderVersionConflictError(currentSnapshot);
    }

    const requestsById = new Map(currentSnapshot.requests.map((request) => [request.id, request]));
    const orderedIds = new Set(orderedRequestIds);
    if (
      orderedRequestIds.length !== requestsById.size ||
      orderedIds.size !== requestsById.size ||
      orderedRequestIds.some((id) => !requestsById.has(id))
    ) {
      throw new Error('The new order must contain every request exactly once.');
    }

    // Demo failure: moving the request currently in row five simulates a backend error.
    const failedRequestIndex = currentSnapshot.requests.findIndex(
      ({ id }) => id === movedRequestId,
    );
    if (
      failedRequestIndex === SIMULATED_FAILURE_POSITION - 1 &&
      orderedRequestIds.indexOf(movedRequestId) !== failedRequestIndex
    ) {
      throw new Error('Simulated backend error: the fifth request could not be saved.');
    }

    const nextSnapshot = {
      revision: currentSnapshot.revision + 1,
      requests: orderedRequestIds.map((id) => requestsById.get(id)!),
    };
    this.writeSnapshot(nextSnapshot);
    return nextSnapshot;
  }

  async updatePosition(id: string, newPosition: number): Promise<OrderedRequest[]> {
    const requests = this.loadRequests();
    const currentIndex = this.findRequestIndex(requests, id);
    this.validatePosition(newPosition, requests.length);

    await this.simulateRequestDelay();

    return this.moveRequestToIndex(requests, currentIndex, newPosition - 1);
  }

  async moveRequest(id: string, offset: number): Promise<OrderedRequest[]> {
    const requests = this.loadRequests();
    const currentIndex = this.findRequestIndex(requests, id);
    if (!Number.isInteger(offset)) {
      throw new Error('Request movement must use a whole-number offset.');
    }

    const targetIndex = currentIndex + offset;
    if (targetIndex < 0 || targetIndex >= requests.length) {
      return requests;
    }

    await this.simulateRequestDelay();

    return this.moveRequestToIndex(requests, currentIndex, targetIndex);
  }

  private findRequestIndex(requests: OrderedRequest[], id: string): number {
    const index = requests.findIndex((request) => request.id === id);
    if (index === -1) {
      throw new Error(`Request "${id}" was not found.`);
    }

    return index;
  }

  private validatePosition(position: number, requestCount: number): void {
    if (!Number.isInteger(position) || position < 1 || position > requestCount) {
      throw new Error(`Position must be a whole number between 1 and ${requestCount}.`);
    }
  }

  private moveRequestToIndex(
    requests: OrderedRequest[],
    currentIndex: number,
    targetIndex: number,
  ): OrderedRequest[] {
    const [request] = requests.splice(currentIndex, 1);
    requests.splice(targetIndex, 0, request);
    this.saveRequests(requests);
    return requests;
  }

  private simulateRequestDelay(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, UPDATE_DELAY_MS));
  }

  private createInitialRequests(): OrderedRequest[] {
    return REQUEST_NAMES.map((name, index) => ({
      id: `SR-${String(2048 + index)}`,
      name,
      owner: OWNERS[index % OWNERS.length],
    }));
  }

  private saveRequests(requests: OrderedRequest[]): void {
    const snapshot = this.loadOrderSnapshot();
    this.writeSnapshot({ revision: snapshot.revision + 1, requests });
  }

  private writeSnapshot(snapshot: OrderedRequestSnapshot): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }

  private isOrderedRequests(value: unknown): value is OrderedRequest[] {
    return (
      Array.isArray(value) &&
      value.length === REQUEST_NAMES.length &&
      value.every(
        (request) =>
          typeof request === 'object' &&
          request !== null &&
          'id' in request &&
          typeof request.id === 'string' &&
          'name' in request &&
          typeof request.name === 'string' &&
          'owner' in request &&
          typeof request.owner === 'string',
      )
    );
  }
}
