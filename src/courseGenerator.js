/**
 * Confluence Page-to-Quest Generator (Dynamic Section Scaling)
 * Scales levels, competencies, and cards dynamically based on document sections.
 * Supports Gemini JSON generation when GEMINI_API_KEY is configured,
 * with a deterministic local SOP-to-Card fallback so generation never fails.
 */

function validateCourseSchema(course) {
    if (!course || typeof course !== 'object') return false;
    if (!course.id || !course.title || !Array.isArray(course.levels) || course.levels.length === 0) {
        return false;
    }
    const validTypes = new Set(['EXPLANATION', 'POPUP_QUIZ', 'DRAG_DROP', 'SCENARIO_DECISION']);
    for (const lvl of course.levels) {
        if (!Array.isArray(lvl.cards) || lvl.cards.length === 0) return false;
        for (const card of lvl.cards) {
            if (!card.id || !validTypes.has(card.type)) return false;
            if (card.type === 'EXPLANATION' && (!card.title || !card.bodyMarkdown)) return false;
            if (card.type === 'POPUP_QUIZ' && (!card.prompt || !Array.isArray(card.options) || card.options.length < 2)) return false;
            if (card.type === 'DRAG_DROP' && (!Array.isArray(card.buckets) || !Array.isArray(card.items) || card.items.length < 2)) return false;
            if (card.type === 'SCENARIO_DECISION' && (!card.contextSetup || !Array.isArray(card.choices) || card.choices.length < 2)) return false;
        }
    }
    return true;
}

function splitIntoSentences(paragraphs) {
    const sentences = [];
    for (const p of paragraphs || []) {
        const parts = p
            .split(/(?<=[.!?])\s+/)
            .map((s) => s.trim())
            .filter((s) => s.length >= 25 && s.length <= 220);
        sentences.push(...parts);
    }
    return sentences;
}

function extractProcedureSteps(section) {
    const rawSteps = [];
    for (const p of section.paragraphs || []) {
        const numberedMatches = p
            .split(/(?=\b\d+[\.\)]\s+)/)
            .map((s) => s.replace(/^\d+[\.\)]\s+/, '').trim())
            .filter(Boolean);
        if (numberedMatches.length >= 3) {
            return numberedMatches.slice(0, 5);
        }
        if (p.length >= 15 && p.length <= 160) {
            rawSteps.push(p);
        }
    }
    return rawSteps.length >= 3 ? rawSteps.slice(0, 5) : null;
}

function truncate(str, max = 140) {
    if (!str) return '';
    return str.length > max ? `${str.slice(0, max - 3)}...` : str;
}

