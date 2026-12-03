/**
 * Streaks, as the prototype knows them.
 *
 * **This file is the seam.** Nothing in the UI counts days, reads a clock or
 * remembers anything between launches: a streak is a number handed to it from
 * here, and the celebration fires on that number reaching the mark. When there
 * is a backend, `streakOf` is the one function that changes — it starts
 * returning what the server says instead of what this table says, and no
 * screen, component or animation has to be touched.
 *
 * There is deliberately no date arithmetic anywhere in the app. A prototype
 * that made you wait three days to see the feature could not be demonstrated.
 */

/** How many days of back-and-forth earn the celebration. */
export const STREAK_MILESTONE = 3;

/**
 * Mock: where each conversation's streak stands today, by chat id.
 *
 * `munnaa` is set to the milestone on purpose — it is the conversation the
 * design draws the celebration for, so opening it reproduces that screen
 * exactly. `theelenaa` is there as a second case, and the rest sit either side
 * of the mark so the inbox shows a spread rather than every chat celebrating.
 */
export const MOCK_STREAKS: Record<string, number> = {
  munnaa: STREAK_MILESTONE,
  theelenaa: STREAK_MILESTONE,
  noah: 2,
  quietstorm: 1,
  sundayclub: 6,
};

/** A conversation's streak in days. Nought means it has none to show. */
export function streakOf(chatId: string): number {
  return MOCK_STREAKS[chatId] ?? 0;
}

/**
 * Whether this streak is the one worth stopping the reader for.
 *
 * Equality rather than `>=`: the celebration marks *arriving* at the milestone,
 * and a chat sitting at six days should not throw confetti every time it is
 * opened. With a backend this is where "and we have not congratulated them for
 * it yet" would go.
 */
export function isMilestone(streak: number): boolean {
  return streak === STREAK_MILESTONE;
}
