/**
 * content.js (YouTube Side)
 * Periodically sends the current video playback time and URL to the background script.
 */

function broadcastTime() {
  const video = document.querySelector('video');
  if (video && !video.paused) {
    chrome.runtime
      .sendMessage({
        type: 'YOUTUBE_TIME_UPDATE',
        time: video.currentTime,
        url: window.location.href
      })
      .catch((err) => {
        // Ignore errors if background is not listening
      });
  }
}

// Check every 500ms
setInterval(broadcastTime, 500);

console.log(
  '[YouTube Sync] Content script active. Broadcasting time updates...'
);
