// Runde 54: Handgriffe werden mit den Kernbrüchen stärker, damit sich eigenes Spielen auch spät lohnt.
// Vor dem HAND_LATE_AB-ten Kernbruch ist alles wie vorher (der erste Lauf bleibt gleich lang).

export const HAND_LATE_AB = 4;
export const HAND_LATE = 1.6;
/** Faktor obendrauf für alles, was man selbst auslöst: Markieren, Powerups, Grabwurm, Klangsteine, Weltenkraft. */
export const handLate = (kern: number) => (kern >= HAND_LATE_AB ? HAND_LATE : 1);
