export interface Plan {
  /** The current year. */
  now: number
  /** The visitor's assumption, not a prediction. */
  qDay: number
  /** Years the data must stay secret after it is sent. */
  secrecy: number
  /** Years until everything has moved to post-quantum protection. */
  migration: number
}

export interface Exposure {
  exposed: boolean
  /** x + y - z. Positive means exposed. */
  gap: number
  yearsToQDay: number
  /** Data sent from this year on, without new protection, is still sensitive at Q-Day. */
  firstRiskyYear: number
  migrated: number
  /** Even data sent today outlives the assumption. */
  alreadyRisky: boolean
  /** The last start year that still finishes in time: q-day - secrecy - migration. */
  latestStart: number
}

/** Mosca's inequality: if secrecy + migration > time to Q-Day, some data is exposed. */
export function exposure({ now, qDay, secrecy, migration }: Plan): Exposure {
  const yearsToQDay = qDay - now
  const gap = secrecy + migration - yearsToQDay
  return {
    exposed: gap > 0,
    gap,
    yearsToQDay,
    firstRiskyYear: qDay - secrecy,
    migrated: now + migration,
    alreadyRisky: secrecy > yearsToQDay,
    latestStart: qDay - secrecy - migration,
  }
}
