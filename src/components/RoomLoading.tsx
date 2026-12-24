import { t } from '../lib/i18n'

/** what stands in for the room while three.js is still on its way */

const ROWS = 4
const PER_ROW = 24

export function RoomSkeleton() {
  return (
    <div className="room-loading-case" aria-hidden="true">
      {Array.from({ length: ROWS }, (_, row) => (
        <div className="rl-row" key={row}>
          {Array.from({ length: PER_ROW }, (_, n) => (
            <i
              key={n}
              style={{
                width: `${5 + ((row * 5 + n * 3) % 7)}px`,
                height: `${56 + ((n * 13 + row * 7) % 30)}%`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

export function RoomLoading() {
  return (
    <div className="room-loading" role="status" aria-live="polite">
      <RoomSkeleton />
      <p>{t('Opening the room…')}</p>
    </div>
  )
}
