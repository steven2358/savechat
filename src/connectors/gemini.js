// Google Gemini Connector - DOM-based conversation extraction
// Domain: gemini.google.com

const GeminiConnector = {
  name: "Gemini",

  // Check if we're on a conversation page
  isConversationPage() {
    // URL pattern: /app/{id}
    return window.location.pathname.startsWith('/app/') &&
           window.location.pathname.length > 5;
  },

  // Get conversation title from sidebar
  getTitle() {
    // Selected conversation has class "selected"
    const selectedConv = document.querySelector('.conversation.selected');
    if (selectedConv) {
      const titleEl = selectedConv.querySelector('.conversation-title');
      if (titleEl && titleEl.textContent.trim()) {
        return titleEl.textContent.trim();
      }
    }
    // Fallback: document title
    const docTitle = document.title;
    if (docTitle && docTitle !== 'Gemini') {
      return docTitle.replace(/\s*[-–—]\s*Gemini$/, '').trim();
    }
    // Last fallback: first user message (truncated)
    const firstUserMessage = document.querySelector('user-query .query-text');
    if (firstUserMessage) {
      const text = firstUserMessage.innerText.trim();
      if (text) {
        return text.length > 60 ? text.slice(0, 60) + '...' : text;
      }
    }
    return 'Gemini Conversation';
  },

  // Extract all messages from the DOM
  getMessages() {
    const messages = [];

    // Find all conversation containers (each contains a user query and model response)
    const conversationContainers = document.querySelectorAll('.conversation-container');

    conversationContainers.forEach((container) => {
      // Extract user message
      const userQuery = container.querySelector('user-query');
      if (userQuery) {
        const queryText = userQuery.querySelector('.query-text');
        if (queryText) {
          const messageData = {
            index: messages.length,
            role: 'user',
            contentText: queryText.innerText.trim(),
            contentHTML: queryText.innerHTML,
            attachments: []
          };

          // Check for image attachments
          const images = userQuery.querySelectorAll('img[src]');
          images.forEach(img => {
            if (img.src && !img.src.startsWith('data:image/svg')) {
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
        }
      }

      // Extract model response
      const modelResponse = container.querySelector('model-response');
      if (modelResponse) {
        const markdownContent = modelResponse.querySelector('.markdown.markdown-main-panel');
        if (markdownContent) {
          const messageData = {
            index: messages.length,
            role: 'assistant',
            contentText: markdownContent.innerText.trim(),
            contentHTML: markdownContent.innerHTML,
            attachments: []
          };

          if (messageData.contentText) {
            messages.push(messageData);
          }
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
window.__saveChatConnector = GeminiConnector;
