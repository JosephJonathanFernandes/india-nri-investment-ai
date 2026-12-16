/**
 * Goal planner math.
 *
 * Projects a lump sum plus a monthly contribution at an assumed annual
 * return, and solves for the monthly contribution needed to reach a target.
 * Assumptions are explicit inputs: returns are illustrative, not forecasts.
 */

export interface GoalLike {
  targetAmount: number;
  currentAmount: number;
  monthlyContribution: number;
  expectedReturnPct: number;
  targetDate: Date | string;
}

export interface GoalProjection {
  monthsRemaining: number;
  yearsRemaining: number;
  monthlyRate: number;
  requiredMonthlyContribution: number;
  projectedCorpus: number;
  projectedFromCurrent: number;
  projectedFromContributions: number;
  shortfall: number;
  onTrack: boolean;
  progressPercent: number;
  horizonLabel: 'SHORT' | 'MEDIUM' | 'LONG';
  suggestion: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Compound a present value over n months at a monthly rate. */
function fv(pv: number, monthlyRate: number, months: number): number {
  return pv * Math.pow(1 + monthlyRate, months);
}

/** Future value of a series of end-of-month contributions. */
function fvSeries(pmt: number, monthlyRate: number, months: number): number {
  if (months <= 0) return 0;
  if (monthlyRate === 0) return pmt * months;
  return (pmt * (Math.pow(1 + monthlyRate, months) - 1)) / monthlyRate;
}

export function projectGoal(goal: GoalLike, now: Date = new Date()): GoalProjection {
  const targetDate = goal.targetDate instanceof Date ? goal.targetDate : new Date(goal.targetDate);
  const diffMs = targetDate.getTime() - now.getTime();
  const monthsRemaining = Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24 * 30.4375)));
  const yearsRemaining = round2(monthsRemaining / 12);

  // Effective monthly rate from the assumed annual return.
  const annualRate = Math.max(0, goal.expectedReturnPct) / 100;
  const monthlyRate = annualRate === 0 ? 0 : Math.pow(1 + annualRate, 1 / 12) - 1;

  const projectedFromCurrent = fv(goal.currentAmount, monthlyRate, monthsRemaining);
  const projectedFromContributions = fvSeries(
    goal.monthlyContribution,
    monthlyRate,
    monthsRemaining
  );
  const projectedCorpus = projectedFromCurrent + projectedFromContributions;

  // Solve for the monthly contribution that closes the gap.
  const gap = goal.targetAmount - projectedFromCurrent;
  let requiredMonthly = 0;
  if (gap > 0) {
    if (monthsRemaining === 0) {
      requiredMonthly = gap;
    } else if (monthlyRate === 0) {
      requiredMonthly = gap / monthsRemaining;
    } else {
      requiredMonthly = (gap * monthlyRate) / (Math.pow(1 + monthlyRate, monthsRemaining) - 1);
    }
  }

  const horizonLabel: GoalProjection['horizonLabel'] =
    yearsRemaining < 3 ? 'SHORT' : yearsRemaining <= 7 ? 'MEDIUM' : 'LONG';

  const suggestion =
    horizonLabel === 'SHORT'
      ? 'Short horizon: favor capital preservation (deposits, liquid/short-duration debt). Market-linked options carry sequencing risk you cannot wait out.'
      : horizonLabel === 'MEDIUM'
        ? 'Medium horizon: a balanced mix (hybrid funds, debt laddering) is typically considered; check eligibility and tax treatment per category.'
        : 'Long horizon: equity exposure has time to compound. Review the category-level eligibility for your country and residency before investing.';

  return {
    monthsRemaining,
    yearsRemaining,
    monthlyRate: round2(monthlyRate * 100) / 100,
    requiredMonthlyContribution: round2(requiredMonthly),
    projectedCorpus: round2(projectedCorpus),
    projectedFromCurrent: round2(projectedFromCurrent),
    projectedFromContributions: round2(projectedFromContributions),
    shortfall: round2(Math.max(0, goal.targetAmount - projectedCorpus)),
    onTrack: projectedCorpus >= goal.targetAmount,
    progressPercent:
      goal.targetAmount > 0
        ? round2(Math.min(100, (goal.currentAmount / goal.targetAmount) * 100))
        : 0,
    horizonLabel,
    suggestion,
  };
}
