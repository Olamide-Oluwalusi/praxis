import React, { useEffect, useState, useCallback } from 'react';
import { invoke, Modal, view } from '@forge/bridge';
import { SAMPLE_SOP_COURSE } from './engine/sampleSopCourse';
import { QuestPlayer } from './engine/QuestPlayer';

function App() {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [jiraSummary, setJiraSummary] = useState(null);
  const [modalCourse, setModalCourse] = useState(null);
  const [modalPageMeta, setModalPageMeta] = useState(null);
  const [inlineCourse, setInlineCourse] = useState(null);
  const [lastRecord, setLastRecord] = useState(null);
  const [isStaleVersion, setIsStaleVersion] = useState(false);
  const [savingStatus, setSavingStatus] = useState(null);
  const [generating, setGenerating] = useState(false);

  const loadPageContext = useCallback(async () => {
    try {
      const res = await invoke('getPageContext');
      setResult(res);
      if (res?.ok && res.data?.savedRecord) {
        setLastRecord(res.data.savedRecord);
        setIsStaleVersion(Boolean(res.data.isStaleVersion));
      }
    } catch (err) {
      setResult({ ok: false, error: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function init() {
      try {
        const ctx = await view.getContext();
        const modalPayload = ctx?.extension?.modal;

        if (modalPayload && modalPayload.course) {
          if (isMounted) {
            setModalCourse(modalPayload.course);
            setModalPageMeta(modalPayload.pageMeta || {});
            setLoading(false);
          }
          return;
        }

        if (ctx?.extension?.issue) {
          const jiraRes = await invoke('getJiraReadinessSummary');
          if (isMounted) {
            setJiraSummary(jiraRes);
            setLoading(false);
          }
          return;
        }

      } catch (e) {
        // Fallback to standard page context
      }

      if (isMounted) {
        await loadPageContext();
      }
    }

    init();
    return () => {
      isMounted = false;
    };
  }, [loadPageContext]);

  const handleCompleteRecord = async (record) => {
    setLastRecord(record);
    setSavingStatus('saving');

    try {
      const pageData = modalPageMeta || result?.data || {};
      const saveRes = await invoke('saveLearningRecord', {
        pageId: pageData.pageId || record.sourceDocumentId,
        record,
        pageTitle: pageData.title,
        pageVersion: pageData.version,
      });

      if (saveRes?.ok) {
        setLastRecord(saveRes.record);
        setIsStaleVersion(false);
        setSavingStatus('saved');
      } else {
        setSavingStatus('error');
      }
    } catch (err) {
      setSavingStatus('error');
    }
  };

  const handleLaunchQuest = async (courseToLaunch) => {
    const pageData = result?.data || {};
    try {
      const modal = new Modal({
        resource: 'main',
        size: 'large',
        context: {
          course: courseToLaunch,
          pageMeta: {
            pageId: pageData.pageId,
            title: pageData.title,
            version: pageData.version,
          },
        },
        onClose: () => {
          loadPageContext();
        },
      });
      await modal.open();
    } catch (err) {
      setInlineCourse(courseToLaunch);
    }
  };

  const handleGenerateAndLaunch = async (forceRegenerate = false) => {
    setGenerating(true);
    try {
      const genRes = await invoke('generateCourseForPage', { forceRegenerate });
      if (genRes?.ok && genRes.course) {
        await handleLaunchQuest(genRes.course);
      } else {
        alert(genRes?.error || 'Could not generate quest for this page.');
      }
    } catch (err) {
      alert(err.message || 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20, fontFamily: 'sans-serif' }}>Loading Praxis...</div>;
  }

  if (modalCourse) {
    return (
      <QuestPlayer
        course={modalCourse}
        isModal={true}
        onExit={() => view.close()}
        onCompleteRecord={handleCompleteRecord}
      />
    );
  }

  if (inlineCourse) {
    return (
      <QuestPlayer
        course={inlineCourse}
        isModal={false}
        onExit={() => setInlineCourse(null)}
        onCompleteRecord={handleCompleteRecord}
      />
    );
  }

  // MODE C: Jira Issue Readiness Panel
  if (jiraSummary) {
    if (!jiraSummary.ok) {
      return (
        <div style={{ padding: 16, fontFamily: 'sans-serif', color: '#bf2600', fontSize: 13 }}>
          {jiraSummary.error}
        </div>
      );
    }

    const { issueKey, totalCompleted, masteredCount, averageScore, entries } = jiraSummary.data;

    return (
      <div style={{ padding: 16, fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif', maxWidth: 680 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#0052cc', textTransform: 'uppercase' }}>
              Praxis Cross-Product Readiness • {issueKey}
            </div>
            <h3 style={{ margin: '2px 0 0', fontSize: 15, color: '#172b4d' }}>
              Verified Confluence SOP Mastery
            </h3>
          </div>
          {averageScore !== null && (
            <span style={{
              padding: '4px 10px',
              borderRadius: 12,
              fontSize: 12,
              fontWeight: 700,
              background: averageScore >= 80 ? '#e3fcef' : '#fffae6',
              color: averageScore >= 80 ? '#006644' : '#ff8b00',
            }}>
              Avg Score: {averageScore}% ({masteredCount}/{totalCompleted} Mastered)
            </span>
          )}
        </div>

        {entries.length === 0 ? (
          <p style={{ fontSize: 13, color: '#5e6c84', margin: '8px 0' }}>
            No Confluence SOP quests completed yet. Open any SOP in Confluence and click <strong>Practice with Praxis</strong> to verify readiness.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {entries.map((item) => (
              <div
                key={item.pageId}
                style={{
                  padding: '10px 12px',
                  borderRadius: 6,
                  background: '#f4f5f7',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13, color: '#172b4d' }}>
                    {item.pageTitle} <span style={{ fontWeight: 400, color: '#5e6c84' }}>(v{item.versionTested})</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#5e6c84', marginTop: 2 }}>
                    {item.weakCompetencies && item.weakCompetencies.length > 0
                      ? `Needs refresher: ${item.weakCompetencies.join(', ')}`
                      : 'All SOP competencies verified'}
                  </div>
                </div>

                <span style={{
                  padding: '3px 9px',
                  borderRadius: 12,
                  fontSize: 11,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  background: item.isMastered ? '#e3fcef' : '#ffebe6',
                  color: item.isMastered ? '#006644' : '#bf2600',
                }}>
                  {item.understandingScore}% {item.isMastered ? '• Mastered' : '• Refresher'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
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
    <div style={{ padding: 18, fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif', maxWidth: 640 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16, color: '#172b4d' }}>{title}</h3>
        <span style={{
          padding: '3px 8px',
          borderRadius: 12,
          fontSize: 11,
          fontWeight: 700,
          whiteSpace: 'nowrap',
          backgroundColor: badge.bg,
          color: badge.text,
        }}>
          {readinessState} (v{version})
        </span>
      </div>

      {lastRecord && (
        <div style={{
          padding: '10px 12px',
          marginBottom: 12,
          borderRadius: 6,
          background: lastRecord.isMastered ? '#e3fcef' : '#fffae6',
          border: `1px solid ${lastRecord.isMastered ? '#57d9a3' : '#ffc400'}`,
          fontSize: 12,
          color: '#172b4d',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>
              Understanding Score: {lastRecord.understandingScore}% ({lastRecord.isMastered ? 'Mastered' : 'Needs Refresher'})
            </strong>
            {savingStatus === 'saving' && <span style={{ fontSize: 11, color: '#5e6c84' }}>Saving...</span>}
            {savingStatus === 'saved' && <span style={{ fontSize: 11, color: '#006644' }}>✓ Saved</span>}
            {savingStatus === 'error' && <span style={{ fontSize: 11, color: '#bf2600' }}>Save failed</span>}
          </div>

          {isStaleVersion && (
            <div style={{ marginTop: 4, color: '#bf2600', fontWeight: 600, fontSize: 11 }}>
              ⚠ Page updated to v{version} since your last attempt (v{lastRecord.sourceDocumentVersion}). Retake recommended.
            </div>
          )}
        </div>
      )}

      <p style={{ color: '#42526e', lineHeight: 1.45, fontSize: 13, margin: '0 0 12px' }}>{statusMessage}</p>

      <div style={{ display: 'flex', gap: 14, margin: '12px 0', fontSize: 12, color: '#5e6c84' }}>
        <span><strong>Words:</strong> {wordCount}</span>
        <span><strong>Headings:</strong> {headingCount}</span>
        <span><strong>Sections:</strong> {sections.length}</span>
      </div>

      {sections.length > 0 && (
        <div style={{ background: '#f4f5f7', padding: 10, borderRadius: 6, marginTop: 10 }}>
          <strong style={{ fontSize: 12 }}>Detected Sections:</strong>
          <ul style={{ margin: '6px 0 0 16px', padding: 0, fontSize: 12 }}>
            {sections.map((sec, idx) => (
              <li key={idx} style={{ marginBottom: 3 }}>
                {sec.heading} <span style={{ color: '#6b778c' }}>({sec.paragraphs.length} blocks)</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        {readinessState !== 'EMPTY' ? (
          <>
            <button
              disabled={generating}
              style={{
                padding: '9px 14px',
                background: '#0052cc',
                color: '#fff',
                border: 'none',
                borderRadius: 4,
                fontWeight: 600,
                cursor: generating ? 'wait' : 'pointer',
                fontSize: 13,
                opacity: generating ? 0.7 : 1,
              }}
              onClick={() => handleGenerateAndLaunch(false)}
            >
              {generating
                ? 'Building Quest...'
                : lastRecord
                  ? 'Retake Page Quest'
                  : 'Start Quest from This Page'}
            </button>

            <button
              disabled={generating}
              style={{
                padding: '9px 12px',
                background: '#f4f5f7',
                color: '#42526e',
                border: 'none',
                borderRadius: 4,
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 12,
              }}
              onClick={() => handleGenerateAndLaunch(true)}
            >
              Regenerate
            </button>
          </>
        ) : (
          <button
            style={{
              padding: '9px 14px',
              background: '#0052cc',
              color: '#fff',
              border: 'none',
              borderRadius: 4,
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: 13,
            }}
            onClick={() => handleLaunchQuest(SAMPLE_SOP_COURSE)}
          >
            Load Sample SOP Demo
          </button>
        )}
      </div>
    </div>
  );
}

export default App;
