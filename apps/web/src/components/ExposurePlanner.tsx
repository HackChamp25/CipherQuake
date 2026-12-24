import { useState } from 'react'
import { report } from '../seismo/station.ts'
import { exposure } from '../simulator/mosca.ts'
import { Dial } from './Dial.tsx'

const years = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`

export function ExposurePlanner({ now, qDay }: { now: number; qDay: number }) {
  const [secrecy, setSecrecy] = useState(10)
  const [migration, setMigration] = useState(5)
  const plan = { now, qDay, secrecy, migration }
  const e = exposure(plan)

  /** Nudge the needle when a change tips the plan over the line, not on every slider step. */
  const change = (next: Partial<typeof plan>) => {
    const after = exposure({ ...plan, ...next })
    if (after.exposed !== e.exposed)
      report(after.exposed ? 'tremor' : 'calm', after.exposed ? 'Your plan leaves data exposed' : 'Your plan finishes in time')
    if (next.secrecy !== undefined) setSecrecy(next.secrecy)
    if (next.migration !== undefined) setMigration(next.migration)
  }

  const end = Math.max(e.migrated + secrecy, qDay) + 2
  const at = (year: number) => `${((year - now) / (end - now)) * 100}%`
  const width = (from: number, to: number) => `${((to - from) / (end - now)) * 100}%`
  const lastDay = e.migrated + secrecy
  const qDayLine = <span className="plan-qday" style={{ left: at(qDay) }} />

  return (
    <>
      <div className="dials">
        <Dial label="How long must your data stay secret?" value={secrecy} min={0} max={50} text={years(secrecy)} onChange={(v) => change({ secrecy: v })} />
        <Dial label="How long will your migration take?" value={migration} min={0} max={25} text={years(migration)} onChange={(v) => change({ migration: v })} />
      </div>

      <div className="printout">
        <p className="printout-title">
          {secrecy} + {migration} {e.exposed ? '>' : '≤'} {e.yearsToQDay}. Secrecy plus migration, against the years until your assumed Q-Day in {qDay}.
        </p>
        <div className="plan" aria-hidden="true">
          <div className="plan-row">
            <span className="plan-label">Migrating, {now} to {e.migrated}</span>
            <span className="plan-track"><span className="plan-bar" style={{ left: 0, width: width(now, e.migrated) }} />{qDayLine}</span>
          </div>
          <div className="plan-row">
            <span className="plan-label">Last unprotected data must stay secret, {e.migrated} to {lastDay}</span>
            <span className="plan-track">
              <span className="plan-bar plan-bar-secret" style={{ left: at(e.migrated), width: width(e.migrated, lastDay) }} />
              {e.exposed && (
                <span className="plan-bar plan-bar-exposed" style={{ left: at(Math.max(qDay, e.migrated)), width: width(Math.max(qDay, e.migrated), lastDay) }} />
              )}
              {qDayLine}
            </span>
          </div>
          <p className="plan-key">Red line: your Q-Day, {qDay}.{e.exposed && ' Striped: secrets Eve can read.'}</p>
        </div>
        <div className={e.exposed ? 'verdict verdict-quake' : 'verdict verdict-calm'} data-testid="exposure" aria-live="polite">
          <h3>{e.exposed ? `Exposed by ${years(e.gap)}` : e.gap === 0 ? 'Just in time, with nothing to spare' : `In time, with ${years(-e.gap)} to spare`}</h3>
          <p>
            {!e.exposed && `If you start now, the last data sent without protection expires in ${lastDay}, no later than your Q-Day.`}
            {e.exposed && e.alreadyRisky && `Anything sensitive sent today without protection is still secret in ${qDay}. Even an instant migration would leave recordings made since ${e.firstRiskyYear} readable.`}
            {e.exposed && !e.alreadyRisky && `Data sent between ${e.firstRiskyYear} and ${e.migrated} without protection is still secret in ${qDay}. ${
              migration > e.gap
                ? `To finish in time, you needed to start in ${e.latestStart}, or need to migrate in ${years(migration - e.gap)}.`
                : `To finish in time, you needed to start in ${e.latestStart}. Starting now, only an instant migration would do.`}`}
          </p>
        </div>
      </div>
    </>
  )
}
