import type { Lecture, Question, Segment } from './types'

const daysAgoIso = (days: number) => new Date(Date.now() - days * 86400000).toISOString()

function makeRawTranscript(segments: Segment[]): Segment[] {
  return segments.map((segment, index) => {
    if (![0, 2, 7, 14].includes(index)) return segment
    const first = segment.text.charAt(0)
    const rest = segment.text.slice(1)
    const lowerFirst = /^[A-Z][a-z]/.test(segment.text) ? first.toLowerCase() : first
    return { ...segment, text: `Um, ${lowerFirst}${rest}` }
  })
}

const linkedListsQuestions: Question[] = [
  { type: 'short', question: 'What is the defining property of a linked list?', answer: 'Each node stores data and a reference to another node, so elements do not need contiguous memory.', source_time: 4 },
  { type: 'short', question: 'What does the head pointer represent?', answer: 'The head points to the first node. An empty list has a null head.', source_time: 6 },
  { type: 'short', question: 'How do you detect the end of a singly linked list?', answer: 'The next reference of the final node is null.', source_time: 11 },
  { type: 'short', question: 'What is the time complexity of inserting at the head?', answer: 'O(1), because only the new node and head reference need to be updated.', source_time: 14 },
  { type: 'explain', question: 'Explain how insertion works after a known node.', answer: 'Create the new node, point its next reference to the known node’s successor, then update the known node’s next reference to the new node. This ordering preserves the rest of the chain.', source_time: 17 },
  { type: 'explain', question: 'Why is indexed access slower than in an array?', answer: 'A list has no direct index calculation. Starting at the head, traversal follows one reference at a time until the target position, giving O(n) access.', source_time: 21 },
  { type: 'explain', question: 'Describe Floyd’s cycle detection method.', answer: 'Move a slow pointer one node per step and a fast pointer two nodes per step. If they meet, a cycle exists; if the fast pointer reaches null, it does not.', source_time: 29 },
  { type: 'explain', question: 'What changes when deleting the first node?', answer: 'Move the head reference to the second node. In a garbage-collected language, the old first node is reclaimed when nothing else references it.', source_time: 33 },
  { type: 'compare', question: 'Compare singly and doubly linked lists.', answer: 'Singly linked nodes store one next reference and use less memory, but only support forward traversal. Doubly linked nodes add a previous reference, enabling reverse traversal and simpler deletion when a node is known.', source_time: 36 },
  { type: 'compare', question: 'Compare linked lists with dynamic arrays for insertion.', answer: 'A list can insert in O(1) once the target node is known, while shifting a dynamic array costs O(n). Finding a position in a list still costs O(n), and arrays usually have better cache locality.', source_time: 41 },
]

const linkedListsNotes = `# Linked lists: memory connected by references

[0 min] A linked list stores a sequence as nodes rather than as one contiguous block. Each node carries a value and a reference to its neighbor. The structure grows as nodes are allocated, which makes the list flexible when its size is not known in advance.

> (STRESSED) A reference connects nodes; the list does not promise that neighboring values sit next to each other in memory.

## The first node and the chain

[8 min] The **head** identifies the first node. In a singly linked list, every node points forward and the final next reference is null. To visit a value, begin at the head and follow links one by one. An empty list is represented by a null head.

This makes iteration straightforward, but indexed access requires traversal. There is no constant-time address calculation as there is with an array.

## Insertions and removal

[15 min] Inserting at the head is constant time: make the new node point to the former head, then update the head. For insertion after a known node, first preserve the successor in the new node, then connect the known node to it.

> (STRESSED) Set the new node’s next reference before changing the previous link, or the remainder of the chain can be lost.

Removal follows the same pointer logic. To remove the head, advance it to the second node. To remove a later node, redirect its predecessor around it.

## Traversal and complexity

[24 min] Walking or searching a list takes O(n) time because each link is followed sequentially. Adding at the front is O(1). Inserting after a node already in hand is O(1), but first finding that node still takes O(n).

| Operation | Typical cost | Reason |
| --- | --- | --- |
| Access by index | O(n) | Follow references from head |
| Search by value | O(n) | May inspect every node |
| Insert at head | O(1) | Change head and one link |
| Remove known node | O(1) | Redirect its predecessor |

## Cycles and safe iteration

[33 min] A malformed link can point back into the chain and create a cycle. Floyd’s algorithm checks this with two pointers: the slow pointer advances once and the fast pointer twice. A meeting indicates a cycle; a fast pointer reaching null means the chain ends normally.

When traversing, check for null before reading a node’s value. This simple guard avoids dereferencing beyond the tail.

## Choosing a list

[40 min] Linked lists suit workloads with frequent edits around known nodes and no requirement for random access. Dynamic arrays are typically better when indexed reads and cache-friendly iteration matter. A doubly linked list trades extra memory per node for backward traversal and easier removal when a node reference is available.

> (STRESSED) Choose a structure based on the operations the workload performs, not on insertion complexity alone.`

