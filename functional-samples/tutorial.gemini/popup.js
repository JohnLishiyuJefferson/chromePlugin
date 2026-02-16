// Popup Script - 录制控制和音频播放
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
const recordBtn = document.getElementById('recordBtn');

let currentAudioId = null;
let audios = [];
let isRecording = false;

async function init() {
  console.log('[Popup] 初始化');
  await loadAudios();
  await checkRecordingStatus();
  setupEventListeners();
}

function setupEventListeners() {
  // 录制按钮
  recordBtn.addEventListener('click', toggleRecording);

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
}

async function checkRecordingStatus() {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'GET_RECORDING_STATUS'
    });
    if (response.success && response.isRecording) {
      setRecordingState(true);
    }
  } catch (err) {
    console.log('[Popup] 检查录制状态失败:', err);
  }
}

async function toggleRecording() {
  if (isRecording) {
    await stopRecording();
  } else {
    await startRecording();
  }
}

async function startRecording() {
  try {
    showStatus('正在启动录制...', 'info');

    // 获取当前标签页
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    if (!tab) {
      throw new Error('无法获取当前标签页');
    }

    // 检查是否在 Gemini 页面
    if (!tab.url.includes('gemini.google.com')) {
      throw new Error('请在 Gemini 页面使用此功能');
    }

    const response = await chrome.runtime.sendMessage({
      type: 'START_CAPTURE',
      tabId: tab.id
    });

    if (!response.success) {
      throw new Error(response.error || '启动录制失败');
    }

    setRecordingState(true);
    showStatus('🔴 正在录制...', 'success');
  } catch (err) {
    console.error('[Popup] 启动录制失败:', err);
    showStatus('录制失败: ' + err.message, 'error');
  }
}

async function stopRecording() {
  try {
    showStatus('正在停止录制...', 'info');

    const response = await chrome.runtime.sendMessage({
      type: 'STOP_CAPTURE'
    });

    if (!response.success) {
      throw new Error(response.error || '停止录制失败');
    }

    setRecordingState(false);

    if (response.audioData) {
      showStatus('✅ 录制完成', 'success');
      await loadAudios();
    } else {
      showStatus('录制已停止（无数据）', 'info');
    }
  } catch (err) {
    console.error('[Popup] 停止录制失败:', err);
    showStatus('停止失败: ' + err.message, 'error');
    setRecordingState(false);
  }
}

function setRecordingState(recording) {
  isRecording = recording;
  if (recording) {
    recordBtn.classList.add('recording');
    recordBtn.querySelector('.record-icon').textContent = '⏹️';
    recordBtn.querySelector('.record-text').textContent = '停止录制';
  } else {
    recordBtn.classList.remove('recording');
    recordBtn.querySelector('.record-icon').textContent = '🔴';
    recordBtn.querySelector('.record-text').textContent = '开始录制';
  }
}

async function loadAudios() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_AUDIOS' });
    if (response.success) {
      audios = response.audios;
      renderAudioList();
    } else {
      showStatus('加载失败: ' + response.error, 'error');
    }
  } catch (error) {
    console.error('[Popup] 加载音频失败:', error);
    showStatus('加载失败: ' + error.message, 'error');
  }
}

function renderAudioList() {
  audioCount.textContent = audios.length;

  if (audios.length === 0) {
    audioList.innerHTML = `
      <div class="empty-state">
        <p>暂无录制的音频</p>
        <p class="hint">在 Gemini 朗读时点击上方"开始录制"按钮</p>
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
        <div class="audio-name">录音 ${index + 1}</div>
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
  currentAudioName.textContent = `录音 ${audios.indexOf(audio) + 1}`;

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
    if (response.success) {
      if (currentAudioId === audioId) {
        stopPlayback();
        playerSection.classList.add('hidden');
        currentAudioId = null;
      }
      await loadAudios();
      showStatus('已删除', 'success');
    }
  } catch (error) {
    showStatus('删除失败: ' + error.message, 'error');
  }
}

async function clearAllAudios() {
  if (!confirm('确定要清除所有音频吗？')) return;

  try {
    const response = await chrome.runtime.sendMessage({ type: 'CLEAR_AUDIOS' });
    if (response.success) {
      stopPlayback();
      playerSection.classList.add('hidden');
      currentAudioId = null;
      await loadAudios();
      showStatus('已清除所有音频', 'success');
    }
  } catch (error) {
    showStatus('清除失败: ' + error.message, 'error');
  }
}

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = 'status ' + type;
  if (type !== 'info' || !message.includes('录制')) {
    setTimeout(() => {
      statusEl.className = 'status';
    }, 3000);
  }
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
