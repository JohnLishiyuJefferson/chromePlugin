// Offscreen document for audio capture using tabCapture API
console.log('[Offscreen] 音频捕获 offscreen 文档已加载');

let mediaRecorder = null;
let audioChunks = [];
let audioStream = null;
let audioContext = null;

// 监听来自 service worker 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Offscreen] 收到消息:', message.type);

  if (message.target !== 'offscreen') {
    return;
  }

  switch (message.type) {
    case 'start-capture':
      startCapture(message.streamId)
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'stop-capture':
      stopCapture()
        .then((audioData) => sendResponse({ success: true, audioData }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;

    case 'get-status':
      sendResponse({
        success: true,
        isRecording: mediaRecorder?.state === 'recording',
        chunksCount: audioChunks.length
      });
      return true;
  }
});

async function startCapture(streamId) {
  console.log('[Offscreen] 开始捕获音频, streamId:', streamId);

  if (mediaRecorder?.state === 'recording') {
    throw new Error('已经在录制中');
  }

  // 使用 streamId 获取 MediaStream
  audioStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId
      }
    },
    video: false
  });

  console.log('[Offscreen] 获取到音频流:', audioStream.getAudioTracks());

  // 同时播放音频给用户听
  audioContext = new AudioContext();
  const source = audioContext.createMediaStreamSource(audioStream);
  source.connect(audioContext.destination);

  // 开始录制
  audioChunks = [];
  mediaRecorder = new MediaRecorder(audioStream, {
    mimeType: 'audio/webm;codecs=opus'
  });

  mediaRecorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      audioChunks.push(event.data);
      console.log('[Offscreen] 收到音频数据块:', event.data.size, 'bytes');
    }
  };

  mediaRecorder.onstop = () => {
    console.log('[Offscreen] 录制停止, 共', audioChunks.length, '个数据块');
  };

  mediaRecorder.start(1000); // 每秒生成一个数据块
  console.log('[Offscreen] MediaRecorder 已启动');

  // 更新 URL hash 标记录制状态
  window.location.hash = 'recording';
}

async function stopCapture() {
  console.log('[Offscreen] 停止捕获');

  return new Promise((resolve, reject) => {
    if (!mediaRecorder || mediaRecorder.state !== 'recording') {
      // 如果没有在录制，返回空数据
      resolve(null);
      return;
    }

    mediaRecorder.onstop = async () => {
      try {
        // 合并音频数据
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        console.log('[Offscreen] 音频 Blob 大小:', audioBlob.size);

        // 转换为 base64
        const reader = new FileReader();
        reader.onloadend = () => {
          const audioData = {
            data: reader.result,
            type: audioBlob.type,
            size: audioBlob.size,
            timestamp: new Date().toISOString()
          };

          // 停止所有轨道
          if (audioStream) {
            audioStream.getTracks().forEach((track) => track.stop());
          }
          if (audioContext) {
            audioContext.close();
          }

          // 清理状态
          audioChunks = [];
          mediaRecorder = null;
          audioStream = null;
          audioContext = null;
          window.location.hash = '';

          resolve(audioData);
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(audioBlob);
      } catch (err) {
        reject(err);
      }
    };

    mediaRecorder.stop();
  });
}