const linkedListsTranscriptText = [
  'Today we are looking at linked lists and how they represent a sequence.',
  'Instead of placing every item beside the previous one, each item knows where the next one lives.',
  'That item is what we call a node.',
  'A node has two parts in the simplest version: a value and a next reference.',
  'The first node is reached through a pointer called the head.',
  'If the head is null, we have an empty list.',
  'To print a list, start at the head and follow next until you reach null.',
  'This is why reading the seventh element is not like reading index six in an array.',
  'The list has to walk through the earlier links.',
  'Let us insert at the front now.',
  'Create the node, point it at the old head, and then make it the new head.',
  'That takes constant time regardless of how long the list is.',
  'When inserting after a node, preserve its successor before rewiring the link.',
  'Otherwise the rest of the chain could become unreachable.',
  'Removing the head is just a matter of moving head forward one node.',
  'For an interior node, update the predecessor so it skips the removed node.',
  'Searching still takes linear time in the worst case.',
  'You may have to inspect every value before finding the one you want.',
  'A known node makes insertion and removal much cheaper.',
  'But finding that node is still part of the total cost.',
  'A doubly linked list also stores a previous reference.',
  'That takes more memory but lets you move backward.',
  'It can also make removal of a known node easier.',
  'There is another issue to consider: a link can point backward by mistake.',
  'That creates a cycle and a simple traversal would never finish.',
  'Floyd’s algorithm uses one slow pointer and one fast pointer.',
  'The slow pointer moves once and the fast pointer moves twice.',
  'If they meet, there is a cycle.',
  'If the fast pointer reaches null, the list ends normally.',
  'The main point is to choose based on the operations you actually need.',
]

const linkedListsTranscript: Segment[] = linkedListsTranscriptText.map((text, index) => ({
  start: index * 84,
  end: index * 84 + 48,
  text,
  emphasis: [10, 13, 28].includes(index),
}))

const sortingNotes = `# Sorting Algorithms: Divide, Conquer, and Trade-offs

[0 min] Sorting arranges records into a defined order so search, deduplication, and range queries become fast. Selecting an algorithm depends on input size, memory budget, and whether equal keys must preserve their original relative order.

## Stability and in-place execution

[9 min] A **stable** sort keeps equal-key elements in the exact order they appeared in the input. This matters when sorting multi-column tables first by name and then by department. An **in-place** algorithm uses only O(1) or O(log n) auxiliary memory.

> (STRESSED) Stability matters whenever you sort by secondary attributes before primary attributes.

## Merge sort vs. Quicksort

[21 min] **Merge sort** splits the array in half recursively and merges sorted halves in O(n log n) worst-case time, at the cost of O(n) scratch space. **Quicksort** partitions around a pivot in place, averaging O(n log n) with strong cache locality, though a poor pivot choice degrades to O(n²).

| Algorithm | Average | Worst case | Extra space | Stable |
| --- | --- | --- | --- | --- |
| Merge sort | O(n log n) | O(n log n) | O(n) | Yes |
| Quicksort | O(n log n) | O(n²) | O(log n) | No |
| Heapsort | O(n log n) | O(n log n) | O(1) | No |
| Insertion sort | O(n²) | O(n²) | O(1) | Yes |

## Hybrid sorting in practice

[38 min] Modern standard libraries use **Timsort** or **Introsort**, combining fast O(n log n) partitioning with **insertion sort** on tiny subarrays where constant factors dominate.

> (STRESSED) Asymptotic notation hides constant factors; insertion sort beats merge sort on arrays shorter than ~32 elements.`

const sortingQuestions: Question[] = [
  { type: 'short', question: 'What makes a sorting algorithm stable?', answer: 'It preserves the original relative order of elements that have equal keys.', source_time: 9 },
  { type: 'short', question: 'What is the worst-case time complexity of Merge Sort?', answer: 'O(n log n) across all inputs because the array is always split evenly in half.', source_time: 21 },
  { type: 'explain', question: 'Why is insertion sort still used inside Timsort and Introsort?', answer: 'For small subarrays (typically under 16–32 items), insertion sort has negligible overhead and excellent cache locality.', source_time: 38 },
  { type: 'compare', question: 'Compare Merge Sort and Quicksort in memory and worst-case speed.', answer: 'Merge sort guarantees O(n log n) worst-case time and stability but uses O(n) extra memory; Quicksort runs in-place with O(log n) stack space and great cache performance, but has an O(n²) worst case.', source_time: 24 },
]

const psychologyNotes = `# Memory, Attention & Learning

[0 min] Learning depends on how information moves from sensory intake through working memory into durable long-term storage. Attention acts as the gatekeeper deciding what gets deeply encoded.

## Selective attention and encoding

[10 min] Divided attention sharply reduces semantic encoding. When students multitask during a lecture, perceptual details may register briefly without forming meaningful retrieval cues.

> (STRESSED) Focused attention at the moment of encoding predicts recall far better than total study hours spent distracted.

## Working memory limits

[20 min] **Working memory** holds roughly 4±1 meaningful chunks for active manipulation. **Chunking** groups individual facts under a familiar schema so more material fits inside that narrow bottleneck.

## Spaced retrieval and consolidation

[32 min] Re-reading creates an illusion of fluency. **Active recall** paired with **spaced repetition** strengthens memory traces by forcing retrieval effort after partial forgetting.

| Study technique | Cognitive mechanism | Long-term retention |
| --- | --- | --- |
| Passive re-reading | Familiarity recognition | Low after 48 hours |
| Highlighting only | Visual selection without synthesis | Low |
| Practice testing | Retrieval effort & error correction | High |
| Spaced review | Repeated consolidation over gaps | Very high |`

const psychologyQuestions: Question[] = [
  { type: 'short', question: 'How does chunking help working memory?', answer: 'It groups separate items into a single meaningful unit based on prior knowledge, increasing effective working-memory capacity.', source_time: 20 },
  { type: 'explain', question: 'Why does passive re-reading often fail on exams?', answer: 'It builds perceptual fluency (recognizing text on the page) rather than practicing active retrieval from memory without cues.', source_time: 32 },
  { type: 'compare', question: 'Compare massed cramming with spaced retrieval practice.', answer: 'Cramming boosts short-term performance immediately before a test but decays rapidly; spaced retrieval forces effortful recall across intervals and produces durable long-term retention.', source_time: 35 },
]

const mathNotes = `# Linear Algebra: Vector Spaces and Subspaces

[0 min] A **vector space** over a field (typically the real numbers ℝ) is a set equipped with vector addition and scalar multiplication that satisfies eight closure, associativity, commutativity, and distributivity axioms.

## Subspaces and the three-part test

[12 min] To verify that a subset W ⊆ V is a **subspace**, you only need three checks instead of all eight axioms: (1) W contains the zero vector, (2) W is closed under addition, and (3) W is closed under scalar multiplication.

> (STRESSED) Any subset that misses the zero vector cannot be a subspace—always check 0 ∈ W first.

## Span, linear independence, and basis

[26 min] A **basis** is a linearly independent set of vectors that spans the entire space. Every basis of a finite-dimensional space has the exact same number of vectors, called the **dimension** of the space.

| Concept | Intuitive meaning | Formal condition |
| --- | --- | --- |
| Span | All reachable linear combinations | c₁v₁ + ... + cₖvₖ |
| Linear independence | No redundant vectors | Only trivial solution gives 0 |
| Basis | Minimal spanning set | Independent AND spans V |`