function buildDeterministicCourse(parsedPage) {
    const { pageId, title, version, sections, readinessState } = parsedPage;

    const usableSections = (sections || []).filter(
        (s) => s.heading && (s.paragraphs.length > 0 || readinessState === 'OUTLINE_ONLY')
    );

    const activeSections =
        usableSections.length > 0
            ? usableSections.slice(0, 8)
            : [{ heading: title, level: 1, paragraphs: ['Review the core rules and procedures documented on this page.'] }];

    const competencies = activeSections.map((sec, idx) => ({
        id: `comp-${idx + 1}`,
        title: sec.heading,
        description: `Understand and apply the documented guidelines under "${sec.heading}".`,
    }));

    const allSectionFacts = activeSections.map((sec) => {
        const sents = splitIntoSentences(sec.paragraphs);
        return sents[0] || sec.paragraphs[0] || `Follow the documented requirements under ${sec.heading}.`;
    });

    const levels = [];
    for (let i = 0; i < activeSections.length; i += 2) {
        const levelSections = activeSections.slice(i, i + 2);
        const levelNumber = Math.floor(i / 2) + 1;
        const levelCards = [];

        levelSections.forEach((sec, localIdx) => {
            const globalIdx = i + localIdx;
            const compId = competencies[globalIdx].id;
            const sentences = splitIntoSentences(sec.paragraphs);
            const bodyText =
                sec.paragraphs.slice(0, 2).join(' ') ||
                `This section outlines key operational guidelines for ${sec.heading}.`;
            const takeaways =
                sentences.length > 0
                    ? sentences.slice(0, 3).map((s) => truncate(s, 145))
                    : sec.paragraphs.length > 0
                        ? sec.paragraphs.slice(0, 3).map((p) => truncate(p, 145))
                        : [`Follow the documented standards under ${sec.heading}.`];

            // 1. Briefing Card
            levelCards.push({
                id: `card-${pageId}-l${levelNumber}-s${globalIdx + 1}-exp`,
                type: 'EXPLANATION',
                competencyId: compId,
                difficulty: globalIdx === 0 ? 'foundational' : 'applied',
                sourceRef: {
                    provider: 'confluence',
                    documentId: pageId,
                    documentVersion: String(version),
                    sectionAnchor: sec.heading,
                },
                title: `Briefing: ${sec.heading}`,
                bodyMarkdown: truncate(bodyText, 360),
                keyTakeaways: takeaways,
                callout: {
                    variant: 'rule',
                    text: `Verify all conditions under "${sec.heading}" before executing or closing work.`,
                },
                assessment: {
                    isGraded: false,
                    maxPoints: 0,
                    passingThreshold: 1,
                    hintPenalty: 0,
                    retryPenalty: 0,
                },
            });

            // 2. Quiz Card
            const correctFact = truncate(allSectionFacts[globalIdx], 130);
            const otherSectionFact =
                allSectionFacts.find((_, idx) => idx !== globalIdx) ||
                'Apply an informal workaround without checking eligibility or approval rules.';

            levelCards.push({
                id: `card-${pageId}-l${levelNumber}-s${globalIdx + 1}-quiz`,
                type: 'POPUP_QUIZ',
                competencyId: compId,
                difficulty: 'applied',
                sourceRef: {
                    provider: 'confluence',
                    documentId: pageId,
                    documentVersion: String(version),
                    sectionAnchor: sec.heading,
                },
                prompt: `According to "${sec.heading}" in "${title}", which rule applies?`,
                selectionMode: 'single',
                hint: `Focus specifically on the rules stated under "${sec.heading}".`,
                remediation: {
                    explanation: `Per "${sec.heading}": ${correctFact}`,
                },
                options: [
                    {
                        id: `opt-${globalIdx}-a`,
                        text: correctFact,
                        isCorrect: true,
                        feedback: `Correct! This is explicitly required under "${sec.heading}".`,
                    },
                    {
                        id: `opt-${globalIdx}-b`,
                        text: `That belongs to a different policy area: ${truncate(otherSectionFact, 110)}`,
                        isCorrect: false,
                        feedback: `Incorrect. That rule applies to a different section, not "${sec.heading}".`,
                    },
                    {
                        id: `opt-${globalIdx}-c`,
                        text: 'Proceed immediately without verification or documentation when a request feels routine.',
                        isCorrect: false,
                        feedback: 'Incorrect. Skipping documented verification violates the SOP.',
                    },
                ],
                assessment: {
                    isGraded: true,
                    maxPoints: 20,
                    passingThreshold: 1,
                    hintPenalty: 0.15,
                    retryPenalty: 0.25,
                },
            });

            // 3. Procedure Drag-and-Drop Card if section has steps
            const extractedSteps = extractProcedureSteps(sec);
            if (extractedSteps) {
                levelCards.push({
                    id: `card-${pageId}-l${levelNumber}-s${globalIdx + 1}-seq`,
                    type: 'DRAG_DROP',
                    competencyId: compId,
                    difficulty: 'applied',
                    sourceRef: {
                        provider: 'confluence',
                        documentId: pageId,
                        documentVersion: String(version),
                        sectionAnchor: sec.heading,
                    },
                    prompt: `Arrange the steps under "${sec.heading}" in exact execution order:`,
                    mode: 'sequence',
                    hint: `Follow the step-by-step sequence listed in "${sec.heading}".`,
                    remediation: {
                        explanation: `Follow the exact sequence documented under "${sec.heading}".`,
                    },
                    buckets: extractedSteps.map((_, idx) => ({
                        id: `step-${idx + 1}`,
                        label: `Step ${idx + 1}`,
                    })),
                    items: extractedSteps.map((stepText, idx) => ({
                        id: `item-${globalIdx}-${idx + 1}`,
                        text: truncate(stepText, 120),
                        correctBucketId: `step-${idx + 1}`,
                        feedback: `Belongs at Step ${idx + 1}.`,
                    })),
                    assessment: {
                        isGraded: true,
                        maxPoints: 25,
                        passingThreshold: 0.75,
                        hintPenalty: 0.15,
                        retryPenalty: 0.25,
                    },
                });
            }
        });

        // Fallback workflow Drag-and-Drop if no numbered steps in this level
        const hasDragDrop = levelCards.some((c) => c.type === 'DRAG_DROP');
        if (!hasDragDrop && levelSections.length >= 2) {
            const seqSteps = [
                `Review prerequisites under "${levelSections[0].heading}"`,
                `Validate rules and thresholds under "${levelSections[1].heading}"`,
                `Record audit details and escalate any exceptions per "${title}"`,
            ];
            levelCards.push({
                id: `card-${pageId}-l${levelNumber}-seq`,
                type: 'DRAG_DROP',
                competencyId: competencies[i].id,
                difficulty: 'applied',
                sourceRef: {
                    provider: 'confluence',
                    documentId: pageId,
                    documentVersion: String(version),
                    sectionAnchor: levelSections[0].heading,
                },
                prompt: `Order the operational workflow for Level ${levelNumber}:`,
                mode: 'sequence',
                hint: 'Follow the document flow from prerequisites to validation and audit logging.',
                remediation: {
                    explanation: `Execute "${levelSections[0].heading}" before "${levelSections[1].heading}", then log completion.`,
                },
                buckets: seqSteps.map((_, idx) => ({ id: `step-${idx + 1}`, label: `Step ${idx + 1}` })),
                items: seqSteps.map((txt, idx) => ({
                    id: `l${levelNumber}-item-${idx + 1}`,
                    text: txt,
                    correctBucketId: `step-${idx + 1}`,
                    feedback: `Step ${idx + 1} in workflow.`,
                })),
                assessment: {
                    isGraded: true,
                    maxPoints: 25,
                    passingThreshold: 0.75,
                    hintPenalty: 0.15,
                    retryPenalty: 0.25,
                },
            });
        }

        // 4. Capstone Scenario Decision Card
        const focusSec = levelSections[levelSections.length - 1];
        const focusCompId = competencies[i + levelSections.length - 1].id;
        const focusRule = truncate(
            splitIntoSentences(focusSec.paragraphs)[0] ||
            focusSec.paragraphs[0] ||
            `Strictly follow the rules in "${focusSec.heading}".`,
            135
        );

        levelCards.push({
            id: `card-${pageId}-l${levelNumber}-scenario`,
            type: 'SCENARIO_DECISION',
            competencyId: focusCompId,
            difficulty: 'advanced',
            sourceRef: {
                provider: 'confluence',
                documentId: pageId,
                documentVersion: String(version),
                sectionAnchor: focusSec.heading,
            },
            contextSetup: `Live Ticket Escalation: A requester asks you to bypass "${focusSec.heading}" in "${title}" because they claim it is an urgent exception.`,
            question: `How should you respond according to "${focusSec.heading}"?`,
            hint: `Check the mandatory compliance rules in "${focusSec.heading}".`,
            remediation: {
                explanation: `Per "${focusSec.heading}": ${focusRule}`,
            },
            choices: [
                {
                    id: `l${levelNumber}-ch-optimal`,
                    actionText: `Enforce the documented standard (${focusRule}) and follow official escalation rules.`,
                    outcomeQuality: 'optimal',
                    scoreMultiplier: 1.0,
                    consequenceFeedback: 'Optimal decision! You applied the exact SOP requirement under pressure.',
                },
                {
                    id: `l${levelNumber}-ch-partial`,
                    actionText: 'Grant a temporary verbal exception and leave a note to review the policy later.',
                    outcomeQuality: 'acceptable_with_risk',
                    scoreMultiplier: 0.4,
                    consequenceFeedback: 'Risky decision: informal exceptions create compliance and audit exposure.',
                },
                {
                    id: `l${levelNumber}-ch-wrong`,
                    actionText: 'Approve the request immediately without checking thresholds or escalation rules.',
                    outcomeQuality: 'incorrect',
                    scoreMultiplier: 0,
                    consequenceFeedback: `Policy violation: urgency never overrides "${focusSec.heading}".`,
                },
            ],
            assessment: {
                isGraded: true,
                maxPoints: 30,
                passingThreshold: 1,
                hintPenalty: 0.15,
                retryPenalty: 0.25,
            },
        });

        levels.push({
            id: `level-${pageId}-${levelNumber}`,
            order: levelNumber,
            title: `Level ${levelNumber}: ${levelSections.map((s) => s.heading).join(' & ')}`,
            objective: `Master the rules and edge cases across ${levelSections.map((s) => `"${s.heading}"`).join(' and ')}.`,
            cards: levelCards,
        });
    }

    return {
        schemaVersion: '1.0.0',
        id: `course-${pageId}-v${version}`,
        title: `${title} — Interactive Quest`,
        summary: `Generated from Confluence page "${title}" (v${version}) across ${levels.length} levels and ${competencies.length} competencies.`,
        source: {
            provider: 'confluence',
            documentId: pageId,
            documentVersion: String(version),
            sectionAnchor: activeSections[0].heading,
        },
        competencies,
        completionCriteria: {
            requireAllCardsViewed: true,
            minimumUnderstandingScore: 80,
        },
        levels,
        createdAt: new Date().toISOString(),
    };
}

