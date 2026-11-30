export type TaskStatus = 'pending' | 'in_progress' | 'completed'
export type Task = { id: string; subject: string; activeForm?: string; status: TaskStatus }
export type Progress = {
  tasks: Task[]
  isWorking: boolean
  toolCalls: number
  /** Wie der letzte Turn endete; leer, solange Claude arbeitet. */
  endReason?: 'answer' | 'aborted' | 'refusal' | 'error'
  /** Ob Claude den Plan in diesem Turn gemeldet oder abgehakt hat. */
  planTouched?: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'progress-bar': { progress: Progress }
  }
}
