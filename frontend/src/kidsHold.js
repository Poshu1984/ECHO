// Kids mode · "hold to leave" button timing (pure, no DOM).
//
// A grown-up holds the button for HOLD_MS, then answers the parent question.
// A quick tap does nothing except tell them to hold longer, so a child
// tapping around can't leave kids mode, but a parent is never left guessing.
export const HOLD_MS = 1500;

export function holdOutcome(elapsedMs) {
  return Number.isFinite(elapsedMs) && elapsedMs >= HOLD_MS ? "done" : "tooShort";
}
