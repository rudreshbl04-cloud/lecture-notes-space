'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, RotateCcw } from 'lucide-react'
import type { Question } from '@/lib/types'

type QuestionListProps = {
  lectureId: string
  questions: Question[]
  onJumpToTime?: (minute: number) => void
}

type TypeFilter = 'all' | Question['type']

const typeLabels: Record<Question['type'], string> = {
  short: 'Short answer',
  explain: 'Explain',
  compare: 'Compare',
}

export function QuestionList({ lectureId, questions, onJumpToTime }: QuestionListProps) {
  const [view, setView] = useState<'list' | 'study'>('list')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [review, setReview] = useState<Record<number, boolean>>({})

  const storageKey = `ltn-study-progress:${lectureId}`

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey)
      if (saved) setReview(JSON.parse(saved) as Record<number, boolean>)
    } catch {
      // Ignore storage failures
    }
  }, [storageKey])

  const updateReview = (next: Record<number, boolean>) => {
    setReview(next)
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Ignore storage failures
    }
  }

  const filteredQuestions = useMemo(
    () => (typeFilter === 'all' ? questions : questions.filter((q) => q.type === typeFilter)),
    [questions, typeFilter],
  )

  useEffect(() => {
    setIndex(0)
    setRevealed(false)
  }, [typeFilter])

  useEffect(() => {
    if (view !== 'study' || filteredQuestions.length === 0) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (event.code === 'Space') {
        event.preventDefault()
        setRevealed((value) => !value)
      }
      if (event.key === 'ArrowLeft') {
        setIndex((value) => Math.max(0, value - 1))
        setRevealed(false)
      }
      if (event.key === 'ArrowRight') {
        setIndex((value) => Math.min(filteredQuestions.length - 1, value + 1))
        setRevealed(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [view, filteredQuestions.length])

  const toggleAnswer = (questionIndex: number) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(questionIndex)) next.delete(questionIndex)
      else next.add(questionIndex)
      return next
    })

  const showAll = () => setExpanded(new Set(filteredQuestions.map((_, i) => i)))
  const hideAll = () => setExpanded(new Set())

  if (questions.length === 0) {
    return (
      <div className="empty-content">
        <h2 className="serif-heading">No questions yet</h2>
        <p>Questions will be available after the lecture has been processed.</p>
      </div>
    )
  }

  const current = filteredQuestions[index] ?? filteredQuestions[0]
  const originalCurrentIndex = questions.indexOf(current)
  const masteredCount = questions.filter((_, idx) => review[idx]).length

  return (
    <section className="questions-view" aria-label="Study questions">
      <div className="question-toolbar">
        <div className="question-count">
          <span className="eyebrow">Active recall</span>
          <strong>
            {questions.length} questions · {masteredCount} mastered
          </strong>
        </div>
        <div className="question-view-toggle" role="group" aria-label="Question view">
          <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'selected' : ''} onClick={() => setView('list')}>
            List
          </button>
          <button type="button" aria-pressed={view === 'study'} className={view === 'study' ? 'selected' : ''} onClick={() => setView('study')}>
            Study
          </button>
        </div>
      </div>

      <div className="question-filters" role="group" aria-label="Filter by question type">
        {(['all', 'short', 'explain', 'compare'] as const).map((kind) => {
          const count = kind === 'all' ? questions.length : questions.filter((q) => q.type === kind).length
          if (kind !== 'all' && count === 0) return null
          return (
            <button
              key={kind}
              type="button"
              className={`status-pill ${typeFilter === kind ? 'status-pill-active' : ''}`}
              aria-pressed={typeFilter === kind}
              onClick={() => setTypeFilter(kind)}
            >
              {kind === 'all' ? 'All types' : typeLabels[kind]}
              <span>{count}</span>
            </button>
          )
        })}
      </div>

      {view === 'list' ? (
        <div className="question-list">
          <div className="question-list-actions">
            <span>
              {expanded.size} of {filteredQuestions.length} answers shown
            </span>
            <div>
              <button type="button" className="text-action" onClick={showAll}>
                <Eye size={14} aria-hidden="true" />
                Show all
              </button>
              <button type="button" className="text-action" onClick={hideAll}>
                <EyeOff size={14} aria-hidden="true" />
                Hide all
              </button>
            </div>
          </div>
          {filteredQuestions.map((question, questionIndex) => {
            const isExpanded = expanded.has(questionIndex)
            const minute = Math.floor(question.source_time)
            return (
              <article key={`${question.type}-${questionIndex}`} className="question-card">
                <div className="question-card-meta">
                  <span className="question-number">{String(questionIndex + 1).padStart(2, '0')}</span>
                  <span className="type-chip">{typeLabels[question.type]}</span>
                  {onJumpToTime ? (
                    <button
                      type="button"
                      className="source-minute source-minute-button"
                      title="Jump to this moment in transcript"
                      onClick={() => onJumpToTime(minute)}
                    >
                      {String(minute).padStart(2, '0')} min
                    </button>
                  ) : (
                    <span className="source-minute">{String(minute).padStart(2, '0')} min</span>
                  )}
                </div>
                <h3>{question.question}</h3>
                <div className={`answer-wrap ${isExpanded ? 'answer-open' : ''}`} aria-hidden={!isExpanded}>
                  <p>{question.answer}</p>
                </div>
                <button type="button" className="answer-button" aria-expanded={isExpanded} onClick={() => toggleAnswer(questionIndex)}>
                  {isExpanded ? (
                    <>
                      <EyeOff size={14} aria-hidden="true" />
                      Hide answer
                    </>
                  ) : (
                    <>
                      <Eye size={14} aria-hidden="true" />
                      Show answer
                    </>
                  )}
                </button>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="study-card-wrap">
          <div className="study-progress" aria-label={`Question ${index + 1} of ${filteredQuestions.length}`}>
            <div className="study-progress-dots">
              {filteredQuestions.map((item, itemIndex) => {
                const origIdx = questions.indexOf(item)
                return (
                  <button
                    key={itemIndex}
                    type="button"
                    aria-label={`Go to question ${itemIndex + 1}${review[origIdx] ? ', marked got it' : ''}`}
                    className="study-dot-button"
                    onClick={() => {
                      setIndex(itemIndex)
                      setRevealed(false)
                    }}
                  >
                    <span className={`study-dot ${itemIndex === index ? 'current' : ''} ${review[origIdx] ? 'learned' : ''}`} />
                  </button>
                )
              })}
            </div>
            <span>
              {index + 1} / {filteredQuestions.length}
            </span>
          </div>
          <article className="study-card">
            <div className="question-card-meta">
              <span className="type-chip">{typeLabels[current.type]}</span>
              <span className="source-minute">{String(Math.floor(current.source_time)).padStart(2, '0')} min</span>
            </div>
            <h2>{current.question}</h2>
            {revealed ? (
              <div className="study-answer">
                <span className="eyebrow">Answer</span>
                <p>{current.answer}</p>
              </div>
            ) : (
              <button type="button" className="soft-button reveal-button" onClick={() => setRevealed(true)}>
                <Eye size={15} aria-hidden="true" />
                Reveal answer <kbd>Space</kbd>
              </button>
            )}
          </article>
          <div className="study-footer">
            <button
              type="button"
              className="soft-button"
              disabled={index === 0}
              onClick={() => {
                setIndex((value) => value - 1)
                setRevealed(false)
              }}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Previous
            </button>
            <div className="study-mark-actions">
              <button
                type="button"
                className={`soft-button ${review[originalCurrentIndex] ? 'marked-button' : ''}`}
                onClick={() => {
                  updateReview({ ...review, [originalCurrentIndex]: true })
                  if (index < filteredQuestions.length - 1) {
                    setIndex((v) => v + 1)
                    setRevealed(false)
                  }
                }}
              >
                <Check size={15} aria-hidden="true" />
                Got it
              </button>
              <button
                type="button"
                className="soft-button"
                onClick={() => updateReview({ ...review, [originalCurrentIndex]: false })}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Review again
              </button>
            </div>
            <button
              type="button"
              className="soft-button"
              disabled={index === filteredQuestions.length - 1}
              onClick={() => {
                setIndex((value) => value + 1)
                setRevealed(false)
              }}
            >
              Next
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
          <p className="keyboard-hint">Use ← → to move between questions · Space to reveal</p>
        </div>
      )}
    </section>
  )
}
