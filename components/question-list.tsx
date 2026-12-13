'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, RotateCcw } from 'lucide-react'
import type { Question } from '@/lib/types'

type QuestionListProps = { questions: Question[] }

const typeLabels: Record<Question['type'], string> = { short: 'Short answer', explain: 'Explain', compare: 'Compare' }

export function QuestionList({ questions }: QuestionListProps) {
  const [view, setView] = useState<'list' | 'study'>('list')
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [review, setReview] = useState<Record<number, boolean>>({})

  useEffect(() => {
    if (view !== 'study') return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (event.code === 'Space') { event.preventDefault(); setRevealed((value) => !value) }
      if (event.key === 'ArrowLeft') { setIndex((value) => Math.max(0, value - 1)); setRevealed(false) }
      if (event.key === 'ArrowRight') { setIndex((value) => Math.min(questions.length - 1, value + 1)); setRevealed(false) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [view, questions.length])

  const toggleAnswer = (questionIndex: number) => setExpanded((current) => {
    const next = new Set(current)
    if (next.has(questionIndex)) next.delete(questionIndex)
    else next.add(questionIndex)
    return next
  })

  const showAll = () => setExpanded(new Set(questions.map((_, questionIndex) => questionIndex)))
  const hideAll = () => setExpanded(new Set())
  const current = questions[index]

  if (questions.length === 0) return <div className="empty-content"><h2 className="serif-heading">No questions yet</h2><p>Questions will be available after the lecture has been processed.</p></div>

  return (
    <section className="questions-view" aria-label="Study questions">
      {questions.length < 10 && <p className="question-note" role="status">Not enough material for 10 questions.</p>}
      <div className="question-toolbar">
        <div className="question-count"><span className="eyebrow">Practice</span><strong>{questions.length} questions</strong></div>
        <div className="question-view-toggle" role="group" aria-label="Question view">
          <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'selected' : ''} onClick={() => setView('list')}>List</button>
          <button type="button" aria-pressed={view === 'study'} className={view === 'study' ? 'selected' : ''} onClick={() => setView('study')}>Study</button>
        </div>
      </div>
      {view === 'list' ? (
        <div className="question-list">
          <div className="question-list-actions"><span>{expanded.size} of {questions.length} answers shown</span><div><button type="button" className="text-action" onClick={showAll}><Eye size={14} aria-hidden="true" />Show all</button><button type="button" className="text-action" onClick={hideAll}><EyeOff size={14} aria-hidden="true" />Hide all</button></div></div>
          {questions.map((question, questionIndex) => {
            const isExpanded = expanded.has(questionIndex)
            return <article key={`${question.type}-${questionIndex}`} className="question-card"><div className="question-card-meta"><span className="question-number">{String(questionIndex + 1).padStart(2, '0')}</span><span className="type-chip">{typeLabels[question.type]}</span><span className="source-minute">{String(Math.floor(question.source_time)).padStart(2, '0')} min</span></div><h3>{question.question}</h3><div className={`answer-wrap ${isExpanded ? 'answer-open' : ''}`} aria-hidden={!isExpanded}><p>{question.answer}</p></div><button type="button" className="answer-button" aria-expanded={isExpanded} onClick={() => toggleAnswer(questionIndex)}>{isExpanded ? <><EyeOff size={14} aria-hidden="true" />Hide answer</> : <><Eye size={14} aria-hidden="true" />Show answer</>}</button></article>
          })}
        </div>
      ) : (
        <div className="study-card-wrap">
          <div className="study-progress" aria-label={`Question ${index + 1} of ${questions.length}`}><div className="study-progress-dots">{questions.map((_, itemIndex) => <button key={itemIndex} type="button" aria-label={`Go to question ${itemIndex + 1}${review[itemIndex] ? ', marked got it' : ''}`} className={`study-dot ${itemIndex === index ? 'current' : ''} ${review[itemIndex] ? 'learned' : ''}`} onClick={() => { setIndex(itemIndex); setRevealed(false) }} />)}</div><span>{index + 1} / {questions.length}</span></div>
          <article className="study-card"><div className="question-card-meta"><span className="type-chip">{typeLabels[current.type]}</span><span className="source-minute">{String(Math.floor(current.source_time)).padStart(2, '0')} min</span></div><h2>{current.question}</h2>{revealed ? <div className="study-answer"><span className="eyebrow">Answer</span><p>{current.answer}</p></div> : <button type="button" className="soft-button reveal-button" onClick={() => setRevealed(true)}><Eye size={15} aria-hidden="true" />Reveal answer <kbd>Space</kbd></button>}</article>
          <div className="study-footer"><button type="button" className="soft-button" disabled={index === 0} onClick={() => { setIndex((value) => value - 1); setRevealed(false) }}><ArrowLeft size={15} aria-hidden="true" />Previous</button><div className="study-mark-actions"><button type="button" className={`soft-button ${review[index] ? 'marked-button' : ''}`} onClick={() => setReview((value) => ({ ...value, [index]: true }))}><Check size={15} aria-hidden="true" />Got it</button><button type="button" className="soft-button" onClick={() => setReview((value) => ({ ...value, [index]: false }))}><RotateCcw size={15} aria-hidden="true" />Review again</button></div><button type="button" className="soft-button" disabled={index === questions.length - 1} onClick={() => { setIndex((value) => value + 1); setRevealed(false) }}>Next<ArrowRight size={15} aria-hidden="true" /></button></div>
          <p className="keyboard-hint">Use ← → to move between questions · Space to reveal</p>
        </div>
      )}
    </section>
  )
}
