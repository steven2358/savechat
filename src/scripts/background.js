// Background service worker
// Minimal - most logic is in content scripts

// Optional: Log when extension is installed/updated
chrome.runtime.onInstalled.addListener((details) => {
  console.log('SaveChat installed:', details.reason);
});
