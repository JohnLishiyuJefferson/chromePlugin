// 后端地址（你可以改为实际部署地址）
const backendUrl = 'http://localhost:8000';

document.getElementById('sendUrl').addEventListener('click', async () => {
  // 1. 获取当前活动标签页的 URL
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab.url;

  // 2. 直接在这里用 chrome.scripting.executeScript 拿标题（Manifest V3）
  const [{ result: title }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const full = document.title || '';
      return full
        .replace(
          /(_哔哩哔哩_bilibili|_bilibili|_哔哩哔哩|_YouTube|_Niconico)+$/,
          ''
        )
        .trim();
    }
  });

  console.log('Sending URL and title:', url, title);

  fetch(`${backendUrl}/submit_url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, title })
  })
    .then((res) => res.json())
    .then((data) => {
      document.getElementById('output').innerText = '✅ 视频 URL 已发送';
    })
    .catch((err) => {
      console.log(err.message);
      document.getElementById('output').innerText = err.message;
    });
});
