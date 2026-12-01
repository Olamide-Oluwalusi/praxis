import React, { useState, useEffect, useRef } from 'react';
import { evaluateCardSubmission, computeLearningRecord } from './scoringEngine';

class PlayerErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorMsg: '' };
    }
    static getDerivedStateFromError(error) {
        return { hasError: true, errorMsg: error?.message || 'Unexpected player error' };
    }
    render() {
        if (this.state.hasError) {
            return (
                <div style={{ padding: 16, fontFamily: 'sans-serif', color: '#bf2600' }}>
                    <h4>Player encountered an issue</h4>
                    <p style={{ fontSize: 13 }}>{this.state.errorMsg}</p>
                    <button onClick={this.props.onReset} style={secondaryBtnStyle}>
                        Reset Quest
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}

// export function QuestPlayer({ course, onExit, onCompleteRecord }) {
//     return (
//         <PlayerErrorBoundary onReset={onExit}>
//             <QuestPlayerInner
//                 course={course}
//                 onExit={onExit}
//                 onCompleteRecord={onCompleteRecord}
//             />
//         </PlayerErrorBoundary>
//     );
// }

export function QuestPlayer({ course, isModal = false, onExit, onCompleteRecord }) {
    return (
        <PlayerErrorBoundary onReset={onExit}>
            <QuestPlayerInner
                course={course}
                isModal={isModal}
                onExit={onExit}
                onCompleteRecord={onCompleteRecord}
            />
        </PlayerErrorBoundary>
    );
}


function shuffleItems(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.length > 1 && copy.every((item, idx) => item.id === items[idx].id)) {
        [copy[0], copy[1]] = [copy[1], copy[0]];
    }
    return copy;
}

// function QuestPlayerInner({ course, onExit, onCompleteRecord }) {
function QuestPlayerInner({ course, isModal, onExit, onCompleteRecord }) {

    const allCards = (course?.levels || []).flatMap((level) =>
        (level?.cards || []).map((card) => ({
            ...card,
            levelTitle: level.title || 'Quest',
        }))
    );

    const [currentIndex, setCurrentIndex] = useState(0);
    const [resultsMap, setResultsMap] = useState({});
    const [selectedQuizOption, setSelectedQuizOption] = useState(null);
    const [selectedScenarioChoice, setSelectedScenarioChoice] = useState(null);
    const [orderedItems, setOrderedItems] = useState([]);
    const [activePointerIdx, setActivePointerIdx] = useState(null);
    const [showHint, setShowHint] = useState(false);
    const [retryCounts, setRetryCounts] = useState({});
    const [currentEvaluation, setCurrentEvaluation] = useState(null);
    const [finishedRecord, setFinishedRecord] = useState(null);

    const listRef = useRef(null);
    const card = allCards[currentIndex];
    const cardId = card?.id;

    useEffect(() => {
        const currentCard = allCards.find((c) => c.id === cardId);
        if (currentCard && currentCard.type === 'DRAG_DROP') {
            setOrderedItems(shuffleItems(currentCard.items || []));
        }
    }, [cardId]);

    if (!card) {
        return (
            <div style={{ padding: 16, fontFamily: 'sans-serif' }}>
                <p>No playable cards found in this quest.</p>
                <button onClick={onExit} style={secondaryBtnStyle}>Back</button>
            </div>
        );
    }

    const progressPct = Math.round(
        ((currentIndex + (currentEvaluation ? 1 : 0)) / allCards.length) * 100
    );

    const resetCardInputs = () => {
        setSelectedQuizOption(null);
        setSelectedScenarioChoice(null);
        setActivePointerIdx(null);
        setShowHint(false);
        setCurrentEvaluation(null);
    };

    const moveItem = (fromIdx, toIdx) => {
        if (currentEvaluation) return;
        setOrderedItems((prev) => {
            if (toIdx < 0 || toIdx >= prev.length || fromIdx === toIdx) return prev;
            const updated = [...prev];
            const [moved] = updated.splice(fromIdx, 1);
            updated.splice(toIdx, 0, moved);
            return updated;
        });
    };

    const handlePointerMove = (e) => {
        if (activePointerIdx === null || currentEvaluation || !listRef.current) return;
        const rows = Array.from(listRef.current.children);
        for (let i = 0; i < rows.length; i++) {
            const rect = rows[i].getBoundingClientRect();
            const midY = rect.top + rect.height / 2;
            if (e.clientY < midY && i < activePointerIdx) {
                moveItem(activePointerIdx, i);
                setActivePointerIdx(i);
                break;
            }
            if (e.clientY > midY && i > activePointerIdx) {
                moveItem(activePointerIdx, i);
                setActivePointerIdx(i);
                break;
            }
        }
    };

    const handlePointerUp = () => {
        if (activePointerIdx !== null) {
            setActivePointerIdx(null);
        }
    };

    const handleSubmitCard = () => {
        let submission = null;
        if (card.type === 'POPUP_QUIZ') submission = selectedQuizOption;
        if (card.type === 'SCENARIO_DECISION') submission = selectedScenarioChoice;
        if (card.type === 'DRAG_DROP') {
            const assignments = {};
            const buckets = card.buckets || [];
            orderedItems.forEach((item, idx) => {
                if (buckets[idx]) {
                    assignments[item.id] = buckets[idx].id;
                }
            });
            submission = assignments;
        }

        const evalResult = evaluateCardSubmission(card, submission, {
            usedHint: showHint,
            retryCount: retryCounts[card.id] || 0,
        });

        setCurrentEvaluation(evalResult);
        setResultsMap((previous) => ({
            ...previous,
            [card.id]: evalResult,
        }));
    };

    const handleRetryCard = () => {
        setRetryCounts((previous) => ({
            ...previous,
            [card.id]: (previous[card.id] || 0) + 1,
        }));
        setCurrentEvaluation(null);
    };

    const handleNext = () => {
        const updatedMap = { ...resultsMap };
        if (!updatedMap[card.id]) {
            updatedMap[card.id] = evaluateCardSubmission(card, null);
            setResultsMap(updatedMap);
        }

        if (currentIndex + 1 < allCards.length) {
            setCurrentIndex(currentIndex + 1);
            resetCardInputs();
            return;
        }

        const record = computeLearningRecord(course, updatedMap);
        setFinishedRecord(record);
        if (onCompleteRecord) {
            onCompleteRecord(record);
        }
    };

    const canSubmit = () => {
        if (card.type === 'EXPLANATION') return true;
        if (card.type === 'POPUP_QUIZ') return Boolean(selectedQuizOption);
        if (card.type === 'SCENARIO_DECISION') return Boolean(selectedScenarioChoice);
        if (card.type === 'DRAG_DROP') return orderedItems.length > 0;
        return false;
    };

    if (finishedRecord) {
        const {
            understandingScore,
            isMastered,
            minimumRequiredScore,
            competencyBreakdown,
        } = finishedRecord;

        return (
            // <div style={containerStyle}>
            <div style={isModal ? modalContainerStyle : containerStyle}
            >
                <div
                    style={{
                        padding: 14,
                        borderRadius: 8,
                        background: isMastered ? '#e3fcef' : '#fffae6',
                        border: `1px solid ${isMastered ? '#57d9a3' : '#ffc400'}`,
                        marginBottom: 12,
                    }}
                >
                    <div
                        style={{
                            fontSize: 11,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: isMastered ? '#006644' : '#ff8b00',
                        }}
                    >
                        {isMastered
                            ? 'SOP Mastered — Ready for Execution'
                            : 'Completed — Refresher Recommended'}
                    </div>

                    <div style={{ fontSize: 24, fontWeight: 800, margin: '4px 0', color: '#172b4d' }}>
                        Understanding Score: {understandingScore}%
                    </div>

                    <div style={{ fontSize: 12, color: '#42526e' }}>
                        Completion: <strong>100%</strong> • Mastery Threshold: <strong>{minimumRequiredScore}%</strong>
                    </div>
                </div>

                <h4 style={{ margin: '10px 0 6px', fontSize: 13, color: '#172b4d' }}>Competency Breakdown</h4>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {Object.values(competencyBreakdown || {}).map((competency) => (
                        <div
                            key={competency.id}
                            style={{
                                padding: 10,
                                borderRadius: 6,
                                background: '#f4f5f7',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8,
                            }}
                        >
                            <div>
                                <div style={{ fontWeight: 600, fontSize: 13 }}>{competency.title}</div>
                                <div style={{ fontSize: 11, color: '#5e6c84' }}>
                                    {competency.needsRefresher ? 'Flagged for targeted refresher' : 'Verified comprehension'}
                                </div>
                            </div>

                            <span
                                style={{
                                    padding: '3px 8px',
                                    borderRadius: 12,
                                    fontWeight: 700,
                                    fontSize: 11,
                                    background: competency.needsRefresher ? '#ffebe6' : '#e3fcef',
                                    color: competency.needsRefresher ? '#bf2600' : '#006644',
                                }}
                            >
                                {Math.round(competency.masteryRatio * 100)}%
                            </span>
                        </div>
                    ))}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button
                        onClick={() => {
                            setCurrentIndex(0);
                            setResultsMap({});
                            setRetryCounts({});
                            setFinishedRecord(null);
                            resetCardInputs();
                        }}
                        style={secondaryBtnStyle}
                    >
                        Replay Quest
                    </button>

                    <button onClick={onExit} style={primaryBtnStyle}>
                        Back to Overview
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            // style={containerStyle}
            style={isModal ? modalContainerStyle : containerStyle}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#0052cc' }}>{card.levelTitle}</span>
                <span style={{ fontSize: 11, color: '#5e6c84' }}>
                    {currentIndex + 1}/{allCards.length} • {(card.difficulty || 'applied').toUpperCase()}
                </span>
            </div>

            <div style={{ height: 5, background: '#ebecf0', borderRadius: 4, overflow: 'hidden', marginBottom: 10 }}>
                <div
                    style={{
                        width: `${progressPct}%`,
                        height: '100%',
                        background: '#0052cc',
                        transition: 'width 0.25s',
                    }}
                />
            </div>

            {card.sourceRef?.sectionAnchor && (
                <div style={{ fontSize: 11, color: '#5e6c84', marginBottom: 8 }}>
                    Source: <strong>{card.sourceRef.sectionAnchor}</strong>
                </div>
            )}

            {card.type === 'EXPLANATION' && (
                <div>
                    <h3 style={{ margin: '0 0 8px', color: '#172b4d', fontSize: 16 }}>{card.title}</h3>
                    <p style={{ lineHeight: 1.45, color: '#172b4d', fontSize: 13, margin: '0 0 10px' }}>{card.bodyMarkdown}</p>
                    <div style={{ background: '#f4f5f7', padding: 10, borderRadius: 6, margin: '8px 0' }}>
                        <strong style={{ fontSize: 12 }}>Key Rules:</strong>
                        <ul style={{ margin: '6px 0 0 16px', padding: 0, fontSize: 12, lineHeight: 1.45 }}>
                            {(card.keyTakeaways || []).map((item, index) => (
                                <li key={index} style={{ marginBottom: 4 }}>{item}</li>
                            ))}
                        </ul>
                    </div>
                    {card.callout && (
                        <div style={{ padding: 8, borderLeft: '4px solid #ff8b00', background: '#fffae6', fontSize: 12 }}>
                            <strong>Important:</strong> {card.callout.text}
                        </div>
                    )}
                </div>
            )}

            {card.type === 'POPUP_QUIZ' && (
                <div>
                    <h3 style={{ margin: '0 0 10px', fontSize: 14, color: '#172b4d', lineHeight: 1.4 }}>{card.prompt}</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {(card.options || []).map((option) => {
                            const isSelected = selectedQuizOption === option.id;
                            return (
                                <div
                                    key={option.id}
                                    onClick={() => !currentEvaluation && setSelectedQuizOption(option.id)}
                                    style={{
                                        padding: 10,
                                        borderRadius: 6,
                                        border: `2px solid ${isSelected ? '#0052cc' : '#dfe1e6'}`,
                                        background: isSelected ? '#deebff' : '#fff',
                                        cursor: currentEvaluation ? 'default' : 'pointer',
                                        fontSize: 13,
                                        lineHeight: 1.35,
                                    }}
                                >
                                    {option.text}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {card.type === 'DRAG_DROP' && (
                <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 14, color: '#172b4d', lineHeight: 1.35 }}>{card.prompt}</h3>
                    <div style={{ fontSize: 11, color: '#5e6c84', marginBottom: 8 }}>
                        Hold & drag rows (or tap ▲/▼) to order from Step 1 (top) to Step {orderedItems.length} (bottom):
                    </div>

                    <div ref={listRef} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {orderedItems.map((item, idx) => {
                            const expectedBucketId = card.buckets?.[idx]?.id;
                            const isItemCorrect = item.correctBucketId === expectedBucketId;
                            const isDragging = activePointerIdx === idx;

                            return (
                                <div
                                    key={item.id}
                                    onPointerDown={(e) => {
                                        if (currentEvaluation || e.target.tagName === 'BUTTON') return;
                                        setActivePointerIdx(idx);
                                    }}
                                    style={{
                                        padding: '8px 10px',
                                        borderRadius: 6,
                                        background: currentEvaluation
                                            ? isItemCorrect ? '#e3fcef' : '#ffebe6'
                                            : isDragging ? '#deebff' : '#f4f5f7',
                                        border: isDragging
                                            ? '2px solid #0052cc'
                                            : currentEvaluation
                                                ? `1px solid ${isItemCorrect ? '#57d9a3' : '#ff8f73'}`
                                                : '1px solid #dfe1e6',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        cursor: currentEvaluation ? 'default' : isDragging ? 'grabbing' : 'grab',
                                        userSelect: 'none',
                                        touchAction: 'none',
                                    }}
                                >
                                    <span style={{
                                        minWidth: 22,
                                        height: 22,
                                        borderRadius: '50%',
                                        background: currentEvaluation
                                            ? (isItemCorrect ? '#006644' : '#bf2600')
                                            : '#0052cc',
                                        color: '#fff',
                                        fontSize: 11,
                                        fontWeight: 700,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}>
                                        {currentEvaluation ? (isItemCorrect ? '✓' : '✗') : idx + 1}
                                    </span>

                                    <span style={{ fontSize: 12, flex: 1, lineHeight: 1.35, color: '#172b4d' }}>
                                        {item.text}
                                    </span>

                                    {!currentEvaluation && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() => moveItem(idx, idx - 1)}
                                                style={{ ...arrowBtnStyle, opacity: idx === 0 ? 0.3 : 1 }}
                                                title="Move up"
                                            >
                                                ▲
                                            </button>
                                            <button
                                                type="button"
                                                disabled={idx === orderedItems.length - 1}
                                                onClick={() => moveItem(idx, idx + 1)}
                                                style={{ ...arrowBtnStyle, opacity: idx === orderedItems.length - 1 ? 0.3 : 1 }}
                                                title="Move down"
                                            >
                                                ▼
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {card.type === 'SCENARIO_DECISION' && (
                <div>
                    <div
                        style={{
                            padding: 10,
                            borderRadius: 6,
                            background: '#eae6ff',
                            borderLeft: '4px solid #5243aa',
                            fontSize: 12,
                            marginBottom: 8,
                            lineHeight: 1.4,
                        }}
                    >
                        <strong>Scenario:</strong> {card.contextSetup}
                    </div>

                    <h3 style={{ margin: '0 0 8px', fontSize: 14, color: '#172b4d' }}>{card.question}</h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {(card.choices || []).map((choice) => {
                            const isSelected = selectedScenarioChoice === choice.id;
                            return (
                                <div
                                    key={choice.id}
                                    onClick={() => !currentEvaluation && setSelectedScenarioChoice(choice.id)}
                                    style={{
                                        padding: 9,
                                        borderRadius: 6,
                                        border: `2px solid ${isSelected ? '#0052cc' : '#dfe1e6'}`,
                                        background: isSelected ? '#deebff' : '#fff',
                                        cursor: currentEvaluation ? 'default' : 'pointer',
                                        fontSize: 12,
                                        lineHeight: 1.35,
                                    }}
                                >
                                    {choice.actionText}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {card.hint && !currentEvaluation && (
                <div style={{ marginTop: 8 }}>
                    {!showHint ? (
                        <button onClick={() => setShowHint(true)} style={linkBtnStyle}>
                            Need a hint? (-{Math.round((card.assessment?.hintPenalty || 0) * 100)}% point penalty)
                        </button>
                    ) : (
                        <div style={{ padding: 8, background: '#fffae6', borderRadius: 6, fontSize: 12 }}>
                            <strong>Hint:</strong> {card.hint}
                        </div>
                    )}
                </div>
            )}

            {currentEvaluation && (
                <div
                    style={{
                        marginTop: 10,
                        padding: 10,
                        borderRadius: 6,
                        background: currentEvaluation.passed ? '#e3fcef' : '#ffebe6',
                        border: `1px solid ${currentEvaluation.passed ? '#57d9a3' : '#ff8f73'}`,
                        fontSize: 12,
                    }}
                >
                    <div
                        style={{
                            fontWeight: 700,
                            marginBottom: 3,
                            color: currentEvaluation.passed ? '#006644' : '#bf2600',
                        }}
                    >
                        {currentEvaluation.passed
                            ? `Passed! (+${currentEvaluation.earnedPoints} / ${currentEvaluation.maxPoints} pts)`
                            : `Needs Review (+${currentEvaluation.earnedPoints} / ${currentEvaluation.maxPoints} pts)`}
                    </div>

                    <div>{currentEvaluation.feedback}</div>

                    {!currentEvaluation.passed && card.remediation?.explanation && (
                        <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid rgba(0,0,0,0.1)' }}>
                            <strong>SOP Rule:</strong> {card.remediation.explanation}
                        </div>
                    )}
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, paddingTop: 8, borderTop: '1px solid #ebecf0' }}>
                <button onClick={onExit} style={secondaryBtnStyle}>Exit</button>

                <div style={{ display: 'flex', gap: 6 }}>
                    {card.type !== 'EXPLANATION' && !currentEvaluation && (
                        <button
                            disabled={!canSubmit()}
                            onClick={handleSubmitCard}
                            style={{ ...primaryBtnStyle, opacity: canSubmit() ? 1 : 0.5 }}
                        >
                            Submit Answer
                        </button>
                    )}

                    {currentEvaluation && !currentEvaluation.passed && (
                        <button onClick={handleRetryCard} style={secondaryBtnStyle}>
                            Retry (-25%)
                        </button>
                    )}

                    {(card.type === 'EXPLANATION' || currentEvaluation) && (
                        <button onClick={handleNext} style={primaryBtnStyle}>
                            {currentIndex + 1 < allCards.length ? 'Next →' : 'Finish & Score'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

const containerStyle = {
    padding: 14,
    fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
    maxWidth: 660,
    height: 440,
    overflowY: 'auto',
    boxSizing: 'border-box',
};

const primaryBtnStyle = {
    padding: '7px 14px',
    background: '#0052cc',
    color: '#fff',
    border: 'none',
    borderRadius: 4,
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 12,
};

const secondaryBtnStyle = {
    padding: '7px 12px',
    background: '#f4f5f7',
    color: '#42526e',
    border: 'none',
    borderRadius: 4,
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 12,
};

const linkBtnStyle = {
    background: 'none',
    border: 'none',
    color: '#0052cc',
    padding: 0,
    fontSize: 11,
    cursor: 'pointer',
    textDecoration: 'underline',
};

const arrowBtnStyle = {
    background: '#fff',
    border: '1px solid #c1c7d0',
    borderRadius: 3,
    fontSize: 9,
    padding: '1px 5px',
    cursor: 'pointer',
    lineHeight: 1.2,
};

const modalContainerStyle = {
    padding: '24px 32px',
    fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
    maxWidth: 780,
    margin: '0 auto',
    boxSizing: 'border-box',
};
