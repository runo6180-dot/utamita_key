document.addEventListener("DOMContentLoaded", () => {

  setupSearchEvents({
    onSearch: ({ searchBtn, resultArea, searchInput }) => {
      fetchVideoData(searchBtn, resultArea, searchInput);
    }
  });

});

function fetchVideoData(searchBtn, resultArea, searchInput) {
  const input = searchInput.value.trim();
  let apiUrl = "";

  const ytID = extractYouTubeID(input);
  const nicoID = extractNicoID(input);
  const videoID = ytID || nicoID;

  if (videoID) {
    apiUrl = `https://script.google.com/macros/s/AKfycbzUaE-I312HoCDoQNIww2gDQAEFaZBZY33B2s36iJgTJarc1BLZ-kk5VEnWlQIWoa7C9A/exec?id=${videoID}`;
  } else {
    alert("正しいURL または 動画IDを入力してね");
    return;
  }

  showLoading(resultArea);

  fetch(apiUrl, {
    method: "GET",
    mode: "cors",
    redirect: "follow"
  })
    .then(res => {
      if (!res.ok) throw new Error("ネットワークエラーが発生しました");
      return res.json();
    })
    .then(data => {
      if (!data?.title || data.error) {
        showNoData(resultArea, MESSAGE.NOT_FOUND);
        return;
      }
      const infoWithOct = data.fValue
        ? `${data.info}<span class="key-octave-text">(${data.fValue})</span>`
        : data.info;

      resultArea.innerHTML = `
          <div class="result-card">
            <div class="result-row">
              <div class="result-label">タイトル</div>
              <div class="result-value">${data.title}</div>
            </div>
            <div class="result-row">
              <div class="result-label">キー</div>
              <div class="result-value highlight-key">${infoWithOct}</div>
            </div>
            <div class="result-row">
              <div class="result-label">チャンネル</div>
              <div class="result-value">${data.channel}</div>
            </div>
          </div>
        `;
    })
    .catch(err => {
      console.error("Fetch Error:", err);

      showError(resultArea, MESSAGE.NETWORK_ERROR, () => {
        searchBtn.click();
      });
    });
}

// ID抽出用関数
function extractYouTubeID(input) {
  if (!input) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;

  const regexList = [
    /v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /embed\/([a-zA-Z0-9_-]{11})/,
    /shorts\/([a-zA-Z0-9_-]{11})/,
    /\/live\/([a-zA-Z0-9_-]{11})/
  ];

  for (const reg of regexList) {
    const match = input.match(reg);
    if (match) return match[1];
  }
  return null;
}

function extractNicoID(input) {
  if (!input) return null;
  if (/^(sm|so|nm)?\d+$/.test(input)) return input;

  const match = input.match(/(sm|so|nm|ss)?\d+/);
  return match ? match[0] : null;
}