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
  // document.head.appendChild(style);
}

// 注入字幕样式
injectSubtitleStyle();

let lastText = '';
let lastProcessedText = '';

// 我日你妈做个这也不容易啊，，，主要就是，网站自动更新的字幕会闪烁出现。因为请求了服务器得到的字幕会比网站自动给出的字幕加载更慢，因此会出现闪烁。
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (
        node.nodeType === 1 &&
        node.classList.contains('player-timedtext-text-container')
      ) {
        const originalText = node.innerText;
        // —— 去重判断：如果和上次处理的文本一致，就跳过
        if (originalText === lastText) {
          // console.log('与上次文本相同，跳过处理：', originalText);
          // node.innerText = lastProcessedText;
          return;
        }
        // node.style.visibility = 'hidden'; // 很神奇，要是先设置为hidden再读取text就会读取不到。
        lastText = originalText;
        fetch('http://127.0.0.1:8000/parseJa', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ text: originalText })
        })
          .then((response) => {
            if (!response.ok) {
              throw new Error(`Server responded ${response.status}`);
            }
            // 假设服务器返回的是 text/plain
            return response.text();
          })
          .then((processedText) => {
            // ======= 2.2 拿到本地服务器返回的 processedText 后，把它当作新的字幕显示 =======
            // node.innerText = processedText;
            console.log('processedText:', processedText);
            // node.innerText = processedText;
            // lastProcessedText = processedText;
          })
          .catch((err) => {
            console.error('本地服务器处理字幕时出错:', err);
            // 如果出错，你可以保留原文或加个错误提示，例如：
            // node.innerText = `[错误] ${originalText}`;
          })
          .finally(() => {
            // node.style.visibility = 'visible';
          });
        // const modifiedText = '🐶喜欢🐷:' + originalText;
        // node.innerText = modifiedText;
      }
    });
  });
});

observer.observe(document.body, { childList: true, subtree: true });
