'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LoaderCircle, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Question } from '@/lib/types'

type QuestionListProps = {
  lectureId: string
  questions: Question[]
  onJumpToTime?: (minute: number) => void
  onSaveQuestions?: (questions: Question[]) => Promise<void>
}

type TypeFilter = 'all' | Question['type']

const typeLabels: Record<Question['type'], string> = {
  short: 'Short answer',
  explain: 'Explain',
  compare: 'Compare',
}

export function QuestionList({ lectureId, questions, onJumpToTime, onSaveQuestions }: QuestionListProps) {
  const [view, setView] = useState<'list' | 'study'>('list')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [review, setReview] = useState<Record<number, boolean>>({})

  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [addingNew, setAddingNew] = useState(false)
  const [draftType, setDraftType] = useState<Question['type']>('short')
  const [draftTime, setDraftTime] = useState('0')
  const [draftQuestion, setDraftQuestion] = useState('')
  const [draftAnswer, setDraftAnswer] = useState('')
  const [saving, setSaving] = useState(false)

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

  const startAdd = () => {
    setEditingIndex(null)
    setAddingNew(true)
    setDraftType('short')
    setDraftTime('0')
    setDraftQuestion('')
    setDraftAnswer('')
  }

  const startEdit = (origIdx: number) => {
    const target = questions[origIdx]
    if (!target) return
    setAddingNew(false)
    setEditingIndex(origIdx)
    setDraftType(target.type)
    setDraftTime(String(Math.floor(target.source_time)))
    setDraftQuestion(target.question)
    setDraftAnswer(target.answer)
  }

  const cancelDraft = () => {
    setAddingNew(false)
    setEditingIndex(null)
  }

  const saveDraft = async () => {
    if (!onSaveQuestions || saving) return
    if (!draftQuestion.trim() || !draftAnswer.trim()) {
      toast.error('Provide both a question and an answer.')
      return
    }
    setSaving(true)
    try {
      const nextItem: Question = {
        type: draftType,
        question: draftQuestion.trim(),
        answer: draftAnswer.trim(),
        source_time: Math.max(0, Math.round(Number(draftTime) || 0)),
      }
      const nextList =
        addingNew
          ? [...questions, nextItem]
          : questions.map((item, i) => (i === editingIndex ? nextItem : item))
      await onSaveQuestions(nextList)
      setAddingNew(false)
      setEditingIndex(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save question.')
    } finally {
      setSaving(false)
    }
  }

  const deleteQuestion = async (origIdx: number) => {
    if (!onSaveQuestions || saving) return
    setSaving(true)
    try {
      const nextList = questions.filter((_, i) => i !== origIdx)
      await onSaveQuestions(nextList)
      if (editingIndex === origIdx) setEditingIndex(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete question.')
    } finally {
      setSaving(false)
    }
  }

  if (questions.length === 0 && !addingNew) {
    return (
      <div className="empty-content">
        <h2 className="serif-heading">No questions yet</h2>
        <p style={{ marginBottom: 16 }}>Questions appear after processing, or you can add your own flashcards.</p>
        {onSaveQuestions && (
          <button type="button" className="soft-button primary-button" onClick={startAdd}>
            <Plus size={15} aria-hidden="true" />
            Add question
          </button>
        )}
      </div>
    )
  }

  const current = filteredQuestions[index] ?? filteredQuestions[0]
  const originalCurrentIndex = current ? questions.indexOf(current) : -1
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {onSaveQuestions && (
            <button type="button" className="soft-button" style={{ minHeight: 36, fontSize: 12 }} onClick={startAdd}>
              <Plus size={14} aria-hidden="true" />
              Add question
            </button>
          )}
          <div className="question-view-toggle" role="group" aria-label="Question view">
            <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'selected' : ''} onClick={() => setView('list')}>
              List
            </button>
            <button type="button" aria-pressed={view === 'study'} className={view === 'study' ? 'selected' : ''} onClick={() => setView('study')}>
              Study
            </button>
          </div>
        </div>
      </div>

      {addingNew && (
        <div className="surface question-editor" style={{ marginBottom: 18 }}>
          <div className="details-grid">
            <label className="form-field">
              <span>Question type</span>
              <select className="input-control" value={draftType} onChange={(e) => setDraftType(e.target.value as Question['type'])}>
                <option value="short">Short answer</option>
                <option value="explain">Explain</option>
                <option value="compare">Compare</option>
              </select>
            </label>
            <label className="form-field">
              <span>Timestamp (minutes)</span>
              <input type="number" min={0} className="input-control" value={draftTime} onChange={(e) => setDraftTime(e.target.value)} />
            </label>
            <label className="form-field form-field-wide">
              <span>Question</span>
              <input className="input-control" value={draftQuestion} onChange={(e) => setDraftQuestion(e.target.value)} placeholder="Enter practice question…" />
            </label>
            <label className="form-field form-field-wide">
              <span>Answer</span>
              <textarea className="input-control" rows={3} value={draftAnswer} onChange={(e) => setDraftAnswer(e.target.value)} placeholder="Enter model answer…" />
            </label>
          </div>
          <div className="notes-editor-actions">
            <button type="button" className="soft-button" onClick={cancelDraft} disabled={saving}>
              <X size={14} aria-hidden="true" />
              Cancel
            </button>
            <button type="button" className="soft-button primary-button" onClick={saveDraft} disabled={saving}>
              {saving ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
              Save question
            </button>
          </div>
        </div>
      )}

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
            const origIdx = questions.indexOf(question)
            const isExpanded = expanded.has(questionIndex)
            const isEditing = editingIndex === origIdx
            const minute = Math.floor(question.source_time)

            if (isEditing) {
              return (
                <article key={`${question.type}-${origIdx}`} className="question-card">
                  <div className="details-grid">
                    <label className="form-field">
                      <span>Type</span>
                      <select className="input-control" value={draftType} onChange={(e) => setDraftType(e.target.value as Question['type'])}>
                        <option value="short">Short answer</option>
                        <option value="explain">Explain</option>
                        <option value="compare">Compare</option>
                      </select>
                    </label>
                    <label className="form-field">
                      <span>Minute</span>
                      <input type="number" min={0} className="input-control" value={draftTime} onChange={(e) => setDraftTime(e.target.value)} />
                    </label>
                    <label className="form-field form-field-wide">
                      <span>Question</span>
                      <input className="input-control" value={draftQuestion} onChange={(e) => setDraftQuestion(e.target.value)} />
                    </label>
                    <label className="form-field form-field-wide">
                      <span>Answer</span>
                      <textarea className="input-control" rows={3} value={draftAnswer} onChange={(e) => setDraftAnswer(e.target.value)} />
                    </label>
                  </div>
                  <div className="notes-editor-actions">
                    <button type="button" className="soft-button" onClick={cancelDraft} disabled={saving}>
                      <X size={14} aria-hidden="true" />
                      Cancel
                    </button>
                    <button type="button" className="soft-button primary-button" onClick={saveDraft} disabled={saving}>
                      {saving ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                      Save
                    </button>
                  </div>
                </article>
              )
            }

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
                <div className="question-card-footer">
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
                  {onSaveQuestions && (
                    <div className="question-inline-actions">
                      <button type="button" className="text-action" onClick={() => startEdit(origIdx)}>
                        <Pencil size={13} aria-hidden="true" />
                        Edit
                      </button>
                      <button type="button" className="text-action danger-text" onClick={() => deleteQuestion(origIdx)} disabled={saving}>
                        <Trash2 size={13} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      ) : current ? (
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
      ) : null}
    </section>
  )
}
