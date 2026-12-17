/**
 * ============================================================================
 * FILE: src/types/tracker.ts
 * ============================================================================
 * WHAT: Shared TypeScript data models for tasks, bugs, causal clocks,
 *       versioned localStorage envelopes, benchmarks, and stress tests.
 * WHERE: Imported across src/engine/trackerEngine.ts and UI components.
 * WHY: Enforces compile-time safety on status transitions ('open' | 'done'),
 *      causal clock metadata, and benchmark metrics so invalid shapes are
 *      caught before runtime.
 * ============================================================================
 */

/** Selects between the intentionally flawed baseline and the fixed engine. */
export type EngineMode = 'starter' | 'verified';

/** Distinguishes normal engineering tasks from defect reports. */
export type ItemType = 'task' | 'bug';

/** Triage priority levels for filtering and sorting entries. */
export type ItemPriority = 'low' | 'medium' | 'high';

/** Explicit two-state workflow status to prevent typos in toggles. */
export type ItemStatus = 'open' | 'done';

/**
 * Hybrid Logical Clock (HLC) attached to each item mutation.
 * - ts: physical millisecond wall-clock timestamp (Date.now())
 * - c:  logical monotonic counter incremented when multiple writes happen
 *       inside the exact same millisecond
 * - tab: unique tab identifier used as a deterministic tie-breaker when two
 *        tabs generate updates at the same (ts, c) pair
 */
export interface HybridClock {
  ts: number;
  c: number;
  tab: string;
}

/**
 * Core task or bug record stored in memory and localStorage.
 * - deleted: soft-delete tombstone flag so concurrent tabs can reconcile
 *            deletions without resurrecting removed records
 * - _search: pre-lowercased concatenation of title + id for O(N) fast search
 */
export interface TrackerItem {
  id: string;
  title: string;
  type: ItemType;
  priority: ItemPriority;
  status: ItemStatus;
  deleted?: boolean;
  clock?: HybridClock;
  createdAt: string;
  _search?: string;
}

/**
 * Versioned storage wrapper persisted under the verified localStorage key.
 * Wrapping items in an envelope lets tabs detect schema versions and track
 * monotonic revisions instead of writing an unversioned flat array.
 */
export interface VersionedEnvelope {
  schemaVersion: number;
  revision: number;
  lastWriter: string;
  updatedAt: number;
  order: string[];
  items: Record<string, TrackerItem>;
}

/**
 * Measured timing output from comparing Candidate A vs Candidate B on 5,000 items.
 */
export interface BenchmarkResult {
  candidate: string;
  renderColdMs: number;
  filterAndRenderMs: number;
  toggleAndPersistMs: number;
  domNodeCount: number;
  passed50msBudget: boolean;
}

/**
 * Single assertion outcome produced by the automated edge-case stress suite.
 */
export interface StressTestResult {
  id: string;
  name: string;
  passed: boolean;
  durationMs: number;
  detail: string;
}
