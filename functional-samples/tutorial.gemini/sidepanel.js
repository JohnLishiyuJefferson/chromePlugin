// Side Panel Script - 播放控制
document.addEventListener('DOMContentLoaded', init);

const audioPlayer = document.getElementById('audioPlayer');
const playPauseBtn = document.getElementById('playPauseBtn');
const skipBackBtn = document.getElementById('skipBackBtn');
const skipForwardBtn = document.getElementById('skipForwardBtn');
const progressBar = document.getElementById('progressBar');
const currentTimeEl = document.getElementById('currentTime');
const durationEl = document.getElementById('duration');
const speedSelect = document.getElementById('speedSelect');
const playerSection = document.getElementById('playerSection');
const currentAudioName = document.getElementById('currentAudioName');
const audioList = document.getElementById('audioList');
const audioCount = document.getElementById('audioCount');
const statusEl = document.getElementById('status');
const refreshBtn = document.getElementById('refreshBtn');
const clearBtn = document.getElementById('clearBtn');

let currentAudioId = null;
let audios = [];

async function init() {
  console.log('[SidePanel] 初始化');
  await loadAudios();
  setupEventListeners();

  // 监听存储变化，自动刷新
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.capturedAudios) {
      console.log('[SidePanel] 检测到音频变化，刷新列表');
      loadAudios();
    }

    // 监听音频控制操作（全局快捷键）
    if (area === 'local' && changes.audioControlAction) {
      const action = changes.audioControlAction.newValue?.action;
      if (action) {
        handleAudioControl(action);
      }
    }
  });
}

function setupEventListeners() {
  // 播放/暂停
  playPauseBtn.addEventListener('click', togglePlayPause);

  // 后退5秒
  skipBackBtn.addEventListener('click', () => {
    audioPlayer.currentTime = Math.max(0, audioPlayer.currentTime - 2);
    // 如果当前是暂停状态，则继续播放
    if (audioPlayer.paused) {
      audioPlayer.play();
    }
  });

  // 前进5秒
  skipForwardBtn.addEventListener('click', () => {
    if (audioPlayer.duration) {
      audioPlayer.currentTime = Math.min(
        audioPlayer.duration,
        audioPlayer.currentTime + 2
      );
    }
    // 如果当前是暂停状态，则继续播放
    if (audioPlayer.paused) {
      audioPlayer.play();
    }
  });

  // 进度条
  progressBar.addEventListener('input', seekAudio);

  // 播放速度
  speedSelect.addEventListener('change', changeSpeed);

  // 音频事件
  audioPlayer.addEventListener('timeupdate', updateProgress);
  audioPlayer.addEventListener('loadedmetadata', updateDuration);
  audioPlayer.addEventListener('ended', onAudioEnded);
  audioPlayer.addEventListener('play', () => {
    playPauseBtn.textContent = '⏸️';
  });
  audioPlayer.addEventListener('pause', () => {
    playPauseBtn.textContent = '▶️';
  });

  // 刷新
  refreshBtn.addEventListener('click', loadAudios);

  // 清除全部
  clearBtn.addEventListener('click', clearAllAudios);

  // 键盘快捷键
  document.addEventListener('keydown', (e) => {
    // 如果焦点在输入框或其他可编辑元素上，则不处理快捷键
    if (
      e.target.tagName === 'INPUT' ||
      e.target.tagName === 'TEXTAREA' ||
      e.target.isContentEditable
    ) {
      return;
    }

    switch (e.code) {
      case 'ArrowLeft':
        // 左箭头：后退5秒
        e.preventDefault();
        skipBackBtn.click();
        break;
      case 'ArrowRight':
        // 右箭头：前进5秒
        e.preventDefault();
        skipForwardBtn.click();
        break;
      case 'Space':
        // 空格：播放/暂停
        e.preventDefault();
        playPauseBtn.click();
        break;
    }
  });
}

async function loadAudios() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_AUDIOS' });
    if (response && response.success) {
      audios = response.audios || [];
      renderAudioList();
    }
  } catch (error) {
    console.error('[SidePanel] 加载失败:', error);
  }
}

