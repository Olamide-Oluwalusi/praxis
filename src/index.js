import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { parseConfluenceAdf } from './adfParser.js';

const resolver = new Resolver();

resolver.define('getPageContext', async (req) => {
  try {
    const extension = req.context && req.context.extension ? req.context.extension : {};
    const pageId =
      (extension.content && extension.content.id) ||
      extension.pageId;

    if (!pageId) {
      return {
        ok: false,
        error: 'Could not detect a Confluence page ID in this context.',
      };
    }

    const response = await api
      .asUser()
      .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`, {
        headers: {
          Accept: 'application/json',
        },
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

    return {
      ok: true,
      data: parsed,
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Unexpected error while reading Confluence page.',
    };
  }
});

export const handler = resolver.getDefinitions();
