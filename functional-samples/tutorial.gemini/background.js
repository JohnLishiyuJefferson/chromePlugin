// Background Service Worker - 管理音频捕获和存储
console.log('[Gemini Audio Capture] Background service worker 已启动');

let isRecording = false;

// 点击扩展图标时打开 Side Panel
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});

// 监听来自 popup 和 content script 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Background] 收到消息:', message.type);

  switch (message.type) {
    case 'START_CAPTURE':
      startTabCapture(message.tabId)
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'STOP_CAPTURE':
      stopTabCapture()
        .then((audioData) => sendResponse({ success: true, audioData }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'GET_RECORDING_STATUS':
      getRecordingStatus()
        .then((status) => sendResponse({ success: true, ...status }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'AUDIO_CAPTURED':
      handleAudioCaptured(message.audio)
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'GET_AUDIOS':
      getStoredAudios()
        .then((audios) => sendResponse({ success: true, audios }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'CLEAR_AUDIOS':
      clearStoredAudios()
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'DELETE_AUDIO':
      deleteAudio(message.audioId)
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'AUDIO_CONTROL':
      // 转发音频控制消息到侧面板
      forwardToSidePanel(message.action);
      sendResponse({ success: true });
      return true;
  }
});

// 开始标签页音频捕获
async function startTabCapture(tabId) {
  console.log('[Background] 开始捕获标签页音频, tabId:', tabId);

  if (isRecording) {
    throw new Error('已经在录制中');
  }

  // 确保 offscreen document 存在
  await ensureOffscreenDocument();

  // 获取 MediaStream ID
  const streamId = await chrome.tabCapture.getMediaStreamId({
    targetTabId: tabId
  });

  console.log('[Background] 获取到 streamId:', streamId);

  // 发送给 offscreen document 开始录制
  const response = await chrome.runtime.sendMessage({
    type: 'start-capture',
    target: 'offscreen',
    streamId: streamId
  });

  if (!response.success) {
    throw new Error(response.error || '启动录制失败');
  }

  isRecording = true;
  console.log('[Background] 录制已开始');
}

// 停止捕获
async function stopTabCapture() {
  console.log('[Background] 停止捕获');

  if (!isRecording) {
    return null;
  }

  // 发送停止消息给 offscreen document
  const response = await chrome.runtime.sendMessage({
    type: 'stop-capture',
    target: 'offscreen'
  });

  isRecording = false;

  if (!response.success) {
    throw new Error(response.error || '停止录制失败');
  }

  // 保存音频数据
  if (response.audioData) {
    await handleAudioCaptured({
      id: Date.now().toString(),
      ...response.audioData
    });
  }

  return response.audioData;
}

// 获取录制状态
async function getRecordingStatus() {
  // 检查 offscreen document 状态
  const contexts = await chrome.runtime.getContexts({});
  const offscreenDoc = contexts.find(
    (c) => c.contextType === 'OFFSCREEN_DOCUMENT'
  );

  if (!offscreenDoc) {
    return { isRecording: false };
  }

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'get-status',
      target: 'offscreen'
    });
    return {
      isRecording: response.isRecording || isRecording,
      chunksCount: response.chunksCount || 0
    };
  } catch {
    return { isRecording };
  }
}

// 确保 offscreen document 存在
async function ensureOffscreenDocument() {
  const contexts = await chrome.runtime.getContexts({});
  const offscreenDoc = contexts.find(
    (c) => c.contextType === 'OFFSCREEN_DOCUMENT'
  );

  if (!offscreenDoc) {
    console.log('[Background] 创建 offscreen document');
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['USER_MEDIA'],
      justification: 'Recording tab audio using chrome.tabCapture API'
    });
  }
}

// 处理捕获的音频
async function handleAudioCaptured(audioInfo) {
  console.log('[Background] 保存音频:', audioInfo.id);

  const result = await chrome.storage.local.get(['capturedAudios']);
  const audios = result.capturedAudios || [];

  audios.unshift({
    id: audioInfo.id,
    type: audioInfo.type,
    size: audioInfo.size,
    data: audioInfo.data,
    timestamp: audioInfo.timestamp
  });

  // 保留最新的10个
  if (audios.length > 10) {
    audios.splice(10);
  }

  await chrome.storage.local.set({ capturedAudios: audios });
  console.log('[Background] 音频已保存，当前共', audios.length, '个');
}

// 获取存储的音频
async function getStoredAudios() {
  const result = await chrome.storage.local.get(['capturedAudios']);
  return result.capturedAudios || [];
}

// 清除所有音频
async function clearStoredAudios() {
  await chrome.storage.local.set({ capturedAudios: [] });
}

// 删除单个音频
async function deleteAudio(audioId) {
  const result = await chrome.storage.local.get(['capturedAudios']);
  const audios = result.capturedAudios || [];
  const filtered = audios.filter((a) => a.id !== audioId);
  await chrome.storage.local.set({ capturedAudios: filtered });
}

// 转发音频控制消息到侧面板
async function forwardToSidePanel(action) {
  try {
    // 使用 storage 作为通信桥梁
    await chrome.storage.local.set({
      audioControlAction: {
        action: action,
        timestamp: Date.now()
      }
    });
  } catch (err) {
    console.error('[Background] 转发控制消息失败:', err);
  }
}
