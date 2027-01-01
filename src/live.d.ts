import type { Snapshot } from '../app/data'

export function clean(snapshot: unknown): Snapshot | null
export function mergeSnapshots(a: Snapshot | null, b: Snapshot | null): Snapshot | null
export function refresh(snapshot: Snapshot, options: {
  now?: Date; pause?: number; failed?: Map<string, number>; fetchJson: (url: string) => Promise<unknown>; onUpdate?: (snapshot: Snapshot) => void
}): Promise<Snapshot>