// async function generateWithGemini(parsedPage, apiKey) {
//     const { pageId, title, version, sections } = parsedPage;
//     const docText = (sections || [])
//         .map((s) => `## ${s.heading}\n${s.paragraphs.join('\n')}`)
//         .join('\n\n')
//         .slice(0, 10000);

//     const sectionCount = Math.max(1, (sections || []).length);
//     const targetCards = Math.min(12, Math.max(4, sectionCount * 2));

//     const prompt = `You are an instructional designer converting a Confluence SOP into a multi-level interactive JSON training quest.
// Scale the quest dynamically to cover ALL major sections of the document (~${targetCards} cards grouped into 1-3 logical levels).
// Return ONLY valid JSON (no markdown fences) matching this exact schema:
// {
//   "schemaVersion": "1.0.0",
//   "id": "course-${pageId}-v${version}",
//   "title": "${title} — Interactive Quest",
//   "summary": "1-sentence summary",
//   "source": { "provider": "confluence", "documentId": "${pageId}", "documentVersion": "${version}", "sectionAnchor": "Overview" },
//   "competencies": [ { "id": "comp-1", "title": "Section/Skill title", "description": "What this tests" } ],
//   "completionCriteria": { "requireAllCardsViewed": true, "minimumUnderstandingScore": 80 },
//   "levels": [
//     {
//       "id": "level-1",
//       "order": 1,
//       "title": "Level 1: Topic",
//       "objective": "Objective",
//       "cards": [
//         {
//           "id": "c1",
//           "type": "EXPLANATION",
//           "competencyId": "comp-1",
//           "difficulty": "foundational",
//           "sourceRef": { "provider": "confluence", "documentId": "${pageId}", "sectionAnchor": "Exact heading from doc" },
//           "title": "Briefing title",
//           "bodyMarkdown": "Clear summary of key rules from doc",
//           "keyTakeaways": ["Rule 1", "Rule 2"],
//           "callout": { "variant": "rule", "text": "Critical rule" },
//           "assessment": { "isGraded": false, "maxPoints": 0, "passingThreshold": 1, "hintPenalty": 0, "retryPenalty": 0 }
//         },
//         {
//           "id": "c2",
//           "type": "POPUP_QUIZ",
//           "competencyId": "comp-1",
//           "difficulty": "applied",
//           "sourceRef": { "provider": "confluence", "documentId": "${pageId}", "sectionAnchor": "Exact heading" },
//           "prompt": "Specific rule/threshold question from doc",
//           "selectionMode": "single",
//           "hint": "Helpful hint",
//           "remediation": { "explanation": "Exact rule explanation" },
//           "options": [
//             { "id": "o1", "text": "Correct option", "isCorrect": true, "feedback": "Why correct" },
//             { "id": "o2", "text": "Plausible wrong option", "isCorrect": false, "feedback": "Why wrong" },
//             { "id": "o3", "text": "Another wrong option", "isCorrect": false, "feedback": "Why wrong" }
//           ],
//           "assessment": { "isGraded": true, "maxPoints": 25, "passingThreshold": 1, "hintPenalty": 0.15, "retryPenalty": 0.25 }
//         },
//         {
//           "id": "c3",
//           "type": "DRAG_DROP",
//           "competencyId": "comp-1",
//           "difficulty": "applied",
//           "sourceRef": { "provider": "confluence", "documentId": "${pageId}", "sectionAnchor": "Exact heading" },
//           "prompt": "Arrange these steps in exact order:",
//           "mode": "sequence",
//           "hint": "Ordering hint",
//           "remediation": { "explanation": "Correct sequence explanation" },
//           "buckets": [ { "id": "step-1", "label": "Step 1" }, { "id": "step-2", "label": "Step 2" }, { "id": "step-3", "label": "Step 3" } ],
//           "items": [
//             { "id": "i1", "text": "First step", "correctBucketId": "step-1", "feedback": "Step 1" },
//             { "id": "i2", "text": "Second step", "correctBucketId": "step-2", "feedback": "Step 2" },
//             { "id": "i3", "text": "Third step", "correctBucketId": "step-3", "feedback": "Step 3" }
//           ],
//           "assessment": { "isGraded": true, "maxPoints": 30, "passingThreshold": 0.75, "hintPenalty": 0.15, "retryPenalty": 0.25 }
//         },
//         {
//           "id": "c4",
//           "type": "SCENARIO_DECISION",
//           "competencyId": "comp-1",
//           "difficulty": "advanced",
//           "sourceRef": { "provider": "confluence", "documentId": "${pageId}", "sectionAnchor": "Exact heading" },
//           "contextSetup": "Realistic workplace ticket/message testing an edge case from the doc",
//           "question": "What should you do?",
//           "hint": "Edge case hint",
//           "remediation": { "explanation": "Policy rule explanation" },
//           "choices": [
//             { "id": "ch1", "actionText": "Optimal compliant action", "outcomeQuality": "optimal", "scoreMultiplier": 1.0, "consequenceFeedback": "Why optimal" },
//             { "id": "ch2", "actionText": "Risky shortcut", "outcomeQuality": "acceptable_with_risk", "scoreMultiplier": 0.4, "consequenceFeedback": "Why risky" },
//             { "id": "ch3", "actionText": "Direct policy violation", "outcomeQuality": "incorrect", "scoreMultiplier": 0, "consequenceFeedback": "Why wrong" }
//           ],
//           "assessment": { "isGraded": true, "maxPoints": 30, "passingThreshold": 1, "hintPenalty": 0.15, "retryPenalty": 0.25 }
//         }
//       ]
//     }
//   ],
//   "createdAt": "${new Date().toISOString()}"
// }

// Document Title: ${title}
// Document Content:
// ${docText}`;

//     const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
//     const res = await fetch(url, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//             contents: [{ parts: [{ text: prompt }] }],
//             generationConfig: {
//                 responseMimeType: 'application/json',
//                 temperature: 0.3,
//             },
//         }),
//     });

//     if (!res.ok) {
//         throw new Error(`Gemini API HTTP ${res.status}`);
//     }

//     const data = await res.json();
//     const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
//     const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
//     const parsedCourse = JSON.parse(cleaned);

//     if (!validateCourseSchema(parsedCourse)) {
//         throw new Error('Generated JSON failed course schema validation');
//     }

//     return parsedCourse;
// }

export async function generateCourseFromPage(parsedPage, { forceRegenerate = false } = {}) {
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey) {
        try {
            // const aiCourse = await generateWithGemini(parsedPage, apiKey);
            // return { course: aiCourse, generatorMode: 'gemini-ai' };
        } catch (err) {
            const fallbackCourse = buildDeterministicCourse(parsedPage);
            return { course: fallbackCourse, generatorMode: 'local-fallback', aiNote: err.message };
        }
    }

    const localCourse = buildDeterministicCourse(parsedPage);
    return { course: localCourse, generatorMode: 'local-structured' };
}
