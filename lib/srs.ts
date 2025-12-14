export type SrsState = { due_at: string; interval_days: number; ease_factor: number; repetitions: number; };
export function updateSrs(state: SrsState, correct: boolean, confidence?: number | null): SrsState {
  const confAdj = confidence ? (confidence - 2.5) * 0.02 : 0;
  let ease = state.ease_factor, reps = state.repetitions, interval = state.interval_days;
  if (!correct) { reps = 0; interval = 0; ease = Math.max(1.3, ease - 0.2); }
  else {
    reps += 1; ease = Math.min(3.0, Math.max(1.3, ease + 0.1 + confAdj));
    if (reps === 1) interval = 1; else if (reps === 2) interval = 3; else interval = Math.round(interval * ease);
  }
  const due = new Date(); due.setDate(due.getDate() + interval);
  return { due_at: due.toISOString(), interval_days: interval, ease_factor: Number(ease.toFixed(2)), repetitions: reps };
}
