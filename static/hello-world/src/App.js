import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import { SAMPLE_SOP_COURSE } from './engine/sampleSopCourse';
import { QuestPlayer } from './engine/QuestPlayer';

function App() {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [activeCourse, setActiveCourse] = useState(null);
  const [lastRecord, setLastRecord] = useState(null);

  useEffect(() => {
    invoke('getPageContext')
      .then((res) => {
        setResult(res);
        setLoading(false);
      })
      .catch((err) => {
        setResult({ ok: false, error: err.message });
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <div style={{ padding: 20, fontFamily: 'sans-serif' }}>Analyzing Confluence page...</div>;
  }

  if (activeCourse) {
    return (
      <QuestPlayer
        course={activeCourse}
        onExit={() => setActiveCourse(null)}
        onCompleteRecord={(record) => setLastRecord(record)}
      />
    );
  }

  if (!result || !result.ok) {
    return (
      <div style={{ padding: 20, fontFamily: 'sans-serif', color: '#bf2600' }}>
        <h3>Unable to read page</h3>
        <p>{result?.error || 'Unknown error'}</p>
      </div>
    );
  }

  const { title, version, wordCount, headingCount, readinessState, statusMessage, sections } = result.data;

  const badgeColors = {
    EMPTY: { bg: '#ffebe6', text: '#bf2600' },
    OUTLINE_ONLY: { bg: '#fffae6', text: '#ff8b00' },
    READY: { bg: '#e3fcef', text: '#006644' },
  };

  const badge = badgeColors[readinessState] || badgeColors.READY;

  return (
    <div style={{ padding: 24, fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif', maxWidth: 640 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <span style={{
          padding: '4px 10px',
          borderRadius: 12,
          fontSize: 12,
          fontWeight: 700,
          backgroundColor: badge.bg,
          color: badge.text,
        }}>
          {readinessState} (v{version})
        </span>
      </div>

      {lastRecord && (
        <div style={{
          padding: '10px 14px',
          marginBottom: 14,
          borderRadius: 6,
          background: lastRecord.isMastered ? '#e3fcef' : '#fffae6',
          fontSize: 13,
          fontWeight: 600,
          color: '#172b4d',
        }}>
          Last Session Score: {lastRecord.understandingScore}% ({lastRecord.isMastered ? 'Mastered' : 'Needs Refresher'})
        </div>
      )}

      <p style={{ color: '#42526e', lineHeight: 1.5 }}>{statusMessage}</p>

      <div style={{ display: 'flex', gap: 16, margin: '16px 0', fontSize: 13, color: '#5e6c84' }}>
        <span><strong>Words:</strong> {wordCount}</span>
        <span><strong>Headings:</strong> {headingCount}</span>
        <span><strong>Sections:</strong> {sections.length}</span>
      </div>

      {sections.length > 0 && (
        <div style={{ background: '#f4f5f7', padding: 12, borderRadius: 6, marginTop: 12 }}>
          <strong style={{ fontSize: 13 }}>Detected Sections:</strong>
          <ul style={{ margin: '8px 0 0 18px', padding: 0, fontSize: 13 }}>
            {sections.map((sec, idx) => (
              <li key={idx} style={{ marginBottom: 4 }}>
                {sec.heading} <span style={{ color: '#6b778c' }}>({sec.paragraphs.length} blocks)</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
        <button
          style={{
            padding: '10px 16px',
            background: '#0052cc',
            color: '#fff',
            border: 'none',
            borderRadius: 4,
            fontWeight: 600,
            cursor: 'pointer',
          }}
          onClick={() => setActiveCourse(SAMPLE_SOP_COURSE)}
        >
          {readinessState === 'EMPTY' ? 'Load Sample SOP Demo' : 'Preview Sample SOP Quest'}
        </button>
      </div>
    </div>
  );
}

export default App;
