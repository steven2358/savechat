// Content script - coordinates between popup and connector
// This script is injected into chatbot pages

// Load dependencies (will be injected by manifest)
// The connector (e.g., chatgpt.js) should already be loaded and set window.__saveChatConnector

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'detect') {
    // Check if a connector is available and we're on a conversation page
    const connector = window.__saveChatConnector;
    if (connector && connector.isConversationPage()) {
      sendResponse({ detected: true, connector: connector.name });
    } else {
      sendResponse({ detected: false });
    }
    return true;
  }

  if (message.action === 'export') {
    handleExport(message.format)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep message channel open for async response
  }
});

async function handleExport(format) {
  const connector = window.__saveChatConnector;
  if (!connector) {
    return { success: false, error: 'No connector available' };
  }

  const conversation = connector.getConversation();
  if (!conversation) {
    return { success: false, error: 'Could not extract conversation' };
  }

  if (conversation.messages.length === 0) {
    return { success: false, error: 'No messages found' };
  }

  try {
    switch (format) {
      case 'txt':
        exportAsText(conversation);
        break;
      case 'md':
        exportAsMarkdown(conversation);
        break;
      case 'pdf':
        exportAsPDF(conversation);
        break;
      default:
        return { success: false, error: 'Unknown format' };
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Generate filename
function generateFilename(conversation, extension) {
  let title = (conversation.title || 'Untitled')
    .replace(/[<>:"/\\|?*]/g, '')  // Remove invalid filename chars
    .replace(/\s+/g, ' ')          // Normalize whitespace
    .trim()
    .slice(0, 100);

  return `${title} - ${conversation.connector}.${extension}`;
}

// Download helper
function downloadFile(content, filename, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Format date for display
function formatDate(date) {
  return date.toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// Clean up excess blank lines
function normalizeWhitespace(text) {
  return text.replace(/\n{3,}/g, '\n\n');
}

// Convert HTML to plain text with basic formatting
function htmlToText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return normalizeWhitespace(convertNodeToText(doc.body).trim());
}

function convertNodeToText(node, listDepth = 0) {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const tag = node.tagName.toLowerCase();
  const children = () => Array.from(node.childNodes).map(c => convertNodeToText(c, listDepth)).join('');

  switch (tag) {
    case 'p': return children().trim() + '\n\n';
    case 'br': return '\n';
    case 'hr': return '\n* * *\n\n';
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6': return children().trim() + '\n\n';
    case 'pre':
      const code = node.textContent;
      return '\n' + code.trim() + '\n\n';
    case 'ul':
      const ulItems = Array.from(node.children).filter(li => li.tagName?.toLowerCase() === 'li');
      return ulItems.map(li =>
        '  '.repeat(listDepth) + '• ' + convertNodeToText(li, listDepth + 1).trim()
      ).join('\n') + '\n';
    case 'ol':
      const olItems = Array.from(node.children).filter(li => li.tagName?.toLowerCase() === 'li');
      return olItems.map((li, i) =>
        '  '.repeat(listDepth) + `${i + 1}. ` + convertNodeToText(li, listDepth + 1).trim()
      ).join('\n') + '\n';
    case 'li': return children();
    case 'blockquote':
      const lines = children().trim().split('\n');
      return lines.map(line => '> ' + line).join('\n') + '\n\n';
    case 'button':
    case 'script':
    case 'style':
    case 'svg': return '';
    default: return children();
  }
}

// Export as plain text
function exportAsText(conversation) {
  const lines = [];

  lines.push(`Title: ${conversation.title}`);
  lines.push(`Source: ${conversation.connector}`);
  lines.push(`URL: ${conversation.url}`);
  lines.push(`Exported: ${formatDate(new Date())}`);
  lines.push('');
  lines.push('='.repeat(60));
  lines.push('');

  conversation.messages.forEach(msg => {
    const sender = msg.role === 'user' ? 'You' : conversation.connector;
    lines.push(`${sender}:`);
    lines.push('');

    // Use HTML converter for better formatting, fall back to plain text
    if (msg.contentHTML) {
      lines.push(htmlToText(msg.contentHTML));
    } else {
      lines.push(msg.contentText);
    }

    if (msg.attachments?.length > 0) {
      msg.attachments.forEach(att => {
        if (att.type === 'image') {
          lines.push(`[Image: ${att.alt || 'attached image'}]`);
        }
      });
    }

    lines.push('-'.repeat(40));
    lines.push('');
  });

  const content = lines.join('\n');
  const filename = generateFilename(conversation, 'txt');
  downloadFile(content, filename, 'text/plain;charset=utf-8');
}

// Export as Markdown
function exportAsMarkdown(conversation) {
  const lines = [];

  lines.push(`# ${conversation.title}`);
  lines.push('');
  lines.push(`> Source: ${conversation.connector}`);
  lines.push(`> URL: ${conversation.url}`);
  lines.push(`> Exported: ${formatDate(new Date())}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  conversation.messages.forEach(msg => {
    const sender = msg.role === 'user' ? 'You' : conversation.connector;
    lines.push(`## ${sender}`);
    lines.push('');

    // Convert HTML to Markdown if we have HTML content
    if (msg.contentHTML) {
      lines.push(htmlToMarkdown(msg.contentHTML));
    } else {
      lines.push(msg.contentText);
    }

    if (msg.attachments?.length > 0) {
      msg.attachments.forEach(att => {
        if (att.type === 'image') {
          lines.push(`![${att.alt || 'attached image'}](${att.src})`);
        }
      });
    }

    lines.push('---');
    lines.push('');
  });

  const content = normalizeWhitespace(lines.join('\n'));
  const filename = generateFilename(conversation, 'md');
  downloadFile(content, filename, 'text/markdown;charset=utf-8');
}

// HTML to Markdown converter
function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return normalizeWhitespace(convertNode(doc.body).trim());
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
    case 'p': return children().trim() + '\n\n';
    case 'br': return '\n';
    case 'hr': return '\n\n· · ·\n\n';
    case 'h1': return `# ${children().trim()}\n\n`;
    case 'h2': return `## ${children().trim()}\n\n`;
    case 'h3': return `### ${children().trim()}\n\n`;
    case 'h4': return `#### ${children().trim()}\n\n`;
    case 'h5': return `##### ${children().trim()}\n\n`;
    case 'h6': return `###### ${children().trim()}\n\n`;
    case 'strong':
    case 'b': return `**${children()}**`;
    case 'em':
    case 'i': return `*${children()}*`;
    case 'u': return children(); // Markdown has no underline
    case 'code':
      if (!node.closest('pre')) return `\`${children()}\``;
      return children();
    case 's':
    case 'del':
    case 'strike': return `~~${children()}~~`;
    case 'a':
      const href = node.getAttribute('href') || '';
      const text = children();
      return href ? `[${text}](${href})` : text;
    case 'img':
      const alt = node.getAttribute('alt') || 'image';
      const src = node.getAttribute('src') || '';
      return `![${alt}](${src})`;
    case 'pre':
      const codeEl = node.querySelector('code');
      const code = codeEl ? codeEl.textContent : node.textContent;
      const langClass = codeEl?.className.match(/language-(\w+)/);
      const lang = langClass ? langClass[1] : '';
      return `\`\`\`${lang}\n${code.trim()}\n\`\`\`\n\n`;
    case 'ul':
      const ulItems = Array.from(node.children).filter(li => li.tagName?.toLowerCase() === 'li');
      return ulItems.map(li =>
        '  '.repeat(listDepth) + '- ' + convertNode(li, listDepth + 1).trim()
      ).join('\n') + '\n';
    case 'ol':
      const olItems = Array.from(node.children).filter(li => li.tagName?.toLowerCase() === 'li');
      return olItems.map((li, i) =>
        '  '.repeat(listDepth) + `${i + 1}. ` + convertNode(li, listDepth + 1).trim()
      ).join('\n') + '\n';
    case 'li': return children();
    case 'blockquote':
      const bqLines = children().trim().split('\n');
      return bqLines.map(line => `> ${line}`).join('\n') + '\n\n';
    case 'table': return convertTable(node) + '\n';
    case 'button':
    case 'script':
    case 'style':
    case 'svg': return '';
    default: return children();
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

  if (!headerDone && result.length > 0) {
    const colCount = (result[0].match(/\|/g) || []).length - 1;
    result.splice(1, 0, '| ' + Array(colCount).fill('---').join(' | ') + ' |');
  }

  return result.join('\n');
}

// Export as PDF (via iframe with custom styling)
function exportAsPDF(conversation) {
  const html = generatePrintableHTML(conversation);

  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:-10000px;left:-10000px;width:1px;height:1px;';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();

  // Wait for content to render, then print
  setTimeout(() => {
    // Clean up after print dialog closes
    const cleanup = () => {
      iframe.remove();
      iframe.contentWindow?.removeEventListener('afterprint', cleanup);
    };
    iframe.contentWindow.addEventListener('afterprint', cleanup);
    iframe.contentWindow.print();
  }, 250);
}

function generatePrintableHTML(conversation) {
  const escapeHTML = text => {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  };

  const messages = conversation.messages.map(msg => {
    const isUser = msg.role === 'user';
    const senderClass = isUser ? 'user' : 'assistant';
    const senderName = isUser ? 'You' : conversation.connector;

    let content = msg.contentHTML || escapeHTML(msg.contentText);

    let attachments = '';
    if (msg.attachments?.length > 0) {
      attachments = msg.attachments.map(att => {
        if (att.type === 'image') {
          return `<p class="attachment">[Image: ${att.alt || 'attached'}]</p>`;
        }
        return '';
      }).join('');
    }

    return `
      <div class="message ${senderClass}">
        <div class="sender">${senderName}</div>
        <div class="content">${content}</div>
        ${attachments}
      </div>
    `;
  }).join('');

  const dateStr = formatDate(new Date());

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${escapeHTML(conversation.title)}</title>
  <style>
    * {
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 11pt;
      line-height: 1.6;
      color: #1a1a1a;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
    }
    .header {
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 2px solid #e0e0e0;
    }
    .header h1 {
      font-size: 20pt;
      font-weight: 700;
      margin: 0 0 8px 0;
    }
    .header .meta {
      font-size: 9pt;
      color: #666;
      line-height: 1.5;
    }
    .message {
      margin-bottom: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e5e5e5;
    }
    .message:last-child {
      border-bottom: none;
    }
    .sender {
      font-weight: 600;
      font-size: 10pt;
      margin-bottom: 8px;
    }
    .user .sender { color: #0066cc; }
    .assistant .sender { color: #2e7d32; }
    .content {
      font-size: 11pt;
      line-height: 1.6;
    }
    .content p {
      margin: 0 0 12px 0;
    }
    .content p:last-child {
      margin-bottom: 0;
    }
    .content ul, .content ol {
      margin: 8px 0;
      padding-left: 24px;
    }
    .content li {
      margin-bottom: 4px;
    }
    .content li > p {
      margin: 0;
    }
    .content li > ul, .content li > ol {
      margin-top: 4px;
    }
    .content strong, .content b {
      font-weight: 600;
    }
    .content pre {
      background: #f5f5f5;
      padding: 12px;
      border-radius: 6px;
      overflow-x: auto;
      font-size: 9pt;
      font-family: 'SF Mono', Monaco, Consolas, monospace;
      margin: 12px 0;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
    .content code {
      background: #f0f0f0;
      padding: 2px 5px;
      border-radius: 3px;
      font-size: 9pt;
      font-family: 'SF Mono', Monaco, Consolas, monospace;
    }
    .content pre code {
      background: none;
      padding: 0;
    }
    .content blockquote {
      border-left: 3px solid #ddd;
      margin: 12px 0;
      padding-left: 16px;
      color: #555;
    }
    .content hr {
      border: none;
      text-align: center;
      margin: 16px 0;
    }
    .content hr::after {
      content: '· · ·';
      color: #999;
      font-size: 14px;
      letter-spacing: 4px;
    }
    .content table {
      border-collapse: collapse;
      margin: 12px 0;
      width: 100%;
    }
    .content th, .content td {
      border: 1px solid #ddd;
      padding: 8px;
      text-align: left;
    }
    .content th {
      background: #f5f5f5;
      font-weight: 600;
    }
    .attachment {
      font-style: italic;
      color: #666;
      margin-top: 8px;
    }
    @media print {
      body { padding: 0; }
      @page { margin: 0.75in; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHTML(conversation.title)}</h1>
    <div class="meta">
      Source: ${conversation.connector}<br>
      URL: ${conversation.url}<br>
      Exported: ${dateStr}
    </div>
  </div>
  ${messages}
</body>
</html>`;
}
