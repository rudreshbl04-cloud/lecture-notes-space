import type {
  CreateLectureInput,
  Health,
  Lecture,
  LectureSummary,
  Status,
  UpdateLectureInput,
  UploadProgress,
} from './types'
import {
  createMockLecture,
  deleteMockLecture,
  getMockLecture,
  getMockStatus,
  listMockLectures,
  mockHealth,
  retryMockLecture,
  updateMockLecture,
} from './mock'

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '')
export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true'

export class ApiError extends Error {
  status: number
  detail: string
  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.')
  }
  if (!response.ok) {
    let detail = `Request failed with status ${response.status}.`
    try {
      const body: unknown = await response.json()
      if (typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string') {
        detail = body.detail
      }
    } catch {
      // Keep HTTP status fallback when response is not JSON.
    }
    throw new ApiError(response.status, detail)
  }
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError(response.status, 'The server returned an unreadable response.')
  }
}

function validateProgress(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new ApiError(502, 'The server returned progress outside the expected 0 to 1 range.')
  }
  return value
}

function validateLecture(lecture: Lecture) {
  validateProgress(lecture.progress)
  return lecture
}

function validateStatus(status: Status) {
  validateProgress(status.progress)
  return status
}

function putFileWithProgress(url: string, file: File, onProgress?: UploadProgress, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.min(92, Math.round((event.loaded / event.total) * 90)))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve()
        return
      }
      reject(new ApiError(xhr.status, `Direct storage upload failed with status ${xhr.status}.`))
    }
    xhr.onerror = () => reject(new ApiError(0, 'Could not upload audio to storage.'))
    xhr.onabort = () => reject(new DOMException('Upload cancelled.', 'AbortError'))
    if (signal) {
      if (signal.aborted) {
        xhr.abort()
        return
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true })
    }
    xhr.send(file)
  })
}

