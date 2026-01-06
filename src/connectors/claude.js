// Claude Connector - DOM-based conversation extraction
// Domain: claude.ai

const ClaudeConnector = {
  name: "Claude",

  // Check if we're on a conversation page
  isConversationPage() {
    return window.location.pathname.startsWith('/chat/') &&
           window.location.pathname.length > 6; // /chat/ + at least 1 char
  },

  // Get conversation title from the page
  getTitle() {
    // Try the chat title button first
    const titleButton = document.querySelector('[data-testid="chat-title-button"]');
    if (titleButton) {
      const titleEl = titleButton.querySelector('.truncate');
      if (titleEl && titleEl.textContent.trim()) {
        return titleEl.textContent.trim();
      }
    }
    // Fallback: document title (usually "Claude" or "Chat - Claude")
    const docTitle = document.title;
    if (docTitle && docTitle !== 'Claude') {
      return docTitle.replace(/\s*[-–—]\s*Claude$/, '').trim() || 'Untitled Conversation';
    }
    return 'Untitled Conversation';
  },

  // Extract all messages from the DOM
  getMessages() {
    const messages = [];

    // Find all message containers
    // User messages have data-testid="user-message"
    // Assistant messages have data-is-streaming attribute and .font-claude-response

    const messageContainers = document.querySelectorAll('[data-test-render-count]');

    messageContainers.forEach((container, index) => {
      // Check if this is a user message
      const userMessageEl = container.querySelector('[data-testid="user-message"]');
      if (userMessageEl) {
        const messageData = {
          index,
          role: 'user',
          contentHTML: '',
          contentText: '',
          attachments: []
        };

        // Get user message text
        const textEl = userMessageEl.querySelector('p.whitespace-pre-wrap');
        if (textEl) {
          messageData.contentText = textEl.innerText.trim();
          messageData.contentHTML = textEl.innerHTML;
        } else {
          // Fallback: get all text content
          messageData.contentText = userMessageEl.innerText.trim();
          messageData.contentHTML = userMessageEl.innerHTML;
        }

        // Check for image attachments in user messages
        const images = container.querySelectorAll('img[alt]');
        images.forEach(img => {
          if (img.src && !img.src.includes('data:image/svg')) {
            messageData.attachments.push({
              type: 'image',
              src: img.src,
              alt: img.alt || 'attached image'
            });
          }
        });

        if (messageData.contentText || messageData.attachments.length > 0) {
          messages.push(messageData);
        }
        return;
      }

      // Check if this is an assistant message
      const assistantEl = container.querySelector('[data-is-streaming]');
      if (assistantEl) {
        const messageData = {
          index,
          role: 'assistant',
          contentHTML: '',
          contentText: '',
          attachments: []
        };

        // Get assistant message content from .standard-markdown or .progressive-markdown
        const markdownEl = assistantEl.querySelector('.standard-markdown, .progressive-markdown');
        if (markdownEl) {
          messageData.contentHTML = markdownEl.innerHTML;
          messageData.contentText = markdownEl.innerText.trim();
        } else {
          // Fallback: try .font-claude-response
          const responseEl = assistantEl.querySelector('.font-claude-response');
          if (responseEl) {
            messageData.contentHTML = responseEl.innerHTML;
            messageData.contentText = responseEl.innerText.trim();
          }
        }

        if (messageData.contentText) {
          messages.push(messageData);
        }
      }
    });

    return messages;
  },

  // Main extraction function
  getConversation() {
    if (!this.isConversationPage()) {
      return null;
    }

    return {
      connector: this.name,
      title: this.getTitle(),
      messages: this.getMessages(),
      url: window.location.href
    };
  }
};

// Register connector globally so content script can access it
window.__saveChatConnector = ClaudeConnector;
