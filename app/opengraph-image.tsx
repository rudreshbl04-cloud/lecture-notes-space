import { ImageResponse } from 'next/og'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 84px',
          background: '#FAF9F7',
          color: '#121214',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: '#1F2A5A',
              color: '#FAF9F7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            L
          </div>
          <div style={{ display: 'flex', fontSize: 26, fontWeight: 700, letterSpacing: '-0.03em' }}>
            <span>lecture</span>
            <span style={{ color: '#6B6B72', fontWeight: 400, marginLeft: 3, marginRight: 3 }}>to</span>
            <span>notes</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 78, lineHeight: 1.02, letterSpacing: '-0.04em', fontWeight: 400 }}>
            <span>Lectures, into&nbsp;</span>
            <span style={{ color: '#1F2A5A', fontStyle: 'italic' }}>notes.</span>
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: '#6B6B72', maxWidth: 880, lineHeight: 1.4 }}>
            Structured study notes, active-recall flashcards, searchable transcripts, and PDF handouts from classroom recordings.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 28, fontSize: 20, color: '#6B6B72' }}>
          <span>Timestamped Sections</span>
          <span>·</span>
          <span>Study Mode</span>
          <span>·</span>
          <span>English &amp; Kannada</span>
          <span>·</span>
          <span>PDF &amp; Markdown Export</span>
        </div>
      </div>
    ),
    size,
  )
}
