/**
 * ============================================================================
 * FILE: src/components/BenchmarkLab.tsx
 * ============================================================================
 * WHAT: Interactive UI for timing Candidate A vs Candidate B on 5,000 real DOM
 *       rows against the 50.00ms budget and running the 5 automated stress tests.
 * WHERE: Rendered when the user selects "5k Benchmark & Tests" in src/App.tsx.
 * WHY: Instead of guessing performance or claiming correctness, this panel
 *      mounts real DOM elements in an off-screen host container, measures actual
 *      browser parse + layout + localStorage latency, and verifies state
 *      invariants with deterministic assertions.
 * ============================================================================
 */

import React, { useRef, useState } from 'react';
import { CheckCircle2, Play, ShieldCheck, Timer, XCircle } from 'lucide-react';
import { runBrowserStressSuite, runRealDomBenchmark } from '../engine/trackerEngine';
import type { BenchmarkResult, StressTestResult } from '../types/tracker';

export const BenchmarkLab: React.FC = () => {
  const [benchmarks, setBenchmarks] = useState<BenchmarkResult[] | null>(null);
  const [stressResults, setStressResults] = useState<StressTestResult[] | null>(null);
  const [isRunningBench, setIsRunningBench] = useState(false);

  // Off-screen attached DOM element so innerHTML and layout costs are genuinely measured.
  const sandboxRef = useRef<HTMLDivElement | null>(null);

  /**
   * Schedules the benchmark inside requestAnimationFrame so the button
   * "Measuring..." state paints first before synchronous 5,000-row DOM work runs.
   */
  const handleRunBenchmark = () => {
    if (!sandboxRef.current) return;
    setIsRunningBench(true);
    requestAnimationFrame(() => {
      const res = runRealDomBenchmark(sandboxRef.current!);
      setBenchmarks(res);
      setIsRunningBench(false);
    });
  };

  /** Executes the 5 deterministic edge-case assertions and captures timings. */
  const handleRunStress = () => {
    const res = runBrowserStressSuite();
    setStressResults(res);
  };

  return (
    <div className="space-y-6">
      {/* Off-screen measurement host: attached to document so browser computes real layout */}
      <div
        ref={sandboxRef}
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 w-[960px] h-[440px] overflow-hidden pointer-events-none opacity-0"
      />

      {/* Section 1: 5,000-Item Render & Storage Benchmark */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              5,000-Item Candidate Benchmark (50.00 ms Budget)
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Measures real browser DOM parsing, layout reflow, filtering, and localStorage serialization on 5,000 seeded records.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunBenchmark}
            disabled={isRunningBench}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Timer className="w-4 h-4" />
            {isRunningBench ? 'Measuring 5,000 DOM rows...' : 'Run 5,000-Item Benchmark'}
          </button>
        </div>

        {!benchmarks ? (
          <div className="border border-dashed border-slate-200 rounded-md p-8 text-center text-sm text-slate-500">
            Click <span className="font-medium text-slate-900">Run 5,000-Item Benchmark</span> to execute live DOM timing for Candidate A (Full innerHTML + Full JSON) vs Candidate B (Keyed Windowed DOM + WAL Delta).
          </div>
        ) : (
          <div className="space-y-5">
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Architecture Candidate</th>
                    <th className="py-3 px-4 text-right">Cold 5k Render</th>
                    <th className="py-3 px-4 text-right">Filter + Render</th>
                    <th className="py-3 px-4 text-right">Toggle + Persist</th>
                    <th className="py-3 px-4 text-right">Live DOM Rows</th>
                    <th className="py-3 px-4">50ms Budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-xs">
                  {benchmarks.map((b) => (
                    <tr key={b.candidate} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-sans text-sm font-medium text-slate-900">
                        {b.candidate}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-800">
                        {b.renderColdMs.toFixed(2)} ms
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-semibold ${
                          b.filterAndRenderMs > 50 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {b.filterAndRenderMs.toFixed(2)} ms
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-semibold ${
                          b.toggleAndPersistMs > 50 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {b.toggleAndPersistMs.toFixed(2)} ms
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-600">
                        {b.domNodeCount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 font-sans">
                        {b.passed50msBudget ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            PASS (&le; 50ms)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
                            <XCircle className="w-4 h-4" />
                            FAIL (&gt; 50ms)
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Proportional horizontal bar comparison against 50ms budget */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {benchmarks.map((b) => {
                const maxRef = Math.max(
                  50,
                  ...benchmarks.map((x) => Math.max(x.filterAndRenderMs, x.toggleAndPersistMs))
                );
                const filterPct = Math.min(100, (b.filterAndRenderMs / maxRef) * 100);
                const togglePct = Math.min(100, (b.toggleAndPersistMs / maxRef) * 100);
                return (
                  <div key={b.candidate} className="border border-slate-200 rounded-md p-4 space-y-3">
                    <div className="text-sm font-medium text-slate-900">{b.candidate}</div>
                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="flex justify-between text-slate-600 mb-1 tabular-nums">
                          <span>Filter + Render</span>
                          <span className="font-mono">{b.filterAndRenderMs.toFixed(2)} ms</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              b.filterAndRenderMs > 50 ? 'bg-red-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${Math.max(2, filterPct)}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-600 mb-1 tabular-nums">
                          <span>Toggle + Persist</span>
                          <span className="font-mono">{b.toggleAndPersistMs.toFixed(2)} ms</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              b.toggleAndPersistMs > 50 ? 'bg-red-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${Math.max(2, togglePct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Automated Edge-Case Stress Suite */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Automated Edge-Case Stress Suite
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Validates tight-loop ID uniqueness, two-tab concurrent WAL merges, 51 rapid toggles, and corrupted JSON recovery.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunStress}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4" />
            Run Automated Stress Tests
          </button>
        </div>

        {!stressResults ? (
          <div className="border border-dashed border-slate-200 rounded-md p-8 text-center text-sm text-slate-500">
            Click <span className="font-medium text-slate-900">Run Automated Stress Tests</span> to execute all 5 deterministic assertions in the browser, or run{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              node scripts/stress-test.mjs
            </code>{' '}
            in Terminal.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
            {stressResults.map((res) => (
              <div key={res.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {res.passed ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                    )}
                    <span className="text-sm font-medium text-slate-900">{res.name}</span>
                  </div>
                  <p className="text-xs text-slate-600 pl-6">{res.detail}</p>
                </div>
                <div className="text-right shrink-0 font-mono text-xs tabular-nums">
                  <div className={res.passed ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                    {res.passed ? 'PASS' : 'FAIL'}
                  </div>
                  <div className="text-slate-400 mt-0.5">{res.durationMs.toFixed(2)} ms</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
