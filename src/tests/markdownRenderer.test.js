import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarkdownRenderer } from '../components/common/MarkdownRenderer.jsx';

function renderMarkdown(content, streaming = false) {
  return renderToStaticMarkup(
    createElement(MarkdownRenderer, { content, streaming })
  );
}

describe('MarkdownRenderer', () => {
  it('renders inline and display math, including cases, matrices, and fractions', () => {
    const markdown = String.raw`Inline $x^2$.

$$
\begin{cases}
x & x \ge 0 \\
0 & x < 0
\end{cases}
$$

$$
\begin{pmatrix}
\frac{1}{2} & 0 \\
0 & \frac{3}{4}
\end{pmatrix}
$$`;

    const html = renderMarkdown(markdown);

    expect(html).toContain('class="katex"');
    expect(html).toContain('class="katex-display"');
    expect(html).not.toContain('katex-error');
  });

  it('keeps an incomplete display formula out of the streaming Markdown parse', () => {
    const formula = String.raw`\begin{cases}
x & x \ge 0 \\
0 & x < 0
\end{cases}`;
    const partial = `Before formula.

$$
${formula}

Following **Markdown**.`;
    const partialHtml = renderMarkdown(partial, true);

    expect(partialHtml).toContain('Before formula.');
    expect(partialHtml).not.toContain('katex-error');
    expect(partialHtml).not.toContain('class="katex"');
    expect(partialHtml).not.toContain('Following');

    const completedHtml = renderMarkdown(
      `Before formula.

$$
${formula}
$$

Following **Markdown**.`,
      true
    );

    expect(completedHtml).toContain('class="katex"');
    expect(completedHtml).toContain('<strong>Markdown</strong>');
    expect(completedHtml).not.toContain('katex-error');
  });

  it('renders GFM tables and withholds an unfinished inline formula while streaming', () => {
    const table = renderMarkdown('| Item | Value |\n| --- | --- |\n| x | 2 |');
    expect(table).toContain('<table>');
    expect(table).toContain('<th>Item</th>');

    const partialInline = renderMarkdown('Before $\\frac{1}{', true);
    expect(partialInline).toContain('Before');
    expect(partialInline).not.toContain('katex-error');
    expect(partialInline).not.toContain('class="katex"');

    const completedInline = renderMarkdown(
      String.raw`Before $\frac{1}{2}$ after`,
      true
    );
    expect(completedInline).toContain('class="katex"');
    expect(completedInline).toContain('after');
  });
});