function uploadWithProgress(input: CreateLectureInput, onProgress?: UploadProgress, signal?: AbortSignal): Promise<Lecture> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    if (input.file) form.append('file', input.file)
    form.append('title', input.title)
    form.append('subject', input.subject)
    form.append('language', input.language)
    form.append('vocab', input.vocab)
    if (input.duration) form.append('duration', String(input.duration))
    if (input.transcriptHint) form.append('transcriptHint', input.transcriptHint)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}/api/lectures`)
    xhr.responseType = 'text'
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onload = () => {
      let payload: unknown
      try {
        payload = JSON.parse(xhr.responseText) as unknown
      } catch {
        payload = null
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          onProgress?.(100)
          resolve(validateLecture(payload as Lecture))
        } catch (error) {
          reject(error)
        }
        return
      }
      const detail =
        typeof payload === 'object' && payload !== null && 'detail' in payload && typeof payload.detail === 'string'
          ? payload.detail
          : `Request failed with status ${xhr.status}.`
      reject(new ApiError(xhr.status, detail))
    }
    xhr.onerror = () => reject(new ApiError(0, 'Could not reach the server. Check your connection and try again.'))
    xhr.onabort = () => reject(new DOMException('Upload cancelled.', 'AbortError'))
    if (signal) {
      if (signal.aborted) {
        xhr.abort()
        return
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true })
    }
    xhr.send(form)
  })
}

export const api = {
  async health(signal?: AbortSignal): Promise<Health> {
    if (USE_MOCK) return mockHealth()
    return request<Health>('/api/health', { signal })
  },

  async listLectures(query = '', signal?: AbortSignal): Promise<LectureSummary[]> {
    if (USE_MOCK) return listMockLectures(query)
    return request<LectureSummary[]>(`/api/lectures?q=${encodeURIComponent(query)}`, { signal })
  },

  async getLecture(id: string, signal?: AbortSignal): Promise<Lecture> {
    if (USE_MOCK) {
      const lecture = getMockLecture(id)
      if (!lecture) throw new ApiError(404, 'Lecture not found.')
      return lecture
    }
    return validateLecture(await request<Lecture>(`/api/lectures/${encodeURIComponent(id)}`, { signal }))
  },

  async getStatus(id: string, signal?: AbortSignal): Promise<Status> {
    if (USE_MOCK) {
      const status = getMockStatus(id)
      if (!status) throw new ApiError(404, 'Lecture not found.')
      return status
    }
    return validateStatus(await request<Status>(`/api/lectures/${encodeURIComponent(id)}/status`, { signal }))
  },

  async createLecture(input: CreateLectureInput, onProgress?: UploadProgress, signal?: AbortSignal): Promise<Lecture> {
    if (USE_MOCK) {
      for (const percentage of [12, 34, 62, 88, 100]) {
        if (signal?.aborted) throw new DOMException('Upload cancelled.', 'AbortError')
        onProgress?.(percentage)
        await new Promise((resolve) => window.setTimeout(resolve, 75))
      }
      return createMockLecture({
        title: input.title,
        subject: input.subject,
        language: input.language,
        duration: input.duration || 300,
        vocab: input.vocab,
        transcriptHint: input.transcriptHint,
      })
    }

    // For large files on same-origin deployments, prefer presigned S3 upload when configured
    if (!API_BASE_URL && input.file && input.file.size > 3.8 * 1024 * 1024) {
      try {
        const presign = await request<{ available: boolean; url?: string; key?: string }>('/api/uploads/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: input.file.name, contentType: input.file.type }),
          signal,
        })
        if (presign.available && presign.url && presign.key) {
          await putFileWithProgress(presign.url, input.file, onProgress, signal)
          onProgress?.(96)
          const created = await request<Lecture>('/api/lectures', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: input.title,
              subject: input.subject,
              language: input.language,
              vocab: input.vocab,
              duration: input.duration,
              transcriptHint: input.transcriptHint,
              audioKey: presign.key,
              fileName: input.file.name,
              mimeType: input.file.type,
            }),
            signal,
          })
          onProgress?.(100)
          return validateLecture(created)
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err
        // Fall back to standard multipart upload when S3 presign is unavailable
      }
    }

    return uploadWithProgress(input, onProgress, signal)
  },

  async processLecture(id: string, signal?: AbortSignal): Promise<Lecture> {
    if (USE_MOCK) {
      const lecture = getMockLecture(id)
      if (!lecture) throw new ApiError(404, 'Lecture not found.')
      return lecture
    }
    return validateLecture(
      await request<Lecture>(`/api/lectures/${encodeURIComponent(id)}/process`, { method: 'POST', signal }),
    )
  },

  async updateLecture(id: string, patch: UpdateLectureInput, signal?: AbortSignal): Promise<Lecture> {
    if (USE_MOCK) return updateMockLecture(id, patch)
    return validateLecture(
      await request<Lecture>(`/api/lectures/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
        signal,
      }),
    )
  },

  async cloneLecture(id: string, signal?: AbortSignal): Promise<Lecture> {
    return validateLecture(
      await request<Lecture>(`/api/lectures/${encodeURIComponent(id)}/clone`, {
        method: 'POST',
        signal,
      }),
    )
  },

  async retryLecture(id: string, signal?: AbortSignal): Promise<Lecture> {
    if (USE_MOCK) return retryMockLecture(id)
    return request<Lecture>(`/api/lectures/${encodeURIComponent(id)}/retry`, { method: 'POST', signal })
  },

  async deleteLecture(id: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      deleteMockLecture(id)
      return
    }
    await request<unknown>(`/api/lectures/${encodeURIComponent(id)}`, { method: 'DELETE', signal })
  },

  async downloadPdf(id: string, title: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      throw new ApiError(501, 'PDF export requires backend mode. Disable mock mode to download PDFs.')
    }
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}/api/lectures/${encodeURIComponent(id)}/pdf`, { signal })
    } catch {
      throw new ApiError(0, 'Could not download the PDF. Check your connection and try again.')
    }
    if (!response.ok) {
      let detail = `PDF download failed with status ${response.status}.`
      try {
        const body: unknown = await response.json()
        if (typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string') {
          detail = body.detail
        }
      } catch {
        // Keep HTTP status fallback.
      }
      throw new ApiError(response.status, detail)
    }
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = `${title.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'lecture-notes'}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(objectUrl)
  },
}
