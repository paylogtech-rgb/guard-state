export interface WalkthroughStep {
  stepNumber: number;
  appName: string;
  actionType: 'LOOKUP' | 'CREATE' | 'MODIFY';
  title: string;
  what: string;
  where: string;
  why: string;
  codeTitle: string;
  codeSnippet: string;
  lineByLineExplanation: string[];
  commandSnippet?: string;
}

export const WALKTHROUGH_INTRO = {
  startScript:
    'Today I am diagnosing and fixing a silent state-corruption bug in a browser-based task and bug tracker. Right now, rapid status toggles and concurrent multi-tab writes overwrite entries in localStorage without throwing any console error, and rendering 5,000 items blows past a 50ms UI latency budget. Starting from the single buggy HTML prototype, I will reproduce the failure in the browser, inspect the storage layer in Xcode, benchmark two rendering and persistence candidates at 5,000 items in Terminal, ship the verified versioned tracker, and record clean Git commits.',
  epilogue: {
    result:
      'We eliminated silent ID collisions and cross-tab localStorage overwrites, and brought 5,000-item filtering and status toggling down from ~90-180ms to under 5ms—well inside our 50ms budget.',
    choices:
      'We chose Hybrid Logical Clock causal ordering with an immediate Write-Ahead Log (WAL) over full snapshot rewrites, and chose windowed keyed DOM patching (Candidate B) over full innerHTML rebuilds (Candidate A) after measuring both at 5,000 items.',
    challenges:
      'Because silent data loss never triggers a red console error, standard debugging misses it—we had to construct deterministic burst and two-tab race reproductions to expose stale in-memory state clobbering newer writes.',
    improvements:
      'If this grew beyond local single-browser persistence, the same HLC envelope and WAL delta structure maps directly to IndexedDB or a WebSocket server sync protocol without changing the UI reconciliation layer.',
  },
};

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    stepNumber: 1,
    appName: 'Google Chrome',
    actionType: 'LOOKUP',
    title: 'Reproduce Silent ID Collision & Cross-Tab Overwrite',
    what: 'I am triggering Burst Create 10 and simulating concurrent status toggles across two tabs while watching the localStorage inspector.',
    where: 'In the Live Tracker Lab (or tracker-starter.html opened in two Chrome tabs) and DevTools Application > Local Storage.',
    why: 'To prove that the tracker silently drops updates and duplicates IDs without throwing a single error in the JavaScript console.',
    codeTitle: 'Buggy Starter: Date.now() ID + Blind Snapshot Save',
    codeSnippet: `// FLAW 1: Loaded once at startup, never reconciled on 'storage'
let items = JSON.parse(localStorage.getItem('tracker_items_v0') || '[]');

function createItem(title, type, priority) {
  return {
    id: Date.now(), // FLAW 2: Collides inside the same millisecond!
    title: title.trim(),
    type,
    priority,
    status: 'open'
  };
}

function saveItems() {
  // FLAW 3: Blind overwrite clobbers any concurrent tab's edits
  localStorage.setItem('tracker_items_v0', JSON.stringify(items));
}`,
    lineByLineExplanation: [
      'Line 2: The script reads localStorage only once when the tab boots. Any write made by Tab B later never enters Tab A’s memory.',
      'Line 6: Date.now() returns millisecond precision. Inside a synchronous loop or fast double-click, multiple items receive the exact same numeric ID.',
      'Line 16: saveItems() serializes the entire stale items array and overwrites the key blindly. Tab B’s write erases Tab A’s toggle with zero runtime errors.',
    ],
  },
  {
    stepNumber: 2,
    appName: 'Xcode',
    actionType: 'LOOKUP',
    title: 'Locate State & Render Bottlenecks in Source Code',
    what: 'I am inspecting toggleStatus(), deleteEntry(), and render() inside the starter HTML file.',
    where: 'In Xcode, scrolling to the script block of tracker-starter.html.',
    why: 'To trace why duplicate IDs corrupt toggles/deletes and why full innerHTML rebuilds stall the main thread at 5,000 rows.',
    codeTitle: 'Buggy Starter: Ambiguous ID Lookup & Full innerHTML Rebuild',
    codeSnippet: `function toggleStatus(id) {
  // Hits only the FIRST item sharing a collided Date.now() ID
  const target = items.find((item) => item.id === id);
  if (!target) return;
  target.status = target.status === 'open' ? 'done' : 'open';
  saveItems();
  render();
}

function render() {
  let html = '';
  for (let i = 0; i < filtered.length; i++) {
    html += \`<tr><td>\${filtered[i].id}</td>...</tr>\`;
  }
  tbody.innerHTML = html; // Destroys & recreates 5,000 DOM nodes on 1 toggle
}`,
    lineByLineExplanation: [
      'Line 3: items.find() stops at the first matching ID. If three items share the same Date.now() timestamp, clicking Toggle on row 3 toggles row 1 instead.',
      'Line 10–15: Every keystroke or single toggle rebuilds a massive HTML string and forces the browser to parse, layout, and paint up to 5,000 <tr> elements.',
    ],
  },
  {
    stepNumber: 3,
    appName: 'Terminal',
    actionType: 'CREATE',
    title: 'Benchmark Candidate A vs Candidate B at 5,000 Items',
    what: 'I am running the automated 5,000-item benchmark script to time Candidate A against Candidate B against the 50ms limit.',
    where: 'In Terminal at the project root, executing scripts/stress-test.mjs (and verifying live in the 5k Benchmark tab).',
    why: 'Instead of guessing which architecture is fast enough, we measure exact cold render, filter, and toggle latencies at 5,000 records.',
    codeTitle: 'Benchmark Comparison: Candidate A vs Candidate B',
    codeSnippet: `// Candidate A: Full innerHTML rebuild + full 5,000-item JSON.stringify
const filteredA = items.filter((it) => it.type === 'bug' && it.title.includes(q));
tbody.innerHTML = buildHtml(filteredA);
localStorage.setItem('state', JSON.stringify(items)); // Serializes all 5k rows

// Candidate B: Indexed _search + keyed 28-row window + tiny WAL delta
const filteredB = [];
for (let i = 0; i < orderedIds.length; i++) {
  const it = itemMap.get(orderedIds[i]);
  if (it && !it.deleted && it._search.includes(q)) filteredB.push(it.id);
}
patchVisibleWindow(filteredB); // Only touches ~28 DOM rows
localStorage.setItem('tracker_wal_v1', JSON.stringify([deltaRecord]));`,
    lineByLineExplanation: [
      'Candidate A pays O(N) DOM creation + O(N) layout + O(N) JSON serialization on every single click, exceeding 50ms in browser DOM rendering.',
      'Candidate B pre-lowercases _search once per item, filters via an O(1) Map lookup, updates only the ~28 visible rows by key, and appends a ~180-byte delta to the Write-Ahead Log.',
    ],
    commandSnippet: 'node scripts/stress-test.mjs',
  },
  {
    stepNumber: 4,
    appName: 'Xcode',
    actionType: 'MODIFY',
    title: 'Implement Collision-Free IDs, HLC WAL Sync & Keyed DOM',
    what: 'I am replacing Date.now() with monotonic + crypto entropy IDs, adding Hybrid Logical Clock WAL reconciliation, and wiring keyed DOM patching.',
    where: 'In Xcode inside tracker-verified.html.',
    why: 'To guarantee zero silent data loss across concurrent tabs while keeping every filter and toggle well under 50ms.',
    codeTitle: 'Verified Fix: Monotonic ID + Causal HLC Clock + Pre-Write Reconcile',
    codeSnippet: `function generateUniqueId() {
  idSeq += 1;
  const rand = crypto.randomUUID().slice(0, 8);
  return Date.now().toString(36) + '-' + idSeq.toString(36) + '-' + rand;
}

function compareClock(a, b) {
  if (a.ts !== b.ts) return a.ts - b.ts;
  if (a.c !== b.c) return a.c - b.c;
  return String(a.tab).localeCompare(String(b.tab));
}

function commitMutation(record) {
  reconcileFromStorage(); // Pull remote tab writes BEFORE committing
  mergeItemRecord(record);
  const wal = safeParse(localStorage.getItem(WAL_KEY), []);
  wal.push(record);
  localStorage.setItem(WAL_KEY, JSON.stringify(wal));
}`,
    lineByLineExplanation: [
      'Line 1–5: idSeq increments monotonically even when Date.now() stays identical within the same millisecond, and randomUUID() prevents cross-tab ID collisions.',
      'Line 7–11: compareClock establishes a deterministic total order across tabs using physical timestamp (ts), logical counter (c), and tab ID tie-breaker.',
      'Line 14–19: commitMutation always reconciles existing storage + WAL entries first, merges by causal clock, and appends only the small delta record.',
    ],
  },
  {
    stepNumber: 5,
    appName: 'Google Chrome',
    actionType: 'LOOKUP',
    title: 'Verify Multi-Tab Sync & Sub-50ms Responsiveness',
    what: 'I am testing the verified tracker across two browser tabs and seeding 5,000 items to confirm zero overwrites and sub-50ms interactions.',
    where: 'In Google Chrome with tracker-verified.html open in two tabs (or via the Dual-Tab Race Simulator).',
    why: 'To visually confirm that concurrent toggles merge into both tabs immediately via the storage event listener without dropping edits.',
    codeTitle: 'Cross-Tab Real-Time Storage Listener & O(1) Row Patch',
    codeSnippet: `window.addEventListener('storage', (event) => {
  if (event.key === STATE_KEY || event.key === WAL_KEY) {
    if (reconcileFromStorage()) {
      applyFilterAndRender();
    }
  }
});

function toggleStatus(id) {
  const existing = itemMap.get(id);
  const updated = { ...existing, status: existing.status === 'open' ? 'done' : 'open', clock: nextClock() };
  commitMutation(updated, false);
  const row = rowPool.get(id);
  if (row) patchRowElement(row, updated); // O(1) patch on single DOM node
}`,
    lineByLineExplanation: [
      'Line 1–6: Whenever another tab updates either the checkpoint snapshot or the WAL key, the storage event fires and reconciles only newer causal records.',
      'Line 13–14: Instead of rebuilding 5,000 rows, rowPool.get(id) locates the exact DOM element in O(1) and updates only its status text and class.',
    ],
  },
  {
    stepNumber: 6,
    appName: 'Terminal',
    actionType: 'CREATE',
    title: 'Execute Automated Edge-Case Stress Tests',
    what: 'I am executing the automated stress-test script to verify all 5 edge cases and the 50ms budget assertion.',
    where: 'In Terminal running node scripts/stress-test.mjs.',
    why: 'Automated assertions prove deterministic convergence across 1,000 tight-loop creates, 51 same-ms toggles, corrupted JSON, and two-tab races.',
    codeTitle: 'Stress Test Assertions Verified in Terminal',
    codeSnippet: `// 1. Reproduce starter Date.now() collision + blind multi-tab overwrite
// 2. Assert 1,000 synchronous creates yield 1,000 unique IDs
// 3. Assert concurrent Tab A + Tab B toggles merge with zero lost updates
// 4. Assert 51 rapid toggles in 1ms converge to 'done'
// 5. Assert corrupted JSON recovers cleanly without throwing
// 6. Assert Candidate B 5,000-item filter+patch < 50.00 ms`,
    lineByLineExplanation: [
      'Each test runs deterministically with Node strict assertions and exits 0 only if every invariant and timing threshold passes.',
    ],
    commandSnippet: 'node scripts/stress-test.mjs',
  },
  {
    stepNumber: 7,
    appName: 'Git',
    actionType: 'MODIFY',
    title: 'Commit Diagnosis, Benchmark Results & Final Fix',
    what: 'I am staging and committing the baseline reproduction, benchmark comparison, and final verified tracker in clean, atomic Git commits.',
    where: 'In Terminal inside the repository root.',
    why: 'Clean commit history documents the root-cause diagnosis, empirical 50ms benchmark evidence, and isolated fix for future reviewers.',
    codeTitle: 'Clean 3-Commit Git History Sequence',
    codeSnippet: `git add public/tracker-starter.html
git commit -m "diag: add starter tracker reproducing Date.now() ID collision and localStorage race"

git add scripts/stress-test.mjs
git commit -m "perf: add 5,000-item Candidate A vs B benchmark and edge-case stress suite"

git add public/tracker-verified.html
git commit -m "fix: implement HLC versioned WAL sync, collision-free IDs, and keyed DOM pool (<50ms)"`,
    lineByLineExplanation: [
      'Commit 1 isolates the reproducible failing baseline so reviewers can verify the bug.',
      'Commit 2 adds the empirical benchmark and automated stress suite proving the 50ms threshold.',
      'Commit 3 ships the verified fix with clean separation from temporary test scaffolding.',
    ],
    commandSnippet:
      'git status && git log --oneline -n 3',
  },
];
