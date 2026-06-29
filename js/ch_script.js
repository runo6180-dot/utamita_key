let allMatches = [];
let currentDisplayType = 'youtube_normal';

document.addEventListener("DOMContentLoaded", () => {
  const helpOverlay = document.getElementById('helpModalOverlay');
  const openHelpBtn = document.getElementById('openHelpBtn');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  const helpModal = document.getElementById('helpModal');
  const pageShell = document.querySelector('.page-shell');

  function positionHelpModal() {
    const rect = pageShell.getBoundingClientRect();
    helpModal.style.left = `${rect.left + rect.width / 2}px`;
  }

  if (openHelpBtn && helpOverlay && closeHelpBtn) {
    openHelpBtn.onclick = (e) => {
      e.preventDefault();
      positionHelpModal();
      helpOverlay.style.display = 'block';
    };
    closeHelpBtn.onclick = (e) => {
      e.preventDefault();
      helpOverlay.style.display = 'none';
    };
    helpOverlay.onclick = (e) => {
      if (e.target === helpOverlay) {
        helpOverlay.style.display = 'none';
      }
    };
    window.addEventListener('resize', positionHelpModal);
  }
});

document.getElementById("ytInput").addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    document.getElementById("SearchBtn").click();
  }
});

// 検索ボタン
document.getElementById("SearchBtn").addEventListener("click", async () => {
  const url = document.getElementById("ytInput").value.trim();
  if (!url) return;

  const resultArea = document.getElementById("resultArea");
  resultArea.innerHTML = `<div class="loading-msg">検索中…</div>`;

  const apiURL = "https://script.google.com/macros/s/AKfycbwmoeqG8k4Af0xF_UtivMtYCHDKIFKg5E3zNmStsiyCQGYtKZAHolyasvPlZX76xHbR/exec";

  fetchJSONP(apiURL, url, (data) => {
    // エラーが起きた場合の処理
    if (!data || data.error || !data.matches) {
      resultArea.innerHTML = `
        <div class="error-msg-box">
          <p class="error-text">データの取得に失敗しました。一時的な通信エラーの可能性があります。</p>
          <span class="retry-btn" id="retrySearchBtn">再試行</span>
        </div>
      `;
      
      // 「もう一度検索」ボタンが押されたら、元の検索ボタンをプログラムからクリックする
      document.getElementById('retrySearchBtn').addEventListener('click', () => {
        document.getElementById("SearchBtn").click();
      });
      return;
    }

    if (!data.matches || data.matches.length === 0) {
      resultArea.innerHTML = "<p class='no-data-box'>見つかりませんでした。</p>";
      return;
    }
    allMatches = data.matches;

    currentDisplayType = allMatches[0].type;

    renderResult();
  });
});

