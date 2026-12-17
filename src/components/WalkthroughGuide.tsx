import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { WALKTHROUGH_INTRO, WALKTHROUGH_STEPS } from '../data/walkthroughData';

export const WalkthroughGuide: React.FC = () => {
  const [activeStep, setActiveStep] = useState<number>(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const current =
    WALKTHROUGH_STEPS.find((s) => s.stepNumber === activeStep) || WALKTHROUGH_STEPS[0];

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Phase 1 START Script + Deliverable Downloads */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              1. Start Script (Under 2 Minutes)
            </h2>
            <button
              type="button"
              onClick={() => handleCopy(WALKTHROUGH_INTRO.startScript, 'start')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50"
            >
              {copiedId === 'start' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'start' ? 'Copied' : 'Copy Cue'}
            </button>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{WALKTHROUGH_INTRO.startScript}</p>
        </section>

        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Input &amp; Output Files</h2>
          <p className="text-xs text-slate-500">
            Standalone zero-dependency files ready for Xcode, Chrome, Safari Web Inspector, and Terminal.
          </p>
          <div className="space-y-2 pt-1">
            <a
              href="/tracker-starter.html"
              download="tracker-starter.html"
              className="w-full inline-flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100"
            >
              <span>Input 1 · tracker-starter.html (Buggy)</span>
              <Download className="w-3.5 h-3.5" />
            </a>
            <a
              href="/tracker-verified.html"
              download="tracker-verified.html"
              className="w-full inline-flex items-center justify-between px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
            >
              <span>Output 1 · tracker-verified.html (Fixed)</span>
              <Download className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>
      </div>

      {/* Phase 2 DURING: Interactive 7-Step Plan */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center gap-2">
          {WALKTHROUGH_STEPS.map((step) => (
            <button
              key={step.stepNumber}
              type="button"
              onClick={() => setActiveStep(step.stepNumber)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeStep === step.stepNumber
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Step {step.stepNumber} · {step.appName}
            </button>
          ))}
        </div>

        <div className="p-6 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold text-slate-900">
              Step {current.stepNumber}: {current.title}
            </h3>
            <span className="text-xs font-mono text-slate-500">
              {current.appName} · {current.actionType}
            </span>
          </div>

          {/* WHAT / WHERE / WHY Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-slate-200 rounded-md p-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 tracking-wide">WHAT</div>
              <p className="text-sm text-slate-700 leading-relaxed">{current.what}</p>
            </div>
            <div className="border border-slate-200 rounded-md p-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 tracking-wide">WHERE</div>
              <p className="text-sm text-slate-700 leading-relaxed">{current.where}</p>
            </div>
            <div className="border border-slate-200 rounded-md p-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 tracking-wide">WHY</div>
              <p className="text-sm text-slate-700 leading-relaxed">{current.why}</p>
            </div>
          </div>

          {/* Annotated Code Snippet + Line-by-Line Teaching Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">{current.codeTitle}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(current.codeSnippet, `code-${current.stepNumber}`)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-600 border border-slate-200 rounded hover:bg-slate-50"
                >
                  {copiedId === `code-${current.stepNumber}` ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  Copy Snippet
                </button>
              </div>
              <pre className="p-4 rounded-md bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                {current.codeSnippet}
              </pre>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                Line-by-Line On-Camera Explanation
              </div>
              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5 leading-relaxed">
                {current.lineByLineExplanation.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>

              {current.commandSnippet && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">Terminal Command</div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-100 border border-slate-200 rounded-md font-mono text-xs text-slate-900">
                    <span className="truncate">{current.commandSnippet}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(current.commandSnippet!, `cmd-${current.stepNumber}`)
                      }
                      className="text-slate-600 hover:text-slate-900 shrink-0"
                    >
                      {copiedId === `cmd-${current.stepNumber}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Phase 3 FINISH Epilogue */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          3. Finish Epilogue (Result · Choices · Challenges · Improvements)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="border border-slate-200 rounded-md p-4 space-y-1">
            <div className="text-xs font-semibold text-slate-900">Result</div>
            <p className="text-slate-600 leading-relaxed">{WALKTHROUGH_INTRO.epilogue.result}</p>
          </div>
          <div className="border border-slate-200 rounded-md p-4 space-y-1">
            <div className="text-xs font-semibold text-slate-900">Architectural Choices</div>
            <p className="text-slate-600 leading-relaxed">{WALKTHROUGH_INTRO.epilogue.choices}</p>
          </div>
          <div className="border border-slate-200 rounded-md p-4 space-y-1">
            <div className="text-xs font-semibold text-slate-900">Challenges</div>
            <p className="text-slate-600 leading-relaxed">{WALKTHROUGH_INTRO.epilogue.challenges}</p>
          </div>
          <div className="border border-slate-200 rounded-md p-4 space-y-1">
            <div className="text-xs font-semibold text-slate-900">Next Improvements</div>
            <p className="text-slate-600 leading-relaxed">{WALKTHROUGH_INTRO.epilogue.improvements}</p>
          </div>
        </div>
      </section>
    </div>
  );
};
