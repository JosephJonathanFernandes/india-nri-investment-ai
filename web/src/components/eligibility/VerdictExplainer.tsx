import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GitBranch,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { EligibilityOutcome } from '@/types';
import { OUTCOME_LABEL, OUTCOME_VARIANT, MISSING_INPUT_INFO } from '@/lib/eligibility';

interface VerdictExplainerProps {
  /** Eligibility check response (results, conflicts, missingInputs, rulesConsidered). */
  result: any;
}

/**
 * "Why this verdict?" panel.
 *
 * Shows the rule chain behind a deterministic verdict, any conflicting rules,
 * and which inputs would let more rules be evaluated. Transparency is the
 * product: nothing here is AI-generated.
 */
export function VerdictExplainer({ result }: VerdictExplainerProps) {
  const [open, setOpen] = useState(false);
  if (!result) return null;

  const matched: any[] = result.results ?? [];
  const conflicts: any[] = result.conflicts ?? [];
  const missingInputs: string[] = result.missingInputs ?? [];
  const rulesConsidered: number | undefined = result.rulesConsidered;

  return (
    <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-navy-800 mb-4 overflow-hidden no-print">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-navy-900 dark:text-white">
          <GitBranch className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          Why this verdict?
        </span>
        <span className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
          {typeof rulesConsidered === 'number' && <span>{rulesConsidered} rules considered</span>}
          <span>·</span>
          <span>{matched.length} matched</span>
          {conflicts.length > 0 && (
            <>
              <span>·</span>
              <span className="text-amber-600 dark:text-amber-400">{conflicts.length} conflicting</span>
            </>
          )}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-gray-100 dark:border-white/10 pt-4">
          {/* Rule chain */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Rule chain
            </h4>
            {matched.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                No rules matched this profile and category, so the verdict is insufficient
                information rather than a restriction.
              </p>
            ) : (
              <ol className="space-y-2">
                {matched.map((r, i) => (
                  <li
                    key={`${r.ruleId}-${i}`}
                    className="rounded-lg border border-gray-100 dark:border-white/10 bg-gray-50 dark:bg-white/5 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold text-gray-400">#{i + 1}</span>
                      <span className="text-xs font-semibold text-navy-900 dark:text-white">
                        {r.ruleId || 'unnamed rule'}
                      </span>
                      <Badge
                        variant={OUTCOME_VARIANT[r.outcome as EligibilityOutcome] ?? 'insufficient'}
                        className="text-[10px]"
                      >
                        {OUTCOME_LABEL[r.outcome] ?? r.outcome}
                      </Badge>
                      <span className="text-[10px] text-gray-400">
                        v{r.version}
                        {r.isIllustrative ? ' · illustrative' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300 mt-1.5">{r.explanation}</p>
                    {Array.isArray(r.matchReasons) && r.matchReasons.length > 0 && (
                      <ul className="mt-2 space-y-0.5">
                        {r.matchReasons.slice(0, 4).map((reason: string, j: number) => (
                          <li
                            key={j}
                            className={`text-[10px] font-mono ${
                              reason.startsWith('MATCH')
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }`}
                          >
                            {reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Conflicts */}
          {conflicts.length > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/30 bg-amber-50 dark:bg-amber-900/10 p-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Conflicting rules
              </h4>
              <p className="text-xs text-amber-800 dark:text-amber-200 mb-2">
                These rules disagree for your inputs, so the verdict is flagged for manual review
                instead of silently picking one.
              </p>
              <ul className="space-y-1">
                {conflicts.map((c) => (
                  <li key={c.outcome} className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge
                      variant={OUTCOME_VARIANT[c.outcome as EligibilityOutcome] ?? 'insufficient'}
                      className="text-[10px]"
                    >
                      {OUTCOME_LABEL[c.outcome] ?? c.outcome}
                    </Badge>
                    <span className="text-amber-800 dark:text-amber-200">
                      {c.ruleIds.join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Missing inputs */}
          {missingInputs.length > 0 && (
            <div className="rounded-lg border border-blue-200 dark:border-blue-900/30 bg-blue-50 dark:bg-blue-900/10 p-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400 mb-2 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" /> Add these details for a sharper verdict
              </h4>
              <ul className="space-y-1.5">
                {missingInputs.map((m) => {
                  const info = MISSING_INPUT_INFO[m] ?? { label: m, hint: '' };
                  return (
                    <li key={m} className="text-xs">
                      <span className="font-medium text-blue-800 dark:text-blue-300">
                        {info.label}
                      </span>
                      {info.hint && (
                        <span className="text-blue-700/70 dark:text-blue-300/70"> — {info.hint}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-relaxed">
            This verdict comes from a deterministic, versioned rules engine (no AI guesswork).
            Rules marked illustrative are demonstration data, not current law. Not professional
            advice.
          </p>
        </div>
      )}
    </div>
  );
}
