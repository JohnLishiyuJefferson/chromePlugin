/**
 * Bridge script injected into the Web App (localhost).
 * It listens for messages from the extension's background script
 * and relays them to the Web App's window object via postMessage.
 */
console.log('[Extension Bridge] Loaded on Web App');

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'YOUTUBE_TIME_UPDATE') {
    // Relay to the React app
    window.postMessage(
      {
        source: 'youtube-sync-extension',
        type: 'stt_sync',
        time: message.time,
        url: message.url
      },
      '*'
    );
  }
});