const mathQuestions: Question[] = [
  { type: 'short', question: 'What are the three conditions for a subset W to be a subspace?', answer: 'It must contain the zero vector, be closed under vector addition, and be closed under scalar multiplication.', source_time: 12 },
  { type: 'explain', question: 'Why must every basis of a vector space have both spanning and independence?', answer: 'Spanning guarantees every vector in the space can be represented; linear independence guarantees that representation is unique with no redundant vectors.', source_time: 26 },
]

const kannadaNotes = `# ಕನ್ನಡ ಸಾಹಿತ್ಯ: ವಚನ ಚಳವಳಿ (Vachana Movement)

[0 min] 12ನೇ ಶತಮಾನದ ವಚನ ಚಳವಳಿ ಕನ್ನಡ ಸಾಹಿತ್ಯ ಮತ್ತು ಸಮಾಜ ಸುಧಾರಣೆಯಲ್ಲಿ ಮಹತ್ವದ ಮೈಲಿಗಲ್ಲು. ಬಸವಣ್ಣ, ಅಲ್ಲಮಪ್ರಭು ಮತ್ತು ಅಕ್ಕಮಹಾದೇವಿ ಈ ಚಳವಳಿಯ ಪ್ರಮುಖ ವಚನಕಾರರು.

> (STRESSED) ವಚನಗಳು ಸಂಸ್ಕೃತದ ಕ್ಲಿಷ್ಟ ಶೈಲಿಯನ್ನು ಬಿಟ್ಟು ಸಾಮಾನ್ಯ ಜನರ ಆಡುಭಾಷೆಯಲ್ಲಿ ಆಧ್ಯಾತ್ಮಿಕ ಮತ್ತು ಸಾಮಾಜಿಕ ಸಮಾನತೆಯನ್ನು ಸಾರಿದವು.

## ಪ್ರಮುಖ ತತ್ವಗಳು (Core Principles)

[12 min] **ಕಾಯಕವೇ ಕೈಲಾಸ** (Work is worship) ಮತ್ತು **ದಾಸೋಹ** (selfless service) ತತ್ವಗಳು ಸಮಾಜದಲ್ಲಿ ಜಾತಿ ಹಾಗೂ ವರ್ಗ ಭೇದಗಳನ್ನು ಪ್ರಶ್ನಿಸಿದವು. ಅನುಭವ ಮಂಟಪವು ಎಲ್ಲ ವರ್ಗದ ಶರಣರಿಗೆ ಮುಕ್ತ ಚರ್ಚೆಯ ವೇದಿಕೆಯಾಗಿತ್ತು.

| ವಚನಕಾರರು | ಪ್ರಮುಖ ಅಂಕಿತನಾಮ | ಮುಖ್ಯ ಆಶಯ |
| --- | --- | --- |
| ಬಸವಣ್ಣ | ಕೂಡಲಸಂಗಮದೇವ | ಸಮಾನತೆ, ಕಾಯಕ, ದಾಸೋಹ |
| ಅಕ್ಕಮಹಾದೇವಿ | ಚೆನ್ನಮಲ್ಲಿಕಾರ್ಜುನ | ಭಕ್ತಿ, ವೈರಾಗ್ಯ, ಆತ್ಮಸ್ಥೈರ್ಯ |
| ಅಲ್ಲಮಪ್ರಭು | ಗುಹೇಶ್ವರ | ಜ್ಞಾನ, ತತ್ವಶಾಸ್ತ್ರ, ಶೂನ್ಯ ಸಂಪಾದನೆ |`

const kannadaQuestions: Question[] = [
  { type: 'short', question: 'ವಚನ ಚಳವಳಿಯ ಮುಖ್ಯ ವೇದಿಕೆ ಯಾವುದು?', answer: 'ಕಲ್ಯಾಣದ ಅನುಭವ ಮಂಟಪವು ಎಲ್ಲ ವರ್ಗದ ವಚನಕಾರರ ಚಿಂತನೆ ಮತ್ತು ಸಂವಾದದ ಕೇಂದ್ರವಾಗಿತ್ತು.', source_time: 12 },
  { type: 'explain', question: 'ಬಸವಣ್ಣನವರ ಕಾಯಕ ಮತ್ತು ದಾಸೋಹ ತತ್ವಗಳ ಮಹತ್ವವೇನು?', answer: 'ಪ್ರತಿಯೊಂದು ಶ್ರಮವೂ ಪವಿತ್ರವೆಂದು ಸಾರಿ, ದುಡಿಮೆಯ ಫಲವನ್ನು ಸಮಾಜದೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳುವ ಮೂಲಕ ಸಮಾನತೆಯನ್ನು ಸ್ಥಾಪಿಸುವುದು ಇದರ ಉದ್ದೇಶವಾಗಿತ್ತು.', source_time: 15 },
]

