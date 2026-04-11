// background.js
chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Sync Extension installed.');
});

// Relay messages from YouTube tab to Web App tab
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'YOUTUBE_TIME_UPDATE') {
    // Find all tabs pointing to our app
    chrome.tabs.query({ url: '*://localhost/*' }, (tabs) => {
      tabs.forEach((tab) => {
        chrome.tabs.sendMessage(tab.id, message).catch((err) => {
          // It's fine if some tabs don't have the listener
          // console.log("Tab skip:", tab.id);
        });
      });
    });
  }
});
