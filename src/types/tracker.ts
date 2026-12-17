export type EngineMode = 'starter' | 'verified';

export type ItemType = 'task' | 'bug';
export type ItemPriority = 'low' | 'medium' | 'high';
export type ItemStatus = 'open' | 'done';

export interface HybridClock {
  ts: number;
  c: number;
  tab: string;
}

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

export interface VersionedEnvelope {
  schemaVersion: number;
  revision: number;
  lastWriter: string;
  updatedAt: number;
  order: string[];
  items: Record<string, TrackerItem>;
}

export interface BenchmarkResult {
  candidate: string;
  renderColdMs: number;
  filterAndRenderMs: number;
  toggleAndPersistMs: number;
  domNodeCount: number;
  passed50msBudget: boolean;
}

export interface StressTestResult {
  id: string;
  name: string;
  passed: boolean;
  durationMs: number;
  detail: string;
}
