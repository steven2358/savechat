// Exporter module - handles TXT, Markdown, and PDF export

// Import markdown converter (will be loaded via script tag in content context)
// const { htmlToMarkdown } = require('./markdown.js');

const Exporter = {
  // Generate filename from conversation data
  generateFilename(conversation, extension) {
    const date = conversation.date || new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');

    // Sanitize title: lowercase, replace spaces with underscores, remove special chars
    let title = (conversation.title || 'untitled')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 50);

    return `${dateStr}_${conversation.connector}_${title}.${extension}`;
  },

  // Export as plain text
  toText(conversation) {
    const lines = [];

    // Header
    lines.push(`Title: ${conversation.title}`);
    lines.push(`Source: ${conversation.connector}`);
    lines.push(`URL: ${conversation.url}`);
    lines.push(`Exported: ${new Date().toISOString()}`);
    lines.push('');
    lines.push('='.repeat(60));
    lines.push('');

    // Messages
    conversation.messages.forEach(msg => {
      const sender = msg.role === 'user' ? 'You' : conversation.connector;
      lines.push(`${sender}:`);
      lines.push('');
      lines.push(msg.contentText);

      // Attachments
      if (msg.attachments?.length > 0) {
        msg.attachments.forEach(att => {
          if (att.type === 'image') {
            lines.push(`[Image: ${att.alt || 'attached image'}]`);
          }
        });
      }

      lines.push('');
      lines.push('-'.repeat(40));
      lines.push('');
    });

    return lines.join('\n');
  },

  // Export as Markdown
  toMarkdown(conversation) {
    const lines = [];

    // Header
    lines.push(`# ${conversation.title}`);
    lines.push('');
    lines.push(`> Source: ${conversation.connector}`);
    lines.push(`> URL: ${conversation.url}`);
    lines.push(`> Exported: ${new Date().toISOString()}`);
    lines.push('');
    lines.push('---');
    lines.push('');

    // Messages
    conversation.messages.forEach(msg => {
      const sender = msg.role === 'user' ? 'You' : conversation.connector;
      lines.push(`## ${sender}`);
      lines.push('');

      // Use HTML content converted to markdown, or fall back to text
      if (msg.contentHTML && typeof htmlToMarkdown === 'function') {
        lines.push(htmlToMarkdown(msg.contentHTML));
      } else {
        lines.push(msg.contentText);
      }

      // Attachments
      if (msg.attachments?.length > 0) {
        lines.push('');
        msg.attachments.forEach(att => {
          if (att.type === 'image') {
            lines.push(`![${att.alt || 'attached image'}](${att.src})`);
          }
        });
      }

      lines.push('');
      lines.push('---');
      lines.push('');
    });

    return lines.join('\n');
  },

  // Export as PDF (via print dialog)
  toPDF(conversation) {
    // Create HTML document for printing
    const html = this.toPrintableHTML(conversation);

    // Create hidden iframe
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;top:-10000px;left:-10000px;width:1px;height:1px;';
    document.body.appendChild(iframe);

    // Write content to iframe
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    // Wait for content to load, then print
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow.print();
        // Clean up after print dialog closes
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 250);
    };
  },

  // Generate printable HTML
  toPrintableHTML(conversation) {
    const messages = conversation.messages.map(msg => {
      const isUser = msg.role === 'user';
      const senderClass = isUser ? 'user' : 'assistant';
      const senderName = isUser ? 'You' : conversation.connector;

      let content = msg.contentHTML || this.escapeHTML(msg.contentText);

      // Add attachments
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

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${this.escapeHTML(conversation.title)}</title>
  <style>
    @media print {
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 11pt;
        line-height: 1.5;
        color: #1a1a1a;
        max-width: 800px;
        margin: 0 auto;
        padding: 20px;
      }
      .header {
        margin-bottom: 30px;
        padding-bottom: 15px;
        border-bottom: 2px solid #e0e0e0;
      }
      .header h1 {
        font-size: 18pt;
        margin: 0 0 10px 0;
      }
      .header .meta {
        font-size: 9pt;
        color: #666;
      }
      .message {
        margin-bottom: 20px;
        padding-bottom: 15px;
        border-bottom: 1px solid #eee;
      }
      .sender {
        font-weight: bold;
        margin-bottom: 8px;
      }
      .user .sender { color: #0066cc; }
      .assistant .sender { color: #2e7d32; }
      .content {
        white-space: pre-wrap;
      }
      .content pre {
        background: #f5f5f5;
        padding: 10px;
        border-radius: 4px;
        overflow-x: auto;
        font-size: 9pt;
      }
      .content code {
        background: #f0f0f0;
        padding: 2px 4px;
        border-radius: 3px;
        font-size: 9pt;
      }
      .attachment {
        font-style: italic;
        color: #666;
      }
      @page {
        margin: 1in;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${this.escapeHTML(conversation.title)}</h1>
    <div class="meta">
      Source: ${conversation.connector} |
      <a href="${conversation.url}">${conversation.url}</a>
    </div>
  </div>
  ${messages}
</body>
</html>`;
  },

  escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  // Download file helper
  downloadFile(content, filename, mimeType = 'text/plain') {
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
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Exporter };
}
