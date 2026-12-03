import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { parseConfluenceAdf } from './adfParser.js';
import { generateCourseFromPage } from './courseGenerator.js';
import { handleCheckReadinessAndGaps, handlePrepareQuestForPage } from './rovoActions.js';

const resolver = new Resolver();

function extractContextIds(req) {
  const context = req.context || {};
  const extension = context.extension || {};
  const pageId =
    (extension.content && extension.content.id) ||
    extension.pageId ||
    null;
  const accountId = context.accountId || 'anonymous-user';

  return {
    pageId: pageId ? String(pageId) : null,
    accountId: String(accountId),
  };
}

resolver.define('getPageContext', async (req) => {
  try {
    const { pageId, accountId } = extractContextIds(req);

    if (!pageId) {
      return {
        ok: false,
        error: 'Could not detect a Confluence page ID in this context.',
      };
    }

    const response = await api
      .asUser()
      .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`, {
        headers: { Accept: 'application/json' },
      });

    if (!response.ok) {
      const errText = await response.text();
      return {
        ok: false,
        error: `Confluence API error (${response.status}): ${errText}`,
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

    const recordKey = `record:${accountId}:${pageId}`;
    const savedRecord = (await kvs.get(recordKey)) || null;

    const isStaleVersion = Boolean(
      savedRecord &&
      savedRecord.sourceDocumentVersion &&
      Number(savedRecord.sourceDocumentVersion) < Number(parsed.version)
    );

    return {
      ok: true,
      data: {
        ...parsed,
        savedRecord,
        isStaleVersion,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Unexpected error while reading Confluence page.',
    };
  }
});

resolver.define('saveLearningRecord', async (req) => {
  try {
    const ctxIds = extractContextIds(req);
    const { record, pageTitle, pageVersion, pageId: payloadPageId } = req.payload || {};
    const pageId = payloadPageId ? String(payloadPageId) : ctxIds.pageId;
    const accountId = ctxIds.accountId;

    if (!pageId || !record) {
      return {
        ok: false,
        error: 'Missing pageId or learning record payload.',
      };
    }

    const resolvedTitle = pageTitle || 'Untitled Page';
    const resolvedVersion = String(pageVersion || record.sourceDocumentVersion || '1');

    const enrichedRecord = {
      ...record,
      pageId,
      pageTitle: resolvedTitle,
      sourceDocumentId: pageId,
      sourceDocumentVersion: resolvedVersion,
      accountId,
      savedAt: new Date().toISOString(),
    };

    // 1. Save individual user+page record in KVS
    await kvs.set(`record:${accountId}:${pageId}`, enrichedRecord);

    // 2. Update page-level team summary (for Rovo)
    const summaryKey = `pageSummary:${pageId}`;
    const existingSummary = (await kvs.get(summaryKey)) || {
      pageId,
      pageTitle: resolvedTitle,
      learners: {},
    };

    existingSummary.pageTitle = resolvedTitle;
    existingSummary.learners[accountId] = {
      accountId,
      understandingScore: enrichedRecord.understandingScore,
      isMastered: enrichedRecord.isMastered,
      versionTested: resolvedVersion,
      updatedAt: enrichedRecord.savedAt,
    };
    await kvs.set(summaryKey, existingSummary);

    // 3. Mirror score onto Confluence Page Property so Jira can read it cross-product
    const weakCompetencies = Object.values(enrichedRecord.competencyBreakdown || {})
      .filter((c) => c.needsRefresher)
      .map((c) => c.title);

    try {
      const propKey = `praxis-score-${accountId}`;
      const existingPropRes = await api
        .asUser()
        .requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties?key=${propKey}`, {
          headers: { Accept: 'application/json' },
        });
      const existingPropData = existingPropRes.ok ? await existingPropRes.json() : { results: [] };
      const existingProp = existingPropData.results && existingPropData.results[0];

      const propPayload = {
        key: propKey,
        value: {
          pageId,
          pageTitle: resolvedTitle,
          understandingScore: enrichedRecord.understandingScore,
          isMastered: enrichedRecord.isMastered,
          versionTested: resolvedVersion,
          weakCompetencies,
          updatedAt: enrichedRecord.savedAt,
        },
      };

      if (existingProp && existingProp.id) {
        await api
          .asUser()
          .requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties/${existingProp.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              ...propPayload,
              version: { number: (existingProp.version?.number || 1) + 1 },
            }),
          });
      } else {
        await api
          .asUser()
          .requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(propPayload),
          });
      }
    } catch (syncErr) {
      // Non-blocking cross-product sync
    }

    return {
      ok: true,
      record: enrichedRecord,
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Failed to save learning record.',
    };
  }
});

