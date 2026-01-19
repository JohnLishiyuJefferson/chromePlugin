// Content Script - 负责注入脚本和与 background 通信
console.log('[Gemini Audio Capture] Content script 已加载');

// 注入页面脚本
function injectScript() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('injected.js');
  script.onload = function () {
    this.remove();
  };
  (document.head || document.documentElement).appendChild(script);
  console.log('[Gemini Audio Capture] 注入脚本已添加到页面');
}

// 立即注入
injectScript();

// 监听来自注入脚本的音频捕获事件
window.addEventListener('gemini-audio-captured', function (event) {
  const audioInfo = event.detail;
  console.log('[Gemini Audio Capture] Content script 收到音频:', audioInfo.id);

  // 发送给 background script 存储
  chrome.runtime.sendMessage(
    {
      type: 'AUDIO_CAPTURED',
      audio: audioInfo
    },
    (response) => {
      if (chrome.runtime.lastError) {
        console.error(
          '[Gemini Audio Capture] 发送消息失败:',
          chrome.runtime.lastError
        );
      } else {
        console.log(
          '[Gemini Audio Capture] 消息已发送到 background:',
          response
        );
      }
    }
  );
});

console.log('[Gemini Audio Capture] 事件监听器已设置');
