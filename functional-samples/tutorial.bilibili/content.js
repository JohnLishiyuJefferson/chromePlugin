let rawTimestamps = null;
let parsedTimestamps = null;
let lastTriggeredStart = null;
let tryFetchTitles = false;
// 支持的播放速度档
const speedLevels = [
  0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25, 1.5, 1.75, 2, 3, 4
];

function adjustPlaybackSpeed(video, direction) {
  const current = video.playbackRate;
  const currentIndex = speedLevels.indexOf(current);
  let newIndex = currentIndex;

  if (direction === 'up' && currentIndex < speedLevels.length - 1) {
    newIndex++;
  } else if (direction === 'down' && currentIndex > 0) {
    newIndex--;
  }

  if (newIndex !== currentIndex) {
    video.playbackRate = speedLevels[newIndex];
    console.log(`[speed] 速度调整为 ${video.playbackRate}`);
  }
}

// 将 "00:01:23,456" 转换为秒数
function parseTime(srtTime) {
  const [h, m, rest] = srtTime.split(':');
  const [s, ms] = rest.split(',');
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
}

// 请求时间戳数组并解析
async function fetchTimestamps(title) {
  try {
    const response = await fetch(
      `http://localhost:8000/timestamps?title=${encodeURIComponent(title)}`
    );
    const data = await response.json();
    rawTimestamps = data;
    parsedTimestamps = data.map(parseTime);
    console.log('[timestamps]', rawTimestamps);
  } catch (err) {
    console.error('[fetchTimestamps] Failed:', err);
  }
}

function findTimestampIndex(currentTime) {
  if (!parsedTimestamps || parsedTimestamps.length === 0) return -1;

  for (let i = 0; i < parsedTimestamps.length - 1; i++) {
    if (
      currentTime >= parsedTimestamps[i] &&
      currentTime < parsedTimestamps[i + 1]
    ) {
      return i;
    }
  }

  const lastIndex = parsedTimestamps.length - 1;
  if (currentTime >= parsedTimestamps[lastIndex]) {
    return lastIndex;
  }

  return -1;
}

// 找出当前时间在哪个时间段
function findCurrentTimestamp(currentTime) {
  const index = findTimestampIndex(currentTime);
  return index >= 0 ? rawTimestamps[index] : null;
}

function getPreviousTimestamp(currentTime) {
  const index = findTimestampIndex(currentTime);
  if (index > 0) return parsedTimestamps[index - 1];
  return null;
}

function getNextTimestamp(currentTime) {
  const index = findTimestampIndex(currentTime);
  if (index >= 0 && index < parsedTimestamps.length - 1) {
    return parsedTimestamps[index + 1];
  }
  return null;
}

function jumpToPreviousTimestamp(video) {
  const prev = getPreviousTimestamp(video.currentTime);
  if (prev != null) {
    video.currentTime = prev;
    console.log('[jump ←]', prev);
  }
}

function jumpToNextTimestamp(video) {
  const next = getNextTimestamp(video.currentTime);
  if (next != null) {
    video.currentTime = next;
    console.log('[jump →]', next);
  }
}

function setupKeyboardShortcuts(video) {
  document.addEventListener(
    'keydown',
    (e) => {
      if (!video || !parsedTimestamps) return;

      const key = e.key.toLowerCase();

      if (['a', 'd', 'w', 's'].includes(key)) {
        console.log('阻止了默认');
        e.preventDefault(); // 阻止默认行为
        e.stopImmediatePropagation(); // 阻止事件冒泡
      }

      // 避免在输入框/搜索框触发
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable)
      ) {
        return;
      }

      switch (key) {
        case 'a':
          jumpToPreviousTimestamp(video);
          break;
        case 'd':
          jumpToNextTimestamp(video);
          break;
        case 'w':
          adjustPlaybackSpeed(video, 'up');
          break;
        case 's':
          adjustPlaybackSpeed(video, 'down');
          break;
      }
    },
    true
  );
}

// 调用后端 API
async function triggerBackend(startTime, title) {
  // if (document.visibilityState !== 'visible') {
  //   console.log('页面不可见，跳过发送：', startTime);
  //   return;
  // }
  try {
    const url = `http://localhost:8000/trigger?start=${encodeURIComponent(startTime)}&title=${encodeURIComponent(title)}`;
    await fetch(url);
    console.log('[trigger]', startTime, title);
  } catch (error) {
    console.error('[triggerBackend] Failed:', error);
  }
}

// 获取普通视频标题
function getNormalVideoTitle() {
  return document.title.replace(/_哔哩哔哩_bilibili$/, '').trim();
}

// 获取番剧标题
function getBangumiTitle() {
  const epTitle = document
    .querySelector('.media-info-title')
    ?.textContent?.trim();
  const subTitle = document.querySelector('.ep-title')?.textContent?.trim();
  return epTitle && subTitle
    ? `${epTitle} ${subTitle}`
    : epTitle || subTitle || document.title;
}

// 监听播放时间
function setupTimeListener(video, title) {
  if (!video) return;

  setInterval(async () => {
    const currentTime = video.currentTime;
    if (!parsedTimestamps && !tryFetchTitles) {
      fetchTimestamps(title);
      tryFetchTitles = true;
      return;
    }
    const currentStart = findCurrentTimestamp(currentTime);
    console.log('找到的时间戳：', currentStart);
    if (currentStart != null && currentStart !== lastTriggeredStart) {
      console.log('[trigger]', currentStart);
      lastTriggeredStart = currentStart;
      await triggerBackend(currentStart, title);
    }
  }, 500);

  setupKeyboardShortcuts(video);
}

// 初始化普通视频处理逻辑
function handleNormalVideoPage() {
  const video = document.querySelector('video');
  const title = getNormalVideoTitle();
  console.log('[page] 普通视频:', title);
  setupTimeListener(video, title);
}

// 初始化番剧处理逻辑
function handleBangumiPage() {
  const tryInit = () => {
    const video = document.querySelector('video');
    const title = getBangumiTitle();
    if (video && title) {
      console.log('[page] 番剧视频:', title);
      setupTimeListener(video, title);
      return true;
    }
    return false;
  };

  const interval = setInterval(() => {
    if (tryInit()) clearInterval(interval);
  }, 1000);
}

// URL 切换监听（用于番剧页的切集）
let lastUrl = location.href;
setInterval(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    console.log('[url changed]', location.href);
    parsedTimestamps = null;
    lastTriggeredStart = null;
    rawTimestamps = null;
    init(); // 重新初始化
  }
}, 1000);

// 页面初始化入口
function init() {
  const pathname = location.pathname;

  if (pathname.startsWith('/video/')) {
    handleNormalVideoPage();
  } else if (pathname.startsWith('/bangumi/play/')) {
    handleBangumiPage();
  }
}

window.addEventListener('load', () => {
  setTimeout(init, 2000);
});
