/** What the last press learned: asked and waiting, answered, or failed. */
export type Status =
  | { kind: 'none' }
  | { kind: 'asking' }
  | { kind: 'answer'; text: string }
  | { kind: 'failed'; reason: string }

declare module 'claude-code' {
  interface PluginState {
    /** `frame` is the step of the crack on show; 0 is at rest. */
    whip: { frame: number; status: Status }
  }
}