function renderAudioList() {
  audioCount.textContent = audios.length;

  if (audios.length === 0) {
    audioList.innerHTML = `
      <div class="empty-state">
        <p>暂无保存的音频</p>
        <p class="hint">在 Gemini 页面点击回复旁的 🎧 按钮</p>
      </div>
    `;
    return;
  }

  audioList.innerHTML = audios
    .map(
      (audio, index) => `
    <div class="audio-item ${audio.id === currentAudioId ? 'active' : ''}" 
         data-id="${audio.id}">
      <span class="audio-icon">🎵</span>
      <div class="audio-info">
        <div class="audio-name">音频 ${index + 1}</div>
        <div class="audio-meta">${formatSize(audio.size)} · ${formatTime(audio.timestamp)}</div>
      </div>
      <div class="audio-actions">
        <button class="download-btn" data-id="${audio.id}" title="下载">📥</button>
        <button class="delete-btn" data-id="${audio.id}" title="删除">🗑️</button>
      </div>
    </div>
  `
    )
    .join('');

  // 绑定点击事件
  audioList.querySelectorAll('.audio-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (
        e.target.classList.contains('download-btn') ||
        e.target.classList.contains('delete-btn')
      ) {
        return;
      }
      playAudio(item.dataset.id);
    });
  });

  // 下载按钮
  audioList.querySelectorAll('.download-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      downloadAudio(btn.dataset.id);
    });
  });

  // 删除按钮
  audioList.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteAudio(btn.dataset.id);
    });
  });
}

function playAudio(audioId) {
  const audio = audios.find((a) => a.id === audioId);
  if (!audio) return;

  currentAudioId = audioId;
  audioPlayer.src = audio.data;
  audioPlayer.playbackRate = parseFloat(speedSelect.value);
  audioPlayer.play();

  playerSection.classList.remove('hidden');
  currentAudioName.textContent = `音频 ${audios.indexOf(audio) + 1}`;

  renderAudioList();
}

function togglePlayPause() {
  if (audioPlayer.paused) {
    audioPlayer.play();
  } else {
    audioPlayer.pause();
  }
}

function stopPlayback() {
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  playPauseBtn.textContent = '▶️';
}

function seekAudio() {
  const time = (progressBar.value / 100) * audioPlayer.duration;
  audioPlayer.currentTime = time;
}

function changeSpeed() {
  audioPlayer.playbackRate = parseFloat(speedSelect.value);
}

function updateProgress() {
  if (audioPlayer.duration) {
    const progress = (audioPlayer.currentTime / audioPlayer.duration) * 100;
    progressBar.value = progress;
    currentTimeEl.textContent = formatDuration(audioPlayer.currentTime);
  }
}

function updateDuration() {
  durationEl.textContent = formatDuration(audioPlayer.duration);
}

function onAudioEnded() {
  playPauseBtn.textContent = '▶️';
  progressBar.value = 0;
}

function downloadAudio(audioId) {
  const audio = audios.find((a) => a.id === audioId);
  if (!audio) return;

  const link = document.createElement('a');
  link.href = audio.data;
  link.download = `gemini-audio-${audioId}.${getExtension(audio.type)}`;
  link.click();

  showStatus('下载已开始', 'success');
}

async function deleteAudio(audioId) {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'DELETE_AUDIO',
      audioId: audioId
    });
    if (response && response.success) {
      if (currentAudioId === audioId) {
        stopPlayback();
        playerSection.classList.add('hidden');
        currentAudioId = null;
      }
      await loadAudios();
      showStatus('已删除', 'success');
    }
  } catch (error) {
    showStatus('删除失败', 'error');
  }
}

async function clearAllAudios() {
  if (!confirm('确定要清除所有音频吗？')) return;

  try {
    const response = await chrome.runtime.sendMessage({ type: 'CLEAR_AUDIOS' });
    if (response && response.success) {
      stopPlayback();
      playerSection.classList.add('hidden');
      currentAudioId = null;
      await loadAudios();
      showStatus('已清除', 'success');
    }
  } catch (error) {
    showStatus('清除失败', 'error');
  }
}

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = 'status ' + type;
  setTimeout(() => {
    statusEl.className = 'status';
  }, 2000);
}

// 工具函数
function formatSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatTime(timestamp) {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDuration(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getExtension(mimeType) {
  const map = {
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/wav': 'wav',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm'
  };
  return map[mimeType] || 'webm';
}

// 处理音频控制操作（响应全局快捷键）
function handleAudioControl(action) {
  console.log('[SidePanel] 收到音频控制:', action);

  switch (action) {
    case 'TOGGLE_PLAY':
      playPauseBtn.click();
      break;
    case 'SKIP_BACK':
      skipBackBtn.click();
      break;
    case 'SKIP_FORWARD':
      skipForwardBtn.click();
      break;
  }
}