// 表生成
function renderResult() {
  const resultArea = document.getElementById("resultArea");
  const sortSelect = document.getElementById("sortSelect");
  const sortVal = sortSelect ? sortSelect.value : 'furigana_asc';

  let displayData = allMatches.filter(m => m.type === currentDisplayType);
  const channelName = allMatches[0].channelName || "(不明)";
  const isNico = (allMatches[0].type === 'nico' || allMatches[0].type === 'short');

  const normalVal = isNico ? 'nico' : 'youtube_normal';
  const shortVal = isNico ? 'short' : 'youtube_shorts';

  let html = `
    <div class="channel-name-box">
      <span class="channel-label">チャンネル名</span>
      <p class="channel-name">${channelName}</p>
    </div>
    <div class="filter-section">
      <div class="filter-row">
        <div class="video-type-box">
          <label>
            <input type="radio" name="videoType" value="${normalVal}" ${currentDisplayType === normalVal || currentDisplayType === allMatches[0].type ? 'checked' : ''}>
            <span>横動画</span>
          </label>
          <label>
            <input type="radio" name="videoType" value="${shortVal}" ${currentDisplayType === shortVal ? 'checked' : ''}>
            <span>ショート</span>
          </label>
        </div>
        <div>
          <select id="sortSelect">
            <option value="furigana_asc" ${sortVal === 'furigana_asc' ? 'selected' : ''}>曲名順</option>
            <option value="date_desc" ${sortVal === 'date_desc' ? 'selected' : ''}>新しい順</option>
            <option value="date_asc" ${sortVal === 'date_asc' ? 'selected' : ''}>古い順</option>
            <option value="key_asc" ${sortVal === 'key_asc' ? 'selected' : ''}>キー順</option>
          </select>
        </div>
      </div>
    </div>
  `;

  if (displayData.length === 0) {
    html += `<p class='no-data-box'>このカテゴリの動画はありません。</p>`;
    resultArea.innerHTML = html;
    bindEvents();
    return;
  }

  sortData(displayData, sortVal);

  html += `
    <div class="card-block">
      <div class="table-head">
        <div class="table-col col-main">曲名 / 投稿日</div>
        <div class="table-col col-sub">キー</div>
      </div>
  `;

  displayData.forEach(item => {
    let keyDisplay = item.E || "-";
    if (item.F) keyDisplay += `<br><span class="octave-text">(${item.F})</span>`;

    html += `
      <div class="table-row">
        <div class="table-col-value col-main">
          <div class="title-info-container">
            <a href="${item.G}" target="_blank"  class="song-link">${item.sheetName}<i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
            <div class="sub-details">${item.date || ""}</div>
          </div>
        </div>
        <div class="table-col-value col-sub">
          <div class="key-display-text">${keyDisplay}</div>
        </div>
      </div>
    `;
  });

  html += `</div>`;
  resultArea.innerHTML = html;
  bindEvents();
}

// 切り替え
function bindEvents() {
  document.querySelectorAll('input[name="videoType"]').forEach(r => {
    r.addEventListener('change', e => {
      currentDisplayType = e.target.value;
      renderResult();
    });
  });
  const ss = document.getElementById("sortSelect");
  if (ss) ss.addEventListener('change', renderResult);
}

// ソート
function sortData(data, sortVal) {
  const [key, order] = sortVal.split('_');

  const keyOrder = ["±0", "-1", "-2", "-3", "-4", "-5", "-6", "+6", "+5", "+4", "+3", "+2", "+1"];

  const getNotePriority = (note) => {
    if (!note) return 0;
    if (note === "※") return 1;
    if (note.includes("サビ")) return 2;
    if (note.includes("オク上")) return 3;
    if (note.includes("オク下")) return 4;
    return 5;
  };

  data.sort((a, b) => {
    let res = 0;
    if (key === 'furigana') {
      res = (a.furigana || "").localeCompare(b.furigana || "", 'ja');
    } else if (key === 'date') {
      const dateA = a.date ? new Date(a.date.replace(/\//g, '-')) : new Date(0);
      const dateB = b.date ? new Date(b.date.replace(/\//g, '-')) : new Date(0);
      res = dateA - dateB;
    } else if (key === 'key') {
      const idxA = keyOrder.indexOf(a.E);
      const idxB = keyOrder.indexOf(b.E);
      res = (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);

      if (res === 0) {
        res = getNotePriority(a.F) - getNotePriority(b.F);
      }
    } else if (key === 'note') {
      res = getNotePriority(a.F) - getNotePriority(b.F);
    }
    return order === 'asc' ? res : -res;
  });
}

function fetchJSONP(apiURL, url, callback) {
  const callbackName = "jsonp_cb_" + Math.random().toString(36).substr(2, 9);
  window[callbackName] = function (data) {
    callback(data);
    delete window[callbackName];
    const s = document.getElementById(callbackName);
    if (s) document.body.removeChild(s);
  };
  const script = document.createElement("script");
  script.id = callbackName;
  script.src = `${apiURL}?callback=${callbackName}&url=${encodeURIComponent(url)}&_t=${Date.now()}`;
  script.onerror = function () {
    callback(null);
  };
  document.body.appendChild(script);
}
