import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { parseConfluenceAdf } from './adfParser.js';
import { generateCourseFromPage } from './courseGenerator.js';

function resolvePageId(payload, context) {
    if (payload && payload.pageId) {
        return String(payload.pageId).trim();
    }
    const ext = (context && context.extension) || {};
    const id = (ext.content && ext.content.id) || ext.pageId || (context && context.confluence && context.confluence.contentId);
    return id ? String(id) : null;
}

export async function handleCheckReadinessAndGaps(payload, context) {
    try {
        const pageId = resolvePageId(payload, context);
        if (!pageId) {
            return {
                ok: false,
                message: 'No Confluence page ID detected. Please open a Confluence page or provide a pageId.',
            };
        }

        const response = await api
            .asUser()
            .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`, {
                headers: { Accept: 'application/json' },
            });

        if (!response.ok) {
            return {
                ok: false,
                message: `Unable to read Confluence page ${pageId} (HTTP ${response.status}).`,
            };
        }

        const pageData = await response.json();
        const rawAdfString = pageData?.body?.atlas_doc_format?.value || '{}';
        const adfBody = typeof rawAdfString === 'string' ? JSON.parse(rawAdfString) : rawAdfString;

        const parsed = parseConfluenceAdf({
            pageId: String(pageData.id),
            title: pageData.title,
            version: pageData?.version?.number || 1,
            adfBody,
        });

        const summaryKey = `pageSummary:${pageId}`;
        const teamSummary = (await kvs.get(summaryKey)) || {
            pageId,
            pageTitle: parsed.title,
            learners: {},
        };

        const learnerList = Object.values(teamSummary.learners || {});
        const masteredCount = learnerList.filter((l) => l.isMastered && Number(l.versionTested) >= Number(parsed.version)).length;
        const needsRefresherList = learnerList.filter(
            (l) => !l.isMastered || Number(l.versionTested) < Number(parsed.version)
        );

        const cachedCourse = await kvs.get(`course:${pageId}:v${parsed.version}`);

        return {
            ok: true,
            pageId,
            title: parsed.title,
            version: parsed.version,
            readinessState: parsed.readinessState,
            wordCount: parsed.wordCount,
            headingCount: parsed.headingCount,
            hasCachedQuestForCurrentVersion: Boolean(cachedCourse && cachedCourse.course),
            totalLearnersAttempted: learnerList.length,
            masteredOnCurrentVersion: masteredCount,
            learnersNeedingRefresherOrRecertification: needsRefresherList,
            instructionForUser: 'Click "Practice with Praxis" right under the Confluence page title to play or retake this SOP quest.',
        };
    } catch (err) {
        return {
            ok: false,
            message: err.message || 'Error checking page readiness and scores.',
        };
    }
}

export async function handlePrepareQuestForPage(payload, context) {
    try {
        const pageId = resolvePageId(payload, context);
        if (!pageId) {
            return {
                ok: false,
                message: 'No Confluence page ID detected. Please open a Confluence page or provide a pageId.',
            };
        }

        const response = await api
            .asUser()
            .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`, {
                headers: { Accept: 'application/json' },
            });

        if (!response.ok) {
            return {
                ok: false,
                message: `Unable to read Confluence page ${pageId} (HTTP ${response.status}).`,
            };
        }

        const pageData = await response.json();
        const version = pageData?.version?.number || 1;
        const rawAdfString = pageData?.body?.atlas_doc_format?.value || '{}';
        const adfBody = typeof rawAdfString === 'string' ? JSON.parse(rawAdfString) : rawAdfString;

        const parsed = parseConfluenceAdf({
            pageId: String(pageData.id),
            title: pageData.title,
            version,
            adfBody,
        });

        if (parsed.readinessState === 'EMPTY') {
            return {
                ok: true,
                pageId,
                title: parsed.title,
                readinessState: 'EMPTY',
                message: 'This page does not have enough content yet. Users can open "Practice with Praxis" on the page to launch the built-in Sample SOP Demo.',
            };
        }

        const cacheKey = `course:${pageId}:v${version}`;
        const existing = await kvs.get(cacheKey);
        let course = existing?.course;
        let generatorMode = existing?.generatorMode || 'cached';

        if (!course) {
            const generated = await generateCourseFromPage(parsed);
            course = generated.course;
            generatorMode = generated.generatorMode;
            await kvs.set(cacheKey, {
                course,
                generatorMode,
                generatedAt: new Date().toISOString(),
            });
        }

        const totalCards = (course.levels || []).reduce((sum, lvl) => sum + (lvl.cards || []).length, 0);

        return {
            ok: true,
            pageId,
            title: parsed.title,
            version,
            questTitle: course.title,
            levelsCount: (course.levels || []).length,
            totalCards,
            competencies: (course.competencies || []).map((c) => c.title),
            generatorMode,
            nextStep: 'Click "Practice with Praxis" right underneath the Confluence page title to start playing this quest immediately.',
        };
    } catch (err) {
        return {
            ok: false,
            message: err.message || 'Error preparing quest for page.',
        };
    }
}
