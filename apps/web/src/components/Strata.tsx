import { ALGORITHM_INFO, type AlgorithmId } from '@cipherquake/bunker/about'
import { useId } from 'react'

const TEXTURE: Record<AlgorithmId, { size: number; path: string }> = {
  'ml-kem': { size: 22, path: 'M11 5v12M5 11h12' },
  hqc: { size: 26, path: 'M2 6h9M17 6h5M2 14h4M11 14h12M2 22h13M20 22h3' },
  x25519: { size: 40, path: 'M0 12q10-12 20 0t20 0M0 32q10-12 20 0t20 0' },
}

/** A cross-section of the ground above one file key. Dropped layers stay visible as gaps. */
export function Strata({ algorithms, label }: { algorithms: AlgorithmId[]; label: string }) {
  const id = useId()
  return (
    <figure className="strata">
      <figcaption>{label}</figcaption>
      <ol>
        {ALGORITHM_INFO.map((a) => {
          const present = algorithms.includes(a.id)
          const { size, path } = TEXTURE[a.id]
          return (
            <li key={a.id} className={present ? `layer layer-${a.id}` : 'layer layer-gone'}>
              {present && (
                <svg aria-hidden="true">
                  <defs><pattern id={`${id}${a.id}`} width={size} height={size} patternUnits="userSpaceOnUse"><path d={path} /></pattern></defs>
                  <rect width="100%" height="100%" fill={`url(#${id}${a.id})`} />
                </svg>
              )}
              <p><strong>{a.name}</strong> <span>{present ? a.kind : 'Dropped'}</span></p>
            </li>
          )
        })}
      </ol>
      <p className="chamber">Your file key</p>
    </figure>
  )
}
