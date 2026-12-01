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
    const { pageId, accountId } = extractContextIds(req);
    const { record, pageTitle, pageVersion } = req.payload || {};

    if (!pageId || !record) {
      return {
        ok: false,
        error: 'Missing pageId or learning record payload.',
      };
    }

    const enrichedRecord = {
      ...record,
      pageId,
      pageTitle: pageTitle || 'Untitled Page',
      sourceDocumentId: pageId,
      sourceDocumentVersion: String(pageVersion || record.sourceDocumentVersion || '1'),
      accountId,
      savedAt: new Date().toISOString(),
    };

    const recordKey = `record:${accountId}:${pageId}`;
    await kvs.set(recordKey, enrichedRecord);

    const summaryKey = `pageSummary:${pageId}`;
    const existingSummary = (await kvs.get(summaryKey)) || {
      pageId,
      pageTitle: pageTitle || 'Untitled Page',
      learners: {},
    };

    existingSummary.pageTitle = pageTitle || existingSummary.pageTitle;
    existingSummary.learners[accountId] = {
      accountId,
      understandingScore: enrichedRecord.understandingScore,
      isMastered: enrichedRecord.isMastered,
      versionTested: enrichedRecord.sourceDocumentVersion,
      updatedAt: enrichedRecord.savedAt,
    };

    await kvs.set(summaryKey, existingSummary);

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

export const handler = resolver.getDefinitions();

export async function rovoCheckReadinessHandler(payload, context) {
  return handleCheckReadinessAndGaps(payload, context);
}

export async function rovoPrepareQuestHandler(payload, context) {
  return handlePrepareQuestForPage(payload, context);
}
