// HTML to Markdown converter
// Converts ChatGPT/Claude HTML output to clean Markdown

function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return convertNode(doc.body).trim();
}

function convertNode(node, listDepth = 0) {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const tag = node.tagName.toLowerCase();
  const children = () => Array.from(node.childNodes).map(c => convertNode(c, listDepth)).join('');

  switch (tag) {
    // Block elements
    case 'p':
      return children() + '\n\n';
    case 'br':
      return '\n';
    case 'hr':
      return '\n---\n\n';

    // Headers
    case 'h1': return `# ${children()}\n\n`;
    case 'h2': return `## ${children()}\n\n`;
    case 'h3': return `### ${children()}\n\n`;
    case 'h4': return `#### ${children()}\n\n`;
    case 'h5': return `##### ${children()}\n\n`;
    case 'h6': return `###### ${children()}\n\n`;

    // Inline formatting
    case 'strong':
    case 'b':
      return `**${children()}**`;
    case 'em':
    case 'i':
      return `*${children()}*`;
    case 'u':
      return `__${children()}__`;
    case 'code':
      // Inline code (not inside pre)
      if (!node.closest('pre')) {
        return `\`${children()}\``;
      }
      return children();
    case 's':
    case 'del':
    case 'strike':
      return `~~${children()}~~`;

    // Links
    case 'a':
      const href = node.getAttribute('href') || '';
      const text = children();
      return href ? `[${text}](${href})` : text;

    // Images
    case 'img':
      const alt = node.getAttribute('alt') || 'image';
      const src = node.getAttribute('src') || '';
      return `![${alt}](${src})`;

    // Code blocks
    case 'pre':
      const codeEl = node.querySelector('code');
      const code = codeEl ? codeEl.textContent : node.textContent;
      // Try to detect language from class
      const langClass = codeEl?.className.match(/language-(\w+)/);
      const lang = langClass ? langClass[1] : '';
      return `\n\`\`\`${lang}\n${code.trim()}\n\`\`\`\n\n`;

    // Lists
    case 'ul':
      return '\n' + Array.from(node.children)
        .filter(li => li.tagName?.toLowerCase() === 'li')
        .map(li => '  '.repeat(listDepth) + '- ' + convertNode(li, listDepth + 1).trim())
        .join('\n') + '\n\n';

    case 'ol':
      return '\n' + Array.from(node.children)
        .filter(li => li.tagName?.toLowerCase() === 'li')
        .map((li, i) => '  '.repeat(listDepth) + `${i + 1}. ` + convertNode(li, listDepth + 1).trim())
        .join('\n') + '\n\n';

    case 'li':
      return children();

    // Blockquote
    case 'blockquote':
      const lines = children().trim().split('\n');
      return lines.map(line => `> ${line}`).join('\n') + '\n\n';

    // Tables
    case 'table':
      return convertTable(node) + '\n\n';

    // Ignored elements (buttons, scripts, styles, etc.)
    case 'button':
    case 'script':
    case 'style':
    case 'svg':
      return '';

    // Divs and spans - just process children
    case 'div':
    case 'span':
    case 'article':
    case 'section':
    default:
      return children();
  }
}

function convertTable(table) {
  const rows = table.querySelectorAll('tr');
  if (rows.length === 0) return '';

  const result = [];
  let headerDone = false;

  rows.forEach(row => {
    const cells = row.querySelectorAll('th, td');
    const isHeader = row.querySelector('th') !== null;
    const cellTexts = Array.from(cells).map(cell => convertNode(cell).trim().replace(/\|/g, '\\|'));

    result.push('| ' + cellTexts.join(' | ') + ' |');

    if (isHeader && !headerDone) {
      result.push('| ' + cellTexts.map(() => '---').join(' | ') + ' |');
      headerDone = true;
    }
  });

  // If no header row, add separator after first row
  if (!headerDone && result.length > 0) {
    const colCount = (result[0].match(/\|/g) || []).length - 1;
    result.splice(1, 0, '| ' + Array(colCount).fill('---').join(' | ') + ' |');
  }

  return result.join('\n');
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { htmlToMarkdown };
}
