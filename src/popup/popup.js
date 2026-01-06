// Popup script - handles UI interaction and messaging

const statusEl = document.getElementById('status');
const btnTxt = document.getElementById('btn-txt');
const btnMd = document.getElementById('btn-md');
const btnPdf = document.getElementById('btn-pdf');

let currentTabId = null;

// Initialize popup
async function init() {
  try {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTabId = tab.id;

    // Check if we're on a supported page
    const response = await chrome.tabs.sendMessage(currentTabId, { action: 'detect' });

    if (response?.detected) {
      statusEl.textContent = `Ready: ${response.connector}`;
      statusEl.className = 'status success';
      enableButtons();
    } else {
      statusEl.textContent = 'No chatbot detected on this page';
      statusEl.className = 'status error';
    }
  } catch {
    // Content script not loaded or page not supported - this is expected
    statusEl.textContent = 'Not a supported chatbot page';
    statusEl.className = 'status error';
  }
}

function enableButtons() {
  btnTxt.disabled = false;
  btnMd.disabled = false;
  btnPdf.disabled = false;
}

function setExporting(format) {
  statusEl.textContent = `Exporting as ${format}...`;
  statusEl.className = 'status';
  btnTxt.disabled = true;
  btnMd.disabled = true;
  btnPdf.disabled = true;
}

function setDone() {
  statusEl.textContent = 'Export complete!';
  statusEl.className = 'status success';
  enableButtons();
}

function setError(message) {
  statusEl.textContent = message;
  statusEl.className = 'status error';
  enableButtons();
}

// Export handler
async function handleExport(format, label) {
  setExporting(label);
  try {
    const response = await chrome.tabs.sendMessage(currentTabId, { action: 'export', format });
    if (response?.success) {
      setDone();
    } else {
      setError(response?.error || 'Export failed');
    }
  } catch (error) {
    setError('Export failed: ' + error.message);
  }
}

btnTxt.addEventListener('click', () => handleExport('txt', 'TXT'));
btnMd.addEventListener('click', () => handleExport('md', 'Markdown'));
btnPdf.addEventListener('click', () => handleExport('pdf', 'PDF'));

// Initialize on load
init();
