// Microsoft Copilot M365 Connector - DOM-based conversation extraction
// Domain: m365.cloud.microsoft

const CopilotM365Connector = {
  name: "Copilot M365",

  // Check if we're on a conversation page (Copilot chats don't have unique URLs)
  isConversationPage() {
    // Check for the chat container and at least one message
    const chatContainer = document.querySelector('.fai-CopilotChat, [role="feed"]');
    const hasMessages = document.querySelector('[data-testid="chatQuestion"], [data-testid="copilot-message-div"]');
    return !!(chatContainer && hasMessages);
  },

  // Get conversation title from the breadcrumb
  getTitle() {
    // Try the breadcrumb item with aria-label
    const breadcrumbItem = document.querySelector('.fui-BreadcrumbItem[aria-label]');
    if (breadcrumbItem) {
      const title = breadcrumbItem.getAttribute('aria-label');
      if (title && title.trim()) {
        return title.trim();
      }
    }
    // Fallback: try text content of breadcrumb
    const breadcrumbText = document.querySelector('.fui-BreadcrumbItem');
    if (breadcrumbText && breadcrumbText.textContent.trim()) {
      return breadcrumbText.textContent.trim();
    }
    // Last fallback
    return 'Copilot Conversation';
  },

  // Extract all messages from the DOM
  getMessages() {
    const messages = [];

    // Find all message containers
    const messageContainers = document.querySelectorAll('[data-testid="m365-chat-llm-web-ui-chat-message"]');

    messageContainers.forEach((container, index) => {
      // Check for user message
      const userQuestion = container.querySelector('[data-testid="chatQuestion"]');
      if (userQuestion) {
        const chatOutput = userQuestion.querySelector('[data-testid="chatOutput"]');
        if (chatOutput) {
          const messageData = {
            index: messages.length,
            role: 'user',
            contentText: chatOutput.innerText.trim(),
            contentHTML: chatOutput.innerHTML,
            attachments: []
          };

          // Check for image attachments
          const images = userQuestion.querySelectorAll('img[src]');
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

      // Check for Copilot/bot message
      const copilotMessage = container.querySelector('[data-testid="copilot-message-div"]');
      if (copilotMessage) {
        const markdownReply = copilotMessage.querySelector('[data-testid="markdown-reply"]');
        if (markdownReply) {
          const messageData = {
            index: messages.length,
            role: 'assistant',
            contentText: markdownReply.innerText.trim(),
            contentHTML: markdownReply.innerHTML,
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
window.__saveChatConnector = CopilotM365Connector;
