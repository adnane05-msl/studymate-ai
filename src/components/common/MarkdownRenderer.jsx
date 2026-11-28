import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const remarkPlugins = [remarkGfm, remarkMath];
const rehypePlugins = [rehypeKatex];

function getRenderableStreamingContent(content) {
  let codeDelimiterLength = 0;
  let mathDelimiter = '';
  let mathStart = -1;

  for (let index = 0; index < content.length; ) {
    const character = content[index];

    if (character === '\\') {
      index += 2;
      continue;
    }

    if (character === '`') {
      let runLength = 1;
      while (content[index + runLength] === '`') runLength += 1;

      if (mathDelimiter) {
        index += runLength;
        continue;
      }

      if (!codeDelimiterLength) {
        codeDelimiterLength = runLength;
      } else if (runLength === codeDelimiterLength) {
        codeDelimiterLength = 0;
      }
      index += runLength;
      continue;
    }

    if (codeDelimiterLength) {
      index += 1;
      continue;
    }

    if (character !== '$') {
      index += 1;
      continue;
    }

    let runLength = 1;
    while (content[index + runLength] === '$') runLength += 1;
    const delimiter = runLength > 1 ? '$$' : '$';

    if (!mathDelimiter) {
      mathDelimiter = delimiter;
      mathStart = index;
    } else if (delimiter === mathDelimiter) {
      mathDelimiter = '';
      mathStart = -1;
    }

    index += delimiter.length;
  }

  return mathDelimiter ? content.slice(0, mathStart) : content;
}

/**
 * Safely renders Markdown and KaTeX formulas without allowing raw HTML execution.
 */
export function MarkdownRenderer({ content = '', streaming = false }) {
  const renderableContent = streaming
    ? getRenderableStreamingContent(content)
    : content;

  return (
    <div className="markdown-body text-sm break-words">
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        skipHtml
      >
        {renderableContent}
      </ReactMarkdown>
    </div>
  );
}