function segmentsFromNotesText(notesText: string): Segment[] {
  const lines = notesText
    .split('\n')
    .map((line) => line.replace(/^#+\s*/, '').replace(/^>\s*(\(STRESSED\)\s*)?/i, '').replace(/\[\d+\s*min\]\s*/gi, '').trim())
    .filter((line) => line && !line.startsWith('|'))
  return lines.slice(0, 14).map((text, index) => ({
    start: index * 120,
    end: index * 120 + 75,
    text,
    emphasis: index === 1 || index === 4,
  }))
}

export const INITIAL_SAMPLE_LECTURES: Lecture[] = [
  {
    id: 'demo-linked-lists',
    title: 'Data Structures: Linked Lists',
    subject: 'Computer Science',
    created_at: daysAgoIso(0),
    duration: 2694,
    language: 'English',
    status: 'done',
    stage: 'done',
    progress: 1,
    error: null,
    vocab: 'head pointer, singly linked list, doubly linked list, Floyd cycle detection',
    source_mode: 'sample',
    notes: linkedListsNotes,
    questions: linkedListsQuestions,
    transcript: linkedListsTranscript,
    transcript_raw: makeRawTranscript(linkedListsTranscript),
  },
  {
    id: 'demo-algorithms',
    title: 'Sorting Algorithms: A First Look',
    subject: 'Computer Science',
    created_at: daysAgoIso(1),
    duration: 2580,
    language: 'English',
    status: 'done',
    stage: 'done',
    progress: 1,
    error: null,
    vocab: 'merge sort, quicksort, Timsort, stability, O(n log n)',
    source_mode: 'sample',
    notes: sortingNotes,
    questions: sortingQuestions,
    transcript: segmentsFromNotesText(sortingNotes),
    transcript_raw: makeRawTranscript(segmentsFromNotesText(sortingNotes)),
  },
  {
    id: 'demo-psychology',
    title: 'Memory, Attention & Learning',
    subject: 'Psychology',
    created_at: daysAgoIso(2),
    duration: 2410,
    language: 'English',
    status: 'done',
    stage: 'done',
    progress: 1,
    error: null,
    vocab: 'working memory, chunking, active recall, spaced repetition',
    source_mode: 'sample',
    notes: psychologyNotes,
    questions: psychologyQuestions,
    transcript: segmentsFromNotesText(psychologyNotes),
    transcript_raw: makeRawTranscript(segmentsFromNotesText(psychologyNotes)),
  },
  {
    id: 'demo-kannada',
    title: 'ಕನ್ನಡ ಸಾಹಿತ್ಯ: ವಚನ ಚಳವಳಿ',
    subject: 'Kannada',
    created_at: daysAgoIso(3),
    duration: 1840,
    language: 'Kannada',
    status: 'done',
    stage: 'done',
    progress: 1,
    error: null,
    vocab: 'ವಚನ, ಬಸವಣ್ಣ, ಅಕ್ಕಮಹಾದೇವಿ, ಅನುಭವ ಮಂಟಪ, ಕಾಯಕ',
    source_mode: 'sample',
    notes: kannadaNotes,
    questions: kannadaQuestions,
    transcript: segmentsFromNotesText(kannadaNotes),
    transcript_raw: makeRawTranscript(segmentsFromNotesText(kannadaNotes)),
  },
  {
    id: 'demo-math',
    title: 'Linear Algebra: Vector Spaces',
    subject: 'Mathematics',
    created_at: daysAgoIso(5),
    duration: 2940,
    language: 'English',
    status: 'done',
    stage: 'done',
    progress: 1,
    error: null,
    vocab: 'subspace, linear independence, span, basis, dimension',
    source_mode: 'sample',
    notes: mathNotes,
    questions: mathQuestions,
    transcript: segmentsFromNotesText(mathNotes),
    transcript_raw: makeRawTranscript(segmentsFromNotesText(mathNotes)),
  },
]

export function createTopicFallbackContent(params: {
  title: string
  subject: string
  language: string
  vocab?: string
  transcriptHint?: string
  duration?: number
}): Pick<Lecture, 'notes' | 'questions' | 'transcript' | 'transcript_raw' | 'source_mode'> {
  const topic = params.title.trim() || 'Untitled Lecture'
  const course = params.subject.trim() || 'General Studies'
  const terms = (params.vocab || '')
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 6)

  const termList = terms.length > 0 ? terms.join(', ') : `foundational concepts in ${topic}`
  const hint = (params.transcriptHint || '').trim()
  const durationMin = Math.max(1, Math.round((params.duration || 600) / 60))
  const midMin = Math.max(1, Math.floor(durationMin * 0.35))
  const lateMin = Math.max(midMin + 1, Math.floor(durationMin * 0.7))

  const hintSentences = hint
    ? hint.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
    : []

  const notes = `# ${topic}

[0 min] This study guide organizes **${topic}** for **${course}** (${params.language}). ${hint ? 'It incorporates the captured speech transcript together with structured study prompts.' : 'Configure an AI transcription key or provide live speech notes to transcribe spoken audio verbatim.'}

> (STRESSED) Focus on defining ${termList} in your own words and verifying each claim against your class recording.

## Core definitions and scope

[${midMin} min] Break **${topic}** into core mechanisms, boundary conditions, and terminology (${termList}).

${hintSentences.length > 0 ? hintSentences.slice(0, 3).map((s) => `- ${s}`).join('\n') : `- **Primary concept:** Clarify what problem ${topic} solves within ${course}.\n- **Key terms:** ${termList}.\n- **Conditions:** Note when standard assumptions hold or break down.`}

## Comparison and takeaways

[${lateMin} min] Summarize trade-offs and common exam pitfalls before reviewing practice questions.

| Focus area | What to verify | Review cue |
| --- | --- | --- |
| Core mechanism | Step-by-step flow | Trace one concrete example |
| Key terminology | ${terms[0] || topic} | Define without notes |
| Edge cases | Limitations & constraints | Check where assumptions fail |`

  const rawTranscriptLines = hintSentences.length > 0
    ? hintSentences
    : [
        `Introduction to ${topic} in ${course}.`,
        `Key vocabulary highlighted for this session: ${termList}.`,
        `Core explanation and worked examples for ${topic}.`,
        `Summary of constraints, trade-offs, and exam preparation takeaways.`,
      ]

  const stepSec = Math.max(15, Math.floor((params.duration || 240) / Math.max(1, rawTranscriptLines.length)))
  const transcript: Segment[] = rawTranscriptLines.map((text, index) => ({
    start: index * stepSec,
    end: (index + 1) * stepSec,
    text,
    emphasis: index === 1 || index === rawTranscriptLines.length - 1,
  }))

  const questions: Question[] = [
    {
      type: 'short',
      question: `What is the primary objective of ${topic} in ${course}?`,
      answer: `${topic} establishes the core framework around ${termList} and explains how those components interact.`,
      source_time: 1,
    },
    {
      type: 'explain',
      question: `Explain the role of ${terms[0] || topic} and why it matters in practice.`,
      answer: `Focus on how ${terms[0] || topic} shapes outcomes, what assumptions it relies on, and walk through one concrete example from class.`,
      source_time: midMin,
    },
    {
      type: 'compare',
      question: `Compare the main approaches or trade-offs covered in ${topic}.`,
      answer: `Contrast efficiency, complexity, and edge-case constraints across the methods discussed in ${course}.`,
      source_time: lateMin,
    },
  ]

  return {
    notes,
    questions,
    transcript,
    transcript_raw: makeRawTranscript(transcript),
    source_mode: hint ? 'transcript_ai' : 'demo',
  }
}
