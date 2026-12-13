import type { Health, Lecture, LectureSummary, Stage } from './types'

const createdAt = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString()

const questions: Lecture['questions'] = [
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

const notes = `# Linked lists: memory connected by references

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

const transcriptText = [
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
  'The main point is to choose based on the operations you actually need.'
]

const transcript = transcriptText.map((text, index) => ({
  start: index * 84,
  end: index * 84 + 48,
  text,
  emphasis: [10, 13, 28].includes(index),
}))

const detailedLecture: Lecture = {
  id: 'demo-linked-lists',
  title: 'Data Structures: Linked Lists',
  subject: 'Computer Science',
  created_at: createdAt(0),
  duration: 2694,
  language: 'English',
  status: 'done',
  stage: 'done',
  progress: 1,
  error: null,
  notes,
  questions,
  transcript,
  transcript_raw: transcript.map((segment, index) => ({ ...segment, text: [0, 2, 8, 16].includes(index) ? `Um, ${segment.text}` : segment.text })),
}

const summaries: LectureSummary[] = [
  detailedLecture,
  { id: 'demo-algorithms', title: 'Sorting Algorithms: A First Look', subject: 'Computer Science', created_at: createdAt(1), duration: 3120, language: 'English', status: 'done' },
  { id: 'demo-psychology', title: 'Memory, Attention & Learning', subject: 'Psychology', created_at: createdAt(2), duration: 2570, language: 'English', status: 'running' },
  { id: 'demo-kannada', title: 'ಕನ್ನಡ ಸಾಹಿತ್ಯ: ವಚನ ಚಳವಳಿ', subject: 'Kannada', created_at: createdAt(3), duration: 1840, language: 'Kannada', status: 'queued' },
  { id: 'demo-biology', title: 'Cell Membranes and Transport', subject: 'Biology', created_at: createdAt(5), duration: 2865, language: 'English', status: 'failed' },
  { id: 'demo-math', title: 'Linear Algebra: Vector Spaces', subject: 'Mathematics', created_at: createdAt(7), duration: 3290, language: 'English', status: 'done' },
]

function createDemoResult(title: string, subject: string): Pick<Lecture, 'notes' | 'questions' | 'transcript' | 'transcript_raw'> {
  const topic = title.trim() || 'this lecture'
  const course = subject.trim() || 'your course'
  const psychology = /psych|memory|attention|learning/i.test(`${topic} ${course}`)
  const firstConcept = psychology ? 'Attention selects which incoming information receives deeper processing; focused attention supports stronger encoding.' : `Start by defining the core terms in ${topic}, then identify how they relate to one another in ${course}.`
  const secondConcept = psychology ? 'Working memory keeps a limited amount of information available for active thought. Grouping related ideas and reducing distractions can make that capacity more useful.' : `Organize the lecture into a small set of ideas. For each one, record its purpose, the conditions where it applies, and one example from class.`
  const thirdConcept = psychology ? 'Long-term learning improves when ideas are retrieved from memory over spaced intervals and connected to prior knowledge.' : `Compare the main approaches discussed in ${topic}; note their assumptions, strengths, and the trade-offs that matter in practice.`
  const answer = psychology ? 'Attention helps information get encoded, while spaced retrieval and meaningful connections support durable learning.' : `Use the lecture title and subject as a study cue: explain the main idea of ${topic} in your own words, then support it with an example.`
  const transcriptText = [
    `Today we are using ${topic} as a guide to the key ideas in ${course}.`,
    firstConcept,
    secondConcept,
    thirdConcept,
    'Pause here and summarize the main idea without looking at the notes.',
    'This is simulated study content generated from the title and subject; the uploaded audio has not been transcribed.',
  ]
  const transcript = transcriptText.map((text, index) => ({ start: index * 72, end: index * 72 + 48, text, emphasis: index === 2 || index === 4 }))
  return {
    notes: `# ${topic}

[0 min] This simulated study draft is organized around **${topic}** in ${course}. It is based on the lecture title and subject only, not on the uploaded recording.

## Core ideas

[6 min] ${firstConcept}

[12 min] ${secondConcept}

## Applying the ideas

[18 min] ${thirdConcept}

> (STRESSED) Check these general study prompts against the original recording before relying on them.

## Review

Use active recall: close the notes, explain the central idea in your own words, then reopen them to check what you missed.`,
    questions: [
      { type: 'short', question: `What is the central idea of ${topic}?`, answer, source_time: 72 },
      { type: 'explain', question: `Explain how the key ideas in ${topic} connect.`, answer: `${firstConcept} ${secondConcept}`, source_time: 360 },
      { type: 'compare', question: `What should you compare when reviewing ${topic}?`, answer: thirdConcept, source_time: 1080 },
      { type: 'short', question: `How can you check your understanding of ${topic}?`, answer: 'Use active recall: explain the idea without looking, then compare your explanation with the notes and correct any gaps.', source_time: 1440 },
    ],
    transcript,
    transcript_raw: transcript.map((segment, index) => ({ ...segment, text: index === 1 || index === 3 ? `Um, ${segment.text}` : segment.text })),
  }
}

let lectures: Lecture[] = summaries.map((summary) => {
  if (summary.id === detailedLecture.id) return detailedLecture
  const status = summary.id === 'demo-psychology' ? 'done' : summary.status
  const result = createDemoResult(summary.title, summary.subject)
  return {
    ...summary,
    status,
    stage: status === 'done' ? 'done' : status === 'failed' ? 'failed' : status === 'queued' ? 'queued' : 'transcribing',
    progress: status === 'done' ? 1 : status === 'failed' ? 0.42 : status === 'queued' ? 0 : 0.36,
    error: status === 'failed' ? 'The simulated lecture could not be processed. You can retry it.' : null,
    notes: status === 'done' ? result.notes : '',
    questions: status === 'done' ? result.questions : [],
    transcript: status === 'done' ? result.transcript : [],
    transcript_raw: status === 'done' ? result.transcript_raw : [],
  }
})

const stageOrder: Stage[] = ['checking', 'transcribing', 'cleaning', 'writing_notes', 'making_questions', 'done']
const processingTimers = new Map<string, ReturnType<typeof setInterval>>()

export function mockHealth(): Health {
  return { ok: true, ollama_running: true, model_available: true, whisper_model: 'base', ollama_model: 'llama3.2', message: 'Mock mode is active. No backend connection is being checked.' }
}

export function listMockLectures(query = '') {
  const normalized = query.trim().toLocaleLowerCase()
  return lectures
    .filter((lecture) => !normalized || `${lecture.title} ${lecture.subject}`.toLocaleLowerCase().includes(normalized))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(({ id, title, subject, created_at, duration, language, status }) => ({ id, title, subject, created_at, duration, language, status }))
}

export function getMockLecture(id: string) {
  return lectures.find((lecture) => lecture.id === id) ?? null
}

export function getMockStatus(id: string) {
  const lecture = getMockLecture(id)
  if (!lecture) return null
  return { status: lecture.status, stage: lecture.stage, progress: lecture.progress, error: lecture.error }
}

export function createMockLecture(input: { title: string; subject: string; language: string; duration: number }) {
  const id = `mock-${crypto.randomUUID()}`
  const lecture: Lecture = {
    id,
    title: input.title || 'Untitled lecture',
    subject: input.subject || 'Unsorted',
    created_at: new Date().toISOString(),
    duration: input.duration,
    language: input.language === 'kn' ? 'Kannada' : input.language === 'en' ? 'English' : 'Auto-detected',
    status: 'running',
    stage: 'checking',
    progress: 0.03,
    error: null,
    notes: '',
    questions: [],
    transcript: [],
    transcript_raw: [],
  }
  lectures = [lecture, ...lectures]
  let step = 0
  const timer = setInterval(() => {
    step += 1
    const current = lectures.find((item) => item.id === id)
    if (!current || step >= stageOrder.length) {
      clearInterval(timer)
      processingTimers.delete(id)
      if (current) Object.assign(current, { status: 'done', stage: 'done', progress: 1, ...createDemoResult(current.title, current.subject) })
      return
    }
    current.stage = stageOrder[step]
    current.progress = Math.min(0.96, (step + 1) / stageOrder.length)
  }, 4000)
  processingTimers.set(id, timer)
  return lecture
}

export function deleteMockLecture(id: string) {
  const lecture = getMockLecture(id)
  if (lecture?.status === 'running' || lecture?.status === 'queued') {
    throw new Error('A lecture that is currently processing cannot be deleted.')
  }
  lectures = lectures.filter((item) => item.id !== id)
}

export function retryMockLecture(id: string) {
  const lecture = getMockLecture(id)
  if (!lecture) throw new Error('Lecture not found.')
  if (lecture.status !== 'failed') throw new Error('Only a failed lecture can be retried.')
  lecture.status = 'running'
  lecture.stage = 'checking'
  lecture.progress = 0.03
  lecture.error = null
  lecture.notes = ''
  lecture.questions = []
  lecture.transcript = []
  lecture.transcript_raw = []
  let step = 0
  const timer = setInterval(() => {
    step += 1
    const current = getMockLecture(id)
    if (!current || step >= stageOrder.length) {
      clearInterval(timer)
      processingTimers.delete(id)
      if (current) Object.assign(current, { status: 'done', stage: 'done', progress: 1, ...createDemoResult(current.title, current.subject) })
      return
    }
    current.stage = stageOrder[step]
    current.progress = Math.min(0.96, (step + 1) / stageOrder.length)
  }, 4000)
  processingTimers.set(id, timer)
  return lecture
}
