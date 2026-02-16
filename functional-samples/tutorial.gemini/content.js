// Content Script - 注入脚本和耳机按钮
console.log('[Gemini Audio Capture] Content script 已加载');

// ==================== 脚本注入 ====================
function injectScript() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('injected.js');
  script.onload = function () {
    this.remove();
  };
  (document.head || document.documentElement).appendChild(script);
  console.log('[Gemini Audio Capture] 注入脚本已添加');
}

injectScript();

// ==================== 监听音频捕获 ====================
window.addEventListener('gemini-audio-captured', function (event) {
  const audioInfo = event.detail;
  console.log(
    '[Gemini Audio Capture] 收到音频:',
    audioInfo.id,
    '大小:',
    audioInfo.size
  );

  chrome.runtime.sendMessage(
    { type: 'AUDIO_CAPTURED', audio: audioInfo },
    (response) => {
      if (chrome.runtime.lastError) {
        console.error(
          '[Gemini Audio Capture] 保存失败:',
          chrome.runtime.lastError
        );
        return;
      }
      if (response && response.success) {
        console.log('[Gemini Audio Capture] 音频已保存');
        showToast('🎵 音频已保存，可在插件中播放');
      }
    }
  );
});

// ==================== 耳机按钮 ====================
function observeResponses() {
  const observer = new MutationObserver(() => {
    setTimeout(addButtonsToResponses, 300);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  setTimeout(addButtonsToResponses, 1000);
}

function addButtonsToResponses() {
  const buttons = document.querySelectorAll(
    'button[aria-label*="更多"], button[aria-label*="More"], button[aria-label*="选项"]'
  );
  buttons.forEach((btn) => {
    const parent = btn.parentElement;
    if (parent && !parent.querySelector('.audio-save-btn')) {
      addSaveButton(parent, btn);
    }
  });
}

function addSaveButton(container, moreBtn) {
  const existing = container.querySelector('button');
  if (!existing) return;

  // 获取图标颜色
  const icon = existing.querySelector('mat-icon, svg');
  let color = '#000';
  if (icon) {
    const s = getComputedStyle(icon);
    color = s.color || s.fill || '#000';
  }
  if (color === 'rgb(128, 128, 128)' || color.includes('128')) {
    const bg = getComputedStyle(document.body).backgroundColor;
    color = bg.includes('255') ? '#000' : '#fff';
  }

  const btn = document.createElement('button');
  btn.className = existing.className + ' audio-save-btn';
  btn.setAttribute('aria-label', '朗读并保存');
  btn.title = '朗读并保存音频';
  btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" style="fill:${color}">
    <path d="M12 1c-4.97 0-9 4.03-9 9v7c0 1.66 1.34 3 3 3h3v-8H5v-2c0-3.87 3.13-7 7-7s7 3.13 7 7v2h-4v8h3c1.66 0 3-1.34 3-3v-7c0-4.97-4.03-9-9-9z"/>
  </svg>`;
  btn.style.cssText = `display:inline-flex;align-items:center;justify-content:center;`;

  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();

    showToast('🎧 正在启动朗读...');

    // 打开菜单并点击听回复
    moreBtn.click();
    const listenBtn = await findListenBtn();
    if (listenBtn) {
      listenBtn.click();
    } else {
      showToast('❌ 未找到朗读按钮');
      document.body.click();
    }
  });

  moreBtn.parentNode.insertBefore(btn, moreBtn);
}

function findListenBtn() {
  return new Promise((resolve) => {
    let tries = 0;
    const check = () => {
      const items = document.querySelectorAll(
        '[role="menuitem"], .mat-mdc-menu-item'
      );
      for (const item of items) {
        const label = item.getAttribute('aria-label') || '';
        const text = item.textContent || '';
        // 匹配多种可能的文本：朗读、听回复、Listen、文字转语音
        if (
          text.includes('朗读') ||
          text.includes('听回复') ||
          label.includes('朗读') ||
          label.includes('文字转语音') ||
          label.includes('Listen') ||
          label.includes('Read aloud')
        ) {
          resolve(item);
          return;
        }
      }
      if (++tries < 20) setTimeout(check, 100);
      else resolve(null);
    };
    setTimeout(check, 100);
  });
}

// ==================== Toast 提示 ====================
function showToast(msg) {
  const old = document.querySelector('.audio-capture-toast');
  if (old) old.remove();

  // 添加样式（如果还没有）
  if (!document.querySelector('#audio-capture-toast-style')) {
    const style = document.createElement('style');
    style.id = 'audio-capture-toast-style';
    style.textContent = `
      @keyframes toastFade {
        0% { opacity: 0; transform: translateX(-50%) translateY(20px); }
        10% { opacity: 1; transform: translateX(-50%) translateY(0); }
        90% { opacity: 1; }
        100% { opacity: 0; }
      }
      .audio-capture-toast {
        position: fixed;
        bottom: 80px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0,0,0,0.85);
        color: #fff;
        padding: 10px 20px;
        border-radius: 20px;
        font-size: 13px;
        z-index: 2147483647;
        animation: toastFade 2.5s ease forwards;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      }
    `;
    document.head.appendChild(style);
  }

  const t = document.createElement('div');
  t.className = 'audio-capture-toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

// ==================== 初始化 ====================
function init() {
  if (document.body) {
    observeResponses();
  } else {
    document.addEventListener('DOMContentLoaded', observeResponses);
  }
}

init();
console.log('[Gemini Audio Capture] 初始化完成');

// ==================== 全局快捷键 ====================
// 监听键盘事件，即使焦点在网页上也能控制侧面板音频播放
document.addEventListener('keydown', (e) => {
  // 只处理 Alt 键组合（不与系统快捷键冲突）
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) {
    return;
  }

  // 如果焦点在输入框等可编辑元素上，不处理
  const target = e.target;
  if (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable
  ) {
    return;
  }

  let action = null;

  switch (e.code) {
    case 'Space':
      // Alt+Space: 播放/暂停
      action = 'TOGGLE_PLAY';
      break;
    case 'ArrowLeft':
      // Alt+Left: 后退5秒
      action = 'SKIP_BACK';
      break;
    case 'ArrowRight':
      // Alt+Right: 前进5秒
      action = 'SKIP_FORWARD';
      break;
  }

  if (action) {
    e.preventDefault();
    chrome.runtime.sendMessage({
      type: 'AUDIO_CONTROL',
      action: action
    });
  }
});
