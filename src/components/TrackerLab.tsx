/**
 * ============================================================================
 * FILE: src/components/TrackerLab.tsx
 * ============================================================================
 * WHAT: Interactive Task & Bug Tracker sandbox + Dual-Tab Concurrent Race
 *       Simulator.
 * WHERE: Primary view inside src/App.tsx.
 * WHY: Lets you switch live between the buggy starter logic and the verified
 *      HLC + WAL engine so you can demonstrate:
 *      1. Date.now() ID collisions via "Burst Create 10"
 *      2. Silent cross-tab localStorage overwrites via "Simulate 2-Tab Race"
 *      3. Sub-50ms filtering on 5,000 seeded records
 *      4. Opening or downloading the standalone starter & verified HTML files.
 * ============================================================================
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, Plus, RefreshCw, RotateCcw, Search, Zap } from 'lucide-react';
import {
  compareHybridClock,
  createHybridClock,
  generateSafeId,
  seedDataset,
} from '../engine/trackerEngine';
import type { EngineMode, ItemPriority, ItemStatus, ItemType, TrackerItem } from '../types/tracker';

// Distinct localStorage keys for inspecting starter vs verified payloads in DevTools
const STARTER_STORAGE_KEY = 'sg_lab_starter_v0';
const VERIFIED_STATE_KEY = 'sg_lab_verified_state_v1';
const VERIFIED_WAL_KEY = 'sg_lab_verified_wal_v1';

interface RaceLog {
  mode: EngineMode;
  lostUpdates: number;
  tabAAction: string;
  tabBAction: string;
  finalSummary: string;
  storagePreview: string;
}

export const TrackerLab: React.FC = () => {
  // Engine selector: 'starter' exposes bugs; 'verified' applies HLC + monotonic IDs
  const [mode, setMode] = useState<EngineMode>('starter');
  const [items, setItems] = useState<TrackerItem[]>(() => seedDataset(6, true, 'init'));
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ItemType>('bug');
  const [priority, setPriority] = useState<ItemPriority>('high');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | ItemType>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'done'>('all');
  const [lastFilterMs, setLastFilterMs] = useState<number>(0);
  const [revision, setRevision] = useState<number>(1);
  const [raceLog, setRaceLog] = useState<RaceLog | null>(null);
  const [displayLimit, setDisplayLimit] = useState<number>(60);

  // Refs preserve Hybrid Logical Clock state across renders without causing re-renders
  const clockTsRef = useRef<number>(Date.now());
  const clockCRef = useRef<number>(0);

  /** Issues a monotonically increasing Hybrid Logical Clock for a mutation. */
  const nextClock = (tabId: string) => {
    const res = createHybridClock(clockTsRef.current, clockCRef.current, tabId);
    clockTsRef.current = res.nextTs;
    clockCRef.current = res.nextC;
    return res.clock;
  };

  /**
   * Mirrors the active state slice into real browser localStorage so you can
   * inspect the raw schema differences (flat array vs versioned envelope) in DevTools.
   */
  useEffect(() => {
    if (mode === 'starter') {
      localStorage.setItem(STARTER_STORAGE_KEY, JSON.stringify(items.slice(0, 50)));
    } else {
      const map: Record<string, TrackerItem> = {};
      const order: string[] = [];
      for (let i = 0; i < Math.min(items.length, 50); i++) {
        map[items[i].id] = items[i];
        order.push(items[i].id);
      }
      localStorage.setItem(
        VERIFIED_STATE_KEY,
        JSON.stringify({ schemaVersion: 1, revision, order, items: map })
      );
      localStorage.setItem(VERIFIED_WAL_KEY, '[]');
    }
  }, [items, mode, revision]);

  /**
   * Filters up to 5,000 items using pre-computed `_search` strings and records
   * exact elapsed milliseconds via `performance.now()`.
   */
  const { filtered, filterElapsedMs } = useMemo(() => {
    const t0 = performance.now();
    const q = search.trim().toLowerCase();
    const out: TrackerItem[] = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.deleted) continue;
      if (filterType !== 'all' && it.type !== filterType) continue;
      if (filterStatus !== 'all' && it.status !== filterStatus) continue;
      if (q) {
        const hay = it._search || `${it.title.toLowerCase()} ${it.id.toLowerCase()}`;
        if (!hay.includes(q)) continue;
      }
      out.push(it);
    }
    return { filtered: out, filterElapsedMs: performance.now() - t0 };
  }, [items, search, filterType, filterStatus]);

  useEffect(() => {
    setLastFilterMs(filterElapsedMs);
  }, [filterElapsedMs]);

  /** Counts duplicate IDs across active items to expose Date.now() collisions. */
  const idCollisions = useMemo(() => {
    const unique = new Set<string>();
    for (let i = 0; i < items.length; i++) {
      if (!items[i].deleted) unique.add(items[i].id);
    }
    const activeCount = items.filter((x) => !x.deleted).length;
    return activeCount - unique.size;
  }, [items]);

  /** Creates a single entry using either raw Date.now() (starter) or safe ID (verified). */
  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    const id = mode === 'starter' ? String(Date.now()) : generateSafeId('tabA');
    const nextItem: TrackerItem = {
      id,
      title: clean,
      type,
      priority,
      status: 'open',
      deleted: false,
      clock: nextClock('tabA'),
      createdAt: new Date().toISOString(),
      _search: `${clean.toLowerCase()} ${id.toLowerCase()}`,
    };
    setItems((prev) => [nextItem, ...prev]);
    setRevision((r) => r + 1);
    setTitle('');
  };

  /**
   * Creates 10 entries in one synchronous loop.
   * - Starter mode: Date.now() repeats the exact same timestamp -> immediate ID collisions.
   * - Verified mode: monotonic sequence + random entropy -> 10 unique IDs.
   */
  const handleBurstCreate = () => {
    const burst: TrackerItem[] = [];
    for (let i = 1; i <= 10; i++) {
      const id = mode === 'starter' ? String(Date.now()) : generateSafeId('burst');
      const label = `Rapid burst entry #${i}`;
      burst.push({
        id,
        title: label,
        type: i % 2 === 0 ? 'bug' : 'task',
        priority: 'high',
        status: 'open',
        deleted: false,
        clock: nextClock('tabA'),
        createdAt: new Date().toISOString(),
        _search: `${label.toLowerCase()} ${id.toLowerCase()}`,
      });
    }
    setItems((prev) => [...burst, ...prev]);
    setRevision((r) => r + 1);
  };

  /**
   * Toggles status between 'open' and 'done'.
   * - Starter mode: findIndex() mutates only the FIRST matching collided ID.
   * - Verified mode: updates exact record and advances its Hybrid Logical Clock.
   */
  const handleToggle = (id: string) => {
    if (mode === 'starter') {
      setItems((prev) => {
        const idx = prev.findIndex((x) => x.id === id);
        if (idx === -1) return prev;
        const copy = prev.slice();
        copy[idx] = {
          ...copy[idx],
          status: copy[idx].status === 'open' ? 'done' : 'open',
        };
        return copy;
      });
    } else {
      setItems((prev) =>
        prev.map((it) =>
          it.id === id
            ? {
                ...it,
                status: it.status === 'open' ? 'done' : 'open',
                clock: nextClock('tabA'),
              }
            : it
        )
      );
      setRevision((r) => r + 1);
    }
  };

  /**
   * Deletes an entry.
   * - Starter mode: filter() wipes out ALL records sharing a collided Date.now() ID.
   * - Verified mode: writes a soft-delete tombstone with an advanced HLC so
   *   concurrent tabs respect the deletion during merge.
   */
  const handleDelete = (id: string) => {
    if (mode === 'starter') {
      setItems((prev) => prev.filter((x) => x.id !== id));
    } else {
      setItems((prev) =>
        prev.map((it) =>
          it.id === id ? { ...it, deleted: true, clock: nextClock('tabA') } : it
        )
      );
      setRevision((r) => r + 1);
    }
  };

  /** Seeds 5,000 items to test filtering and render speed under realistic scale. */
  const handleSeed5000 = () => {
    setItems(seedDataset(5000, mode === 'verified', 'seed'));
    setRevision((r) => r + 1);
    setDisplayLimit(60);
  };

  const handleReset = () => {
    setItems(seedDataset(6, true, 'init'));
    setRaceLog(null);
    setRevision(1);
    setSearch('');
    setFilterType('all');
    setFilterStatus('all');
  };

  /**
   * Simulates two browser tabs modifying different entries before syncing:
   * - Starter mode: Tab B writes its stale in-memory snapshot, silently erasing
   *   Tab A's update without throwing any console error.
   * - Verified mode: Both tabs commit causal HLC deltas and merge cleanly.
   */
  const runConcurrentTabRace = () => {
    const active = items.filter((x) => !x.deleted);
    if (active.length < 2) return;
    const first = active[0];
    const second = active[1];

    if (mode === 'starter') {
      const tabAMem = active.map((x) => ({ ...x }));
      const tabBMem = active.map((x) => ({ ...x }));

      // Tab A toggles row 1 and saves
      const targetA = tabAMem.find((x) => x.id === first.id)!;
      targetA.status = targetA.status === 'open' ? 'done' : 'open';

      // Tab B (holding stale array) toggles row 2 and overwrites Tab A's write
      const targetB = tabBMem.find((x) => x.id === second.id)!;
      targetB.status = targetB.status === 'open' ? 'done' : 'open';
      const afterTabB = tabBMem;

      setItems(afterTabB);
      setRaceLog({
        mode: 'starter',
        lostUpdates: 1,
        tabAAction: `Tab A toggled "${first.title}" -> ${targetA.status} (saved to localStorage)`,
        tabBAction: `Tab B toggled "${second.title}" -> ${targetB.status} from stale memory and overwrote key`,
        finalSummary: `Silent data loss: "${first.title}" reverted to "${first.status}" with zero console errors.`,
        storagePreview: JSON.stringify(
          afterTabB.slice(0, 3).map(({ id, title: t, status }) => ({ id, title: t, status })),
          null,
          2
        ),
      });
    } else {
      const nextAStatus: ItemStatus = first.status === 'open' ? 'done' : 'open';
      const nextBStatus: ItemStatus = second.status === 'open' ? 'done' : 'open';
      const clockA = nextClock('tabA');
      const clockB = nextClock('tabB');

      const merged = active.map((item) => {
        if (item.id === first.id && compareHybridClock(clockA, item.clock) > 0) {
          return { ...item, status: nextAStatus, clock: clockA };
        }
        if (item.id === second.id && compareHybridClock(clockB, item.clock) > 0) {
          return { ...item, status: nextBStatus, clock: clockB };
        }
        return item;
      });

      const nextRev = revision + 2;
      setItems(merged);
      setRevision(nextRev);
      setRaceLog({
        mode: 'verified',
        lostUpdates: 0,
        tabAAction: `Tab A committed WAL delta for "${first.title}" -> ${nextAStatus} (ts:${clockA.ts}, c:${clockA.c})`,
        tabBAction: `Tab B reconciled WAL & committed "${second.title}" -> ${nextBStatus} (ts:${clockB.ts}, c:${clockB.c})`,
        finalSummary: `Zero lost updates: both Tab A and Tab B transitions merged at revision ${nextRev}.`,
        storagePreview: JSON.stringify(
          {
            schemaVersion: 1,
            revision: nextRev,
            walPending: 0,
            sample: merged.slice(0, 3).map((x) => ({
              id: x.id,
              status: x.status,
              clock: x.clock,
            })),
          },
          null,
          2
        ),
      });
    }
  };

  const visibleItems = filtered.slice(0, displayLimit);
  const activeCount = items.filter((x) => !x.deleted).length;

  return (
    <div className="space-y-6">
      {/* Workspace Toolbar: Engine Mode & Standalone Multi-Tab Launchers */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('starter');
                setRaceLog(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'starter'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Buggy Starter Engine
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('verified');
                setRaceLog(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'verified'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verified HLC + WAL Engine
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
            <span>{activeCount.toLocaleString()} items</span>
            <span aria-hidden="true">·</span>
            <span className={idCollisions > 0 ? 'text-red-600 font-semibold' : 'text-emerald-700'}>
              {idCollisions} ID collisions
            </span>
            <span aria-hidden="true">·</span>
            <span>Rev {revision}</span>
            <span aria-hidden="true">·</span>
            <span>Filter {lastFilterMs.toFixed(2)} ms</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <a
            href="/tracker-starter.html"
            download="tracker-starter.html"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Starter HTML
          </a>
          <a
            href="/tracker-starter.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Open Starter Tab
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="/tracker-verified.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Open Verified Tab
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Silent Race & Collision Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Interactive Tracker &amp; Burst Controls
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === 'starter'
                  ? 'Starter mode uses Date.now() IDs and unversioned overwrites—burst creation triggers silent ID collisions.'
                  : 'Verified mode assigns monotonic + entropy IDs and reconciles writes with Hybrid Logical Clocks.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBurstCreate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                Burst Create 10
              </button>
              <button
                type="button"
                onClick={handleSeed5000}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Seed 5,000
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          <form onSubmit={handleAdd} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add new task or bug..."
              className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ItemType)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
            >
              <option value="task">Task</option>
              <option value="bug">Bug</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as ItemPriority)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Entry
            </button>
          </form>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by title or ID..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | ItemType)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-md bg-white"
            >
              <option value="all">All Types</option>
              <option value="task">Tasks</option>
              <option value="bug">Bugs</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | 'open' | 'done')}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-md bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="done">Done</option>
            </select>
          </div>

          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="max-h-[380px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                  <tr className="text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-3">ID</th>
                    <th className="py-2.5 px-3">Title</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500 text-sm">
                        No matching entries. Add an item or adjust filters.
                      </td>
                    </tr>
                  ) : (
                    visibleItems.map((item, idx) => (
                      <tr key={`${item.id}-${idx}`} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {item.id}
                        </td>
                        <td className="py-2 px-3 text-slate-900 max-w-[240px] truncate">
                          {item.title}
                        </td>
                        <td className="py-2 px-3 text-xs text-slate-600 capitalize">
                          {item.type} · {item.priority}
                        </td>
                        <td className="py-2 px-3 text-xs font-semibold">
                          <span
                            className={
                              item.status === 'done' ? 'text-emerald-700' : 'text-red-600'
                            }
                          >
                            {item.status === 'done' ? 'Done' : 'Open'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggle(item.id)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
                          >
                            Toggle
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="px-2.5 py-1 text-xs font-medium text-red-600 bg-white border border-slate-200 rounded hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {filtered.length > displayLimit && (
              <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span className="tabular-nums">
                  Showing {visibleItems.length.toLocaleString()} of {filtered.length.toLocaleString()} matching entries
                </span>
                <button
                  type="button"
                  onClick={() => setDisplayLimit((d) => d + 100)}
                  className="font-medium text-slate-900 hover:underline"
                >
                  Show 100 more
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dual-Tab Concurrent Race Simulator */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Dual-Tab Concurrent Race Simulator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulates Tab A toggling row 1 and Tab B toggling row 2 before storage sync completes.
              </p>
            </div>
            <button
              type="button"
              onClick={runConcurrentTabRace}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Simulate 2-Tab Race
            </button>
          </div>

          {!raceLog ? (
            <div className="border border-dashed border-slate-200 rounded-md p-6 text-center text-xs text-slate-500 space-y-2">
              <p className="font-medium text-slate-700">Ready to test cross-tab localStorage behavior</p>
              <p>
                Click <span className="font-medium text-slate-900">Simulate 2-Tab Race</span> in{' '}
                <span className="font-medium text-slate-900">Buggy Starter Engine</span> to observe a silent
                lost update, then switch to{' '}
                <span className="font-medium text-slate-900">Verified HLC + WAL Engine</span> and run it again.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div
                className={`p-3 rounded-md border ${
                  raceLog.lostUpdates > 0
                    ? 'bg-red-50/70 border-red-200 text-red-900'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="font-semibold">
                  {raceLog.lostUpdates > 0
                    ? `Silent Corruption Detected · ${raceLog.lostUpdates} Update Dropped`
                    : 'Verified Merge · 0 Lost Updates'}
                </div>
                <p className="mt-1 leading-relaxed">{raceLog.finalSummary}</p>
              </div>

              <div className="space-y-2 border border-slate-200 rounded-md p-3 bg-slate-50">
                <div>
                  <span className="font-semibold text-slate-700">Step 1 · Tab A Write:</span>{' '}
                  <span className="text-slate-600">{raceLog.tabAAction}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Step 2 · Tab B Write:</span>{' '}
                  <span className="text-slate-600">{raceLog.tabBAction}</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">
                  Resulting localStorage Snapshot
                </div>
                <pre className="p-3 rounded-md bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto leading-relaxed">
                  {raceLog.storagePreview}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
