import { Check, Circle, LoaderCircle } from 'lucide-react'
import type { Stage } from '@/lib/types'

const stages: { key: Exclude<Stage, 'queued' | 'failed'>; label: string }[] = [
  { key: 'checking', label: 'Check' },
  { key: 'transcribing', label: 'Listen' },
  { key: 'cleaning', label: 'Clean' },
  { key: 'writing_notes', label: 'Notes' },
  { key: 'making_questions', label: 'Questions' },
  { key: 'done', label: 'Done' },
]

export function PipelineStepper({ current }: { current: Stage }) {
  const currentIndex = stages.findIndex((stage) => stage.key === current)
  return (
    <ol className="pipeline-stepper" aria-label="Lecture processing stages">
      {stages.map((stage, index) => {
        const complete = current === 'done' || index < currentIndex
        const active = index === currentIndex
        return <li key={stage.key} className={`${complete ? 'step-complete' : ''} ${active ? 'step-active' : ''}`} aria-current={active ? 'step' : undefined}><span className="step-icon">{complete ? <Check size={14} aria-hidden="true" /> : active ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : <Circle size={12} aria-hidden="true" />}</span><span>{stage.label}</span></li>
      })}
    </ol>
  )
}
