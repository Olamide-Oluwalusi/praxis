/**
 * Pure Deterministic Scoring & Mastery Engine
 * Evaluates user card attempts, applies hint/retry penalties, and computes
 * an Understanding Score (0-100%) distinct from simple completion.
 */

export function evaluateCardSubmission(card, submission, meta = { usedHint: false, retryCount: 0 }) {
    if (!card.assessment || !card.assessment.isGraded) {
        return {
            cardId: card.id,
            competencyId: card.competencyId,
            isGraded: false,
            rawRatio: 1,
            earnedPoints: 0,
            maxPoints: 0,
            passed: true,
            feedback: 'Briefing completed.',
        };
    }

    let rawRatio = 0;
    let feedback = '';

    if (card.type === 'POPUP_QUIZ') {
        const selectedIds = Array.isArray(submission) ? submission : [submission];
        const correctIds = card.options.filter((o) => o.isCorrect).map((o) => o.id);
        const chosenOptions = card.options.filter((o) => selectedIds.includes(o.id));

        const isExactMatch =
            selectedIds.length === correctIds.length &&
            selectedIds.every((id) => correctIds.includes(id));

        rawRatio = isExactMatch ? 1 : 0;
        feedback =
            chosenOptions.map((o) => o.feedback).join(' ') ||
            (isExactMatch ? 'Correct!' : 'Incorrect selection.');
    } else if (card.type === 'DRAG_DROP') {
        const assignments = submission || {};
        let correctCount = 0;
        for (const item of card.items) {
            if (assignments[item.id] === item.correctBucketId) {
                correctCount += 1;
            }
        }
        rawRatio = card.items.length > 0 ? correctCount / card.items.length : 0;
        feedback =
            rawRatio === 1
                ? 'Perfect sequence! Every step is in the exact required order.'
                : `You placed ${correctCount} of ${card.items.length} steps in the right position.`;
    } else if (card.type === 'SCENARIO_DECISION') {
        const chosen = card.choices.find((c) => c.id === submission);
        rawRatio = chosen ? chosen.scoreMultiplier : 0;
        feedback = chosen ? chosen.consequenceFeedback : 'No action selected.';
    }

    let penaltyMultiplier = 1;
    if (meta.usedHint) {
        penaltyMultiplier -= card.assessment.hintPenalty || 0;
    }
    if (meta.retryCount > 0) {
        penaltyMultiplier -= (card.assessment.retryPenalty || 0) * meta.retryCount;
    }
    penaltyMultiplier = Math.max(0.25, penaltyMultiplier);

    const earnedPoints = Number((card.assessment.maxPoints * rawRatio * penaltyMultiplier).toFixed(2));
    const passed = rawRatio >= (card.assessment.passingThreshold ?? 0.7);

    return {
        cardId: card.id,
        competencyId: card.competencyId,
        isGraded: true,
        rawRatio,
        earnedPoints,
        maxPoints: card.assessment.maxPoints,
        passed,
        feedback,
    };
}

export function computeLearningRecord(course, cardResultsMap) {
    const allCards = course.levels.flatMap((lvl) => lvl.cards);
    const gradedCards = allCards.filter((c) => c.assessment && c.assessment.isGraded);

    const isCompleted = allCards.every((c) => Boolean(cardResultsMap[c.id]));

    let totalEarned = 0;
    let totalMax = 0;

    const competencyBreakdown = {};
    for (const comp of course.competencies) {
        competencyBreakdown[comp.id] = {
            id: comp.id,
            title: comp.title,
            earnedPoints: 0,
            maxPoints: 0,
            masteryRatio: 1,
            needsRefresher: false,
        };
    }

    for (const card of gradedCards) {
        const res = cardResultsMap[card.id];
        const maxPts = card.assessment.maxPoints || 0;
        const earnedPts = res ? res.earnedPoints : 0;

        totalMax += maxPts;
        totalEarned += earnedPts;

        if (competencyBreakdown[card.competencyId]) {
            competencyBreakdown[card.competencyId].maxPoints += maxPts;
            competencyBreakdown[card.competencyId].earnedPoints += earnedPts;
        }
    }

    for (const compId of Object.keys(competencyBreakdown)) {
        const bucket = competencyBreakdown[compId];
        bucket.masteryRatio =
            bucket.maxPoints > 0 ? Number((bucket.earnedPoints / bucket.maxPoints).toFixed(2)) : 1;
        bucket.needsRefresher = bucket.masteryRatio < 0.75;
    }

    const understandingScore = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 100;
    const minRequired = course.completionCriteria?.minimumUnderstandingScore ?? 80;
    const isMastered = isCompleted && understandingScore >= minRequired;

    return {
        courseId: course.id,
        schemaVersion: course.schemaVersion,
        sourceDocumentId: course.source.documentId,
        sourceDocumentVersion: course.source.documentVersion || '1',
        isCompleted,
        isMastered,
        understandingScore,
        minimumRequiredScore: minRequired,
        competencyBreakdown,
        completedAt: isCompleted ? new Date().toISOString() : null,
    };
}
