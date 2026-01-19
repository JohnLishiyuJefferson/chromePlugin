let rawTimestamps = null; // 原始字符串时间戳数组
let parsedTimestamps = null; // 解析成秒数后的时间戳数组
let lastTriggeredStart = null;
let documentTitle = document.title;
/**
 * 获取当前 YouTube 页面的视频标题
 * @returns {string} 视频标题，去除末尾的 " - YouTube"
 */
function getVideoTitleFromContent() {
  // 最简单：从 document.title 读
  const fullTitle = document.title;
  console.log('fullTitle:', fullTitle);
  // YouTube title 会是 “<Video Title> - YouTube”
  const videoTitle = fullTitle.replace(/ - YouTube$/, '');
  console.log('Video title (content):', videoTitle);
  return videoTitle;
}
let title;
// 将 "00:01:23,456" 转为秒
function parseTime(srtTime) {
  const [h, m, rest] = srtTime.split(':');
  const [s, ms] = rest.split(',');
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
}

// 获取时间戳数组，并预处理为秒数数组
async function fetchTimestamps() {
  try {
    console.log('title:', title);
    const response = await fetch(
      'http://localhost:8000/timestamps?title=' + title
    );
    const data = await response.json();

    rawTimestamps = data;
    parsedTimestamps = data.map(parseTime); // 直接转成秒

    console.log('Timestamps fetched:', rawTimestamps);
  } catch (error) {
    console.error('Failed to fetch timestamps:', error);
  }
}

// 查找当前播放时间属于哪个时间段，并返回对应的原始开始时间
function findCurrentTimestamp(currentTime) {
  if (!parsedTimestamps || parsedTimestamps.length === 0) return null;

  for (let i = 0; i < parsedTimestamps.length - 1; i++) {
    if (
      currentTime >= parsedTimestamps[i] &&
      currentTime < parsedTimestamps[i + 1]
    ) {
      return rawTimestamps[i]; // 返回原始字符串形式
    }
  }

  // 最后一个时间段：当前时间晚于最后一个时间戳
  const lastIndex = parsedTimestamps.length - 1;
  if (currentTime >= parsedTimestamps[lastIndex]) {
    return rawTimestamps[lastIndex];
  }

  return null;
}

// 调用后端 API 传输 start time（GET 请求）
async function triggerBackend(startTime, title) {
  try {
    const url = `http://localhost:8000/trigger?start=${encodeURIComponent(startTime)}&title=${title}`;
    await fetch(url, {
      method: 'GET'
    });
    console.log('Triggered backend with:', startTime);
  } catch (error) {
    console.error('Failed to trigger backend:', error);
  }
}

// 监听播放时间变化
function setupTimeListener() {
  const video = document.querySelector('video');
  console.log('video:', video);
  console.log('title:', title);
  if (!video) return;
  title = getVideoTitleFromContent();

  if (!parsedTimestamps) {
    fetchTimestamps();
    return;
  }

  setInterval(async () => {
    const currentTime = video.currentTime;
    if (documentTitle !== document.title) {
      title = getVideoTitleFromContent();
    }

    const currentStart = findCurrentTimestamp(currentTime);
    if (currentStart && currentStart !== lastTriggeredStart) {
      lastTriggeredStart = currentStart;
      await triggerBackend(currentStart, title);
    }
  }, 500); // 每秒检查一次
}

// 页面加载完成后设置监听
window.addEventListener('load', () => {
  setTimeout(setupTimeListener, 2000); // 延迟一下确保视频元素加载完
});
