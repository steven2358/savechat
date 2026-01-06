// ChatGPT Connector - DOM-based conversation extraction
// Domains: chatgpt.com, chat.openai.com

const ChatGPTConnector = {
  name: "ChatGPT",

  // Check if we're on a conversation page
  isConversationPage() {
    return window.location.pathname.startsWith('/c/') ||
           document.querySelector('article[data-testid^="conversation-turn"]') !== null;
  },

  // Get conversation title from the page
  getTitle() {
    // Try the document title first (usually "ChatGPT - [title]" or just the title)
    const docTitle = document.title;
    if (docTitle && docTitle !== 'ChatGPT') {
      return docTitle.replace(/^ChatGPT\s*[-–—]\s*/, '').trim();
    }
    // Fallback: try to get from sidebar (active conversation)
    const activeNav = document.querySelector('nav [aria-selected="true"]');
    if (activeNav) {
      return activeNav.textContent.trim();
    }
    return 'Untitled Conversation';
  },

  // Extract all messages from the DOM
  getMessages() {
    const messages = [];
    const articles = document.querySelectorAll('article[data-testid^="conversation-turn"]');

    // Fix: Temporarily disable content-visibility to force rendering
    articles.forEach(article => {
      article.style.contentVisibility = 'visible';
    });

    // Force browser to recalculate layout
    document.body.offsetHeight;

    articles.forEach((article, index) => {
      const role = article.getAttribute('data-turn');
      if (!role) return;

      const messageData = {
        index,
        role: role === 'user' ? 'user' : 'assistant',
        contentHTML: '',
        contentText: '',
        attachments: []
      };

      if (role === 'user') {
        // User message: look for .whitespace-pre-wrap inside the bubble
        const textEl = article.querySelector('.whitespace-pre-wrap');
        if (textEl) {
          messageData.contentText = textEl.innerText.trim();
          messageData.contentHTML = textEl.innerHTML;
        }
        // Check for images
        const images = article.querySelectorAll('img[alt="Uploaded image"]');
        images.forEach(img => {
          messageData.attachments.push({
            type: 'image',
            src: img.src,
            alt: img.alt
          });
        });
      } else {
        // Assistant message: look for .markdown.prose
        const markdownEl = article.querySelector('.markdown.prose');
        if (markdownEl) {
          messageData.contentHTML = markdownEl.innerHTML;
          messageData.contentText = markdownEl.innerText.trim();
        } else {
          // Fallback: get any text content
          const textEl = article.querySelector('[data-message-author-role="assistant"]');
          if (textEl) {
            messageData.contentHTML = textEl.innerHTML;
            messageData.contentText = textEl.innerText.trim();
          }
        }
      }

      // Only add if we have content
      if (messageData.contentText || messageData.attachments.length > 0) {
        messages.push(messageData);
      }
    });

    // Restore original content-visibility
    articles.forEach(article => {
      article.style.contentVisibility = '';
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
window.__saveChatConnector = ChatGPTConnector;
