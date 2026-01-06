// Mistral AI Connector - DOM-based conversation extraction
// Domain: chat.mistral.ai

const MistralConnector = {
  name: "Mistral",

  // Check if we're on a conversation page
  isConversationPage() {
    // URL pattern: /chat/{uuid}
    return window.location.pathname.startsWith('/chat/') &&
           window.location.pathname.length > 6;
  },

  // Get conversation title from sidebar
  getTitle() {
    // Active conversation has data-active="true"
    const activeConv = document.querySelector('a[data-active="true"]');
    if (activeConv) {
      // Title is in a div with truncate class
      const titleEl = activeConv.querySelector('.truncate');
      if (titleEl && titleEl.textContent.trim()) {
        return titleEl.textContent.trim();
      }
    }
    // Fallback: document title
    const docTitle = document.title;
    if (docTitle && docTitle !== 'Mistral' && docTitle !== 'Le Chat') {
      return docTitle.replace(/\s*[-–—]\s*(Mistral|Le Chat)$/, '').trim();
    }
    // Last fallback: first user message (truncated)
    const firstUserMessage = document.querySelector('[data-message-author-role="user"] span.whitespace-pre-wrap');
    if (firstUserMessage) {
      const text = firstUserMessage.innerText.trim();
      if (text) {
        return text.length > 60 ? text.slice(0, 60) + '...' : text;
      }
    }
    return 'Mistral Conversation';
  },

  // Extract all messages from the DOM
  getMessages() {
    const messages = [];

    // Find all message containers
    const messageContainers = document.querySelectorAll('[data-message-author-role]');

    messageContainers.forEach((container, index) => {
      const role = container.getAttribute('data-message-author-role');

      const messageData = {
        index,
        role: role === 'user' ? 'user' : 'assistant',
        contentText: '',
        contentHTML: '',
        attachments: []
      };

      if (role === 'user') {
        // User message: content in span.whitespace-pre-wrap
        const textEl = container.querySelector('span.whitespace-pre-wrap');
        if (textEl) {
          messageData.contentText = textEl.innerText.trim();
          messageData.contentHTML = textEl.innerHTML;
        }
        // Check for image attachments
        const images = container.querySelectorAll('img[src]');
        images.forEach(img => {
          if (img.src && !img.src.startsWith('data:image/svg')) {
            messageData.attachments.push({
              type: 'image',
              src: img.src,
              alt: img.alt || 'attached image'
            });
          }
        });
      } else {
        // Assistant message: content in div[data-testid="text-message-part"]
        const contentEl = container.querySelector('[data-testid="text-message-part"]');
        if (contentEl) {
          messageData.contentHTML = contentEl.innerHTML;
          messageData.contentText = contentEl.innerText.trim();
        } else {
          // Fallback: try markdown-container-style class
          const markdownEl = container.querySelector('.markdown-container-style');
          if (markdownEl) {
            messageData.contentHTML = markdownEl.innerHTML;
            messageData.contentText = markdownEl.innerText.trim();
          }
        }
      }

      if (messageData.contentText || messageData.attachments.length > 0) {
        messages.push(messageData);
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
window.__saveChatConnector = MistralConnector;
