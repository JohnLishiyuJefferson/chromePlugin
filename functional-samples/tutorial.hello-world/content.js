// content.js

function injectSubtitleStyle() {
  const style = document.createElement('style');
  style.innerHTML = `
    /* 外部容器，居中到底部 */
    .player-timedtext {
      position: absolute !important;
      bottom: 15% !important;
      width: 100% !important;
      display: flex !important;
      justify-content: center !important;
      align-items: flex-end !important;
      pointer-events: none !important;
      z-index: 9999 !important;
    }

    /* 清除所有 player-timedtext 下 div 的自动布局 */
    .player-timedtext > div {
      position: static !important;
      top: auto !important;
      left: auto !important;
      transform: none !important;
      display: flex !important;
      justify-content: center !important;
      width: auto !important;
    }

    /* 字幕块样式 */
    .player-timedtext-text-container {
      position: relative !important;
      display: inline-block !important;
      background: rgba(0, 0, 0, 0.6) !important;
      padding: 4px 8px !important;
      border-radius: 6px !important;
      text-align: center !important;
      font-size: 40px !important;
      font-family: "Segoe UI", "Helvetica Neue", sans-serif !important;
      color: white !important;
      text-shadow: 2px 2px 4px black !important;
      max-width: 80% !important;
      width: auto !important;
      height: auto !important;
      line-height: 1.4 !important;
      white-space: pre-wrap !important;
      overflow-wrap: break-word !important;
      pointer-events: none !important;
    }
  `;
  document.head.appendChild(style);
}

// 注入字幕样式
injectSubtitleStyle();

const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (
        node.nodeType === 1 &&
        node.classList.contains('player-timedtext-text-container')
      ) {
        const originalText = node.innerText;
        // if (originalText.includes('2333')) return;
        const modifiedText = '🐶喜欢🐷:' + originalText;
        node.innerText = modifiedText;
      }
    });
  });
});

observer.observe(document.body, { childList: true, subtree: true });
