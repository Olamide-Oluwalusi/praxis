/**
 * Pure Confluence ADF (Atlassian Document Format) Parser
 * Zero Forge dependencies — extracts clean sections, headings, and word count,
 * and classifies page readiness ("EMPTY" | "OUTLINE_ONLY" | "READY").
 */

function extractTextFromNode(node) {
  if (!node) return '';
  if (node.type === 'text' && typeof node.text === 'string') {
    return node.text;
  }
  if (Array.isArray(node.content)) {
    return node.content.map(extractTextFromNode).join(node.type === 'paragraph' ? '\n' : ' ');
  }
  return '';
}

export function parseConfluenceAdf({ pageId, title, version, adfBody }) {
  const sections = [];
  let currentSection = {
    heading: title || 'Overview',
    level: 1,
    paragraphs: [],
  };

  const topNodes = adfBody && Array.isArray(adfBody.content) ? adfBody.content : [];

  for (const node of topNodes) {
    if (node.type === 'heading') {
      if (currentSection.paragraphs.length > 0 || sections.length === 0) {
        sections.push(currentSection);
      }
      const headingText = extractTextFromNode(node).trim() || 'Untitled Section';
      currentSection = {
        heading: headingText,
        level: (node.attrs && node.attrs.level) || 2,
        paragraphs: [],
      };
    } else {
      const text = extractTextFromNode(node).replace(/\s+/g, ' ').trim();
      if (text.length > 0) {
        currentSection.paragraphs.push(text);
      }
    }
  }

  if (currentSection.paragraphs.length > 0 || currentSection.heading !== (title || 'Overview')) {
    sections.push(currentSection);
  }

  const allBodyText = sections
    .flatMap((s) => s.paragraphs)
    .join(' ')
    .trim();

  const wordCount = allBodyText ? allBodyText.split(/\s+/).length : 0;
  const headingCount = sections.filter((s) => s.heading !== (title || 'Overview')).length;

  let readinessState = 'READY';
  let statusMessage = 'Full documentation detected. Ready to generate a complete interactive quest.';

  if (wordCount < 30 && headingCount === 0) {
    readinessState = 'EMPTY';
    statusMessage = 'This page does not have enough content yet. Add headings or instructions—or launch our Sample SOP Demo below.';
  } else if (wordCount < 80) {
    readinessState = 'OUTLINE_ONLY';
    statusMessage = 'Outline or brief notes detected. Praxis can generate a lightweight Quick Concept Check from your headings.';
  }

  return {
    pageId,
    title: title || 'Untitled Page',
    version: version || 1,
    wordCount,
    headingCount,
    readinessState,
    statusMessage,
    sections,
  };
}
