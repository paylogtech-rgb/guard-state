import { useState } from 'react';
import { Download } from 'lucide-react';
import { BenchmarkLab } from './components/BenchmarkLab';
import { TrackerLab } from './components/TrackerLab';
import { WalkthroughGuide } from './components/WalkthroughGuide';

type ActiveView = 'tracker' | 'benchmark' | 'guide';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('tracker');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: strict 3-zone contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('tracker');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            StateGuard Lab
          </a>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveView('tracker')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'tracker'
                  ? 'text-slate-900 border-slate-900'
                  : 'text-slate-500 border-transparent hover:text-slate-900'
              }`}
            >
              Tracker &amp; Race Lab
            </button>
            <button
              type="button"
              onClick={() => setActiveView('benchmark')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'benchmark'
                  ? 'text-slate-900 border-slate-900'
                  : 'text-slate-500 border-transparent hover:text-slate-900'
              }`}
            >
              5k Benchmark &amp; Tests
            </button>
            <button
              type="button"
              onClick={() => setActiveView('guide')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'guide'
                  ? 'text-slate-900 border-slate-900'
                  : 'text-slate-500 border-transparent hover:text-slate-900'
              }`}
            >
              Teaching Walkthrough
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <a
              href="/tracker-verified.html"
              download="tracker-verified.html"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Verified HTML
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
              Silent localStorage Race Diagnosis &amp; 5,000-Item Render Benchmark
            </h1>
            <p className="text-sm text-slate-600">
              Reproduce Date.now() ID collisions and unversioned cross-tab overwrites, benchmark Candidate A vs Candidate B under a 50ms budget, and export the verified standalone tracker.
            </p>
          </div>
        </div>

        {activeView === 'tracker' && <TrackerLab />}
        {activeView === 'benchmark' && <BenchmarkLab />}
        {activeView === 'guide' && <WalkthroughGuide />}
      </main>
    </div>
  );
}