resolver.define('generateCourseForPage', async (req) => {
  try {
    const { pageId } = extractContextIds(req);
    const { forceRegenerate = false } = req.payload || {};

    if (!pageId) {
      return { ok: false, error: 'Missing Confluence pageId.' };
    }

    const response = await api
      .asUser()
      .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`, {
        headers: { Accept: 'application/json' },
      });

    if (!response.ok) {
      return { ok: false, error: `Confluence API error (${response.status})` };
    }

    const pageData = await response.json();
    const version = pageData?.version?.number || 1;
    const cacheKey = `course:${pageId}:v${version}`;

    if (!forceRegenerate) {
      const cached = await kvs.get(cacheKey);
      if (cached && cached.course) {
        return {
          ok: true,
          course: cached.course,
          generatorMode: cached.generatorMode || 'cached',
          cached: true,
        };
      }
    }

    const rawAdfString = pageData?.body?.atlas_doc_format?.value || '{}';
    const adfBody = typeof rawAdfString === 'string' ? JSON.parse(rawAdfString) : rawAdfString;
    const parsed = parseConfluenceAdf({
      pageId: String(pageData.id),
      title: pageData.title,
      version,
      adfBody,
    });

    const { course, generatorMode } = await generateCourseFromPage(parsed, { forceRegenerate });

    await kvs.set(cacheKey, {
      course,
      generatorMode,
      generatedAt: new Date().toISOString(),
    });

    return {
      ok: true,
      course,
      generatorMode,
      cached: false,
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Failed to generate course for page.',
    };
  }
});

resolver.define('getJiraReadinessSummary', async (req) => {
  try {
    const context = req.context || {};
    const accountId = String(context.accountId || 'anonymous-user');
    const issueKey = context?.extension?.issue?.key || 'Current Issue';
    const propKey = `praxis-score-${accountId}`;

    const pagesRes = await api
      .asUser()
      .requestConfluence(route`/wiki/api/v2/pages?limit=15&sort=-modified-date`, {
        headers: { Accept: 'application/json' },
      });

    const pagesData = pagesRes.ok ? await pagesRes.json() : { results: [] };
    const pages = pagesData.results || [];

    const entries = [];
    for (const p of pages) {
      const propRes = await api
        .asUser()
        .requestConfluence(route`/wiki/api/v2/pages/${p.id}/properties?key=${propKey}`, {
          headers: { Accept: 'application/json' },
        });
      if (propRes.ok) {
        const propJson = await propRes.json();
        const found = propJson.results && propJson.results[0];
        if (found && found.value) {
          entries.push(found.value);
        }
      }
    }

    entries.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    const avgScore =
      entries.length > 0
        ? Math.round(entries.reduce((sum, item) => sum + item.understandingScore, 0) / entries.length)
        : null;

    return {
      ok: true,
      data: {
        issueKey,
        totalCompleted: entries.length,
        masteredCount: entries.filter((e) => e.isMastered).length,
        averageScore: avgScore,
        entries,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Failed to load Jira SOP readiness summary.',
    };
  }
});

export const handler = resolver.getDefinitions();
export const rovoCheckReadinessHandler = handleCheckReadinessAndGaps;
export const rovoPrepareQuestHandler = handlePrepareQuestForPage;
