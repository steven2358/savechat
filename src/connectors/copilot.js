// Microsoft Copilot Connector - DOM-based conversation extraction
// Domain: copilot.microsoft.com

const CopilotConnector = {
  name: "Copilot",

  // Check if we're on a conversation page
  isConversationPage() {
    // URL pattern: /chats/{id}
    return window.location.pathname.startsWith('/chats/') &&
           window.location.pathname.length > 7;
  },

  // Get conversation title from sidebar
  getTitle() {
    // Try sidebar: selected conversation has aria-selected="true"
    const selectedConv = document.querySelector('[role="option"][aria-selected="true"]');
    if (selectedConv) {
      // Title is in the <p class="truncate"> element or its title attribute
      const titleEl = selectedConv.querySelector('p.truncate');
      if (titleEl) {
        const title = titleEl.getAttribute('title') || titleEl.textContent;
        if (title && title.trim()) {
          return title.trim();
        }
      }
    }
    // Fallback: document title
    const docTitle = document.title;
    if (docTitle && docTitle !== 'Copilot' && docTitle !== 'Microsoft Copilot') {
      return docTitle.replace(/\s*[-–—]\s*(Copilot|Microsoft Copilot)$/, '').trim();
    }
    // Last fallback: first user message (truncated)
    const firstUserMessage = document.querySelector('[data-content="user-message"]');
    if (firstUserMessage) {
      const text = firstUserMessage.innerText.trim();
      if (text) {
        return text.length > 60 ? text.slice(0, 60) + '...' : text;
      }
    }
    return 'Copilot Conversation';
  },

  // Extract all messages from the DOM
  getMessages() {
    const messages = [];

    // Find all user message containers (articles with id ending in -user-message)
    const userArticles = document.querySelectorAll('[id$="-user-message"][role="article"]');
    // Find all AI message containers
    const aiArticles = document.querySelectorAll('[data-testid="ai-message"]');

    // Build a list of all messages with their positions in DOM order
    const allMessages = [];

    userArticles.forEach(article => {
      const userMessage = article.querySelector('[data-content="user-message"]');
      if (userMessage) {
        allMessages.push({
          element: article,
          role: 'user',
          contentText: userMessage.innerText.trim(),
          contentHTML: userMessage.innerHTML
        });
      }
    });

    aiArticles.forEach(article => {
      // Content is in div with id ending in -content-0 (or similar)
      const contentDiv = article.querySelector('[id$="-content-0"]');
      if (contentDiv) {
        allMessages.push({
          element: article,
          role: 'assistant',
          contentText: contentDiv.innerText.trim(),
          contentHTML: contentDiv.innerHTML
        });
      }
    });

    // Sort by DOM position to get chronological order
    allMessages.sort((a, b) => {
      const position = a.element.compareDocumentPosition(b.element);
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });

    // Convert to message format
    allMessages.forEach((msg, index) => {
      const messageData = {
        index,
        role: msg.role,
        contentText: msg.contentText,
        contentHTML: msg.contentHTML,
        attachments: []
      };

      // Check for image attachments in user messages
      if (msg.role === 'user') {
        const images = msg.element.querySelectorAll('img[src]');
        images.forEach(img => {
          if (img.src && !img.src.startsWith('data:image/svg')) {
            messageData.attachments.push({
              type: 'image',
              src: img.src,
              alt: img.alt || 'attached image'
            });
          }
        });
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
window.__saveChatConnector = CopilotConnector;
