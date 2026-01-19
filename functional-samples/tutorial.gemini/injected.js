// 注入到页面上下文的脚本，用于拦截音频 blob 创建
(function () {
  console.log('[Gemini Audio Capture] 注入脚本已加载');

  // 拦截 URL.createObjectURL
  const originalCreateObjectURL = URL.createObjectURL;
  URL.createObjectURL = function (blob) {
    const blobUrl = originalCreateObjectURL.call(this, blob);

    // 检查是否是音频 blob
    if (blob instanceof Blob && blob.type && blob.type.startsWith('audio/')) {
      console.log('[Gemini Audio Capture] 检测到音频 blob:', {
        url: blobUrl,
        type: blob.type,
        size: blob.size
      });

      // 读取 blob 内容并发送给 content script
      const reader = new FileReader();
      reader.onloadend = function () {
        const base64data = reader.result;
        const audioInfo = {
          id: Date.now().toString(),
          url: blobUrl,
          type: blob.type,
          size: blob.size,
          data: base64data,
          timestamp: new Date().toISOString()
        };

        // 通过自定义事件发送给 content script
        window.dispatchEvent(
          new CustomEvent('gemini-audio-captured', {
            detail: audioInfo
          })
        );

        console.log('[Gemini Audio Capture] 音频已捕获并发送:', audioInfo.id);
      };
      reader.readAsDataURL(blob);
    }

    return blobUrl;
  };

  // 同时监听 Audio 元素的创建，捕获其 src
  const originalAudioSrc = Object.getOwnPropertyDescriptor(
    HTMLMediaElement.prototype,
    'src'
  );
  if (originalAudioSrc && originalAudioSrc.set) {
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      set: function (value) {
        if (value && value.startsWith('blob:')) {
          console.log(
            '[Gemini Audio Capture] Audio 元素设置了 blob src:',
            value
          );
        }
        originalAudioSrc.set.call(this, value);
      },
      get: originalAudioSrc.get
    });
  }

  console.log('[Gemini Audio Capture] URL.createObjectURL 拦截器已安装');
})();
