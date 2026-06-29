const apiURL = "https://script.google.com/macros/s/AKfycbzIuj_cQvFUriQKPnkGTEt-3psDuXxNafnIisENbJAV_vaUuzZsVRARBV3kdkQURl42ng/exec";

let allMatches = { normal: [], shorts: [] };
let currentDisplayType = 'normal';
let singerName = "";

// 歌い手読み込み
window.onload = () => {
  const searchString = window.location.search;

  if (searchString && searchString.includes('handle=')) {
    // 💡【超確実化】?handle=rereazrs&u3nc_ の「&」を「__AND__」という安全な文字に置換してGASに送ります！
    // これにより、GAS側が途中で文字を切り捨ててしまうバグを200%回避します。
    const safeQuery = searchString.replace('?', '&').replace(/&/g, '__AND__');
    fetchSingerData(safeQuery);
  } else {
    document.getElementById("resultArea").innerHTML = "<p class='no-data-box'>歌い手が指定されていません。</p>";
  }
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
};

// スプレッドシート取得
// スプレッドシート取得
async function fetchSingerData(safeQuery) {
  try {
    // 💡 安全なクエリ（safeQuery）をそのままGASに渡します
    const response = await fetch(`${apiURL}?action=getDetails&queryString=${encodeURIComponent(safeQuery)}`);

    if (!response.ok) {
      throw new Error("Network response was not ok");
    }

    let rawData = await response.json();

    if (!rawData || rawData.error) {
      throw new Error("GAS execution error");
    }

    // データが1件以上あれば、正式な名前（A × B）をヘッダーにセット
    if (rawData.length > 0) {
      singerName = rawData[0].singerRealName;
    }

    // GAS側から「データ空っぽだよ（isEmpty）」の目印が届いたら、仕分ける前に配列を完全に空にする
    if (rawData.length === 1 && rawData[0].isEmpty) {
      rawData = [];
    }

    // 横動画とショートに仕分ける
    allMatches.normal = rawData.filter(item => item.type === "normal");
    allMatches.shorts = rawData.filter(item => item.type === "short" || item.type === "shorts");

    currentDisplayType = 'normal';
    renderResult();
  } catch (e) {
    console.error("Fetch error:", e);
    
    const resultArea = document.getElementById("resultArea");
    if (resultArea) {
      // HTML構造はそのまま、onclickを外してidとカーソルスタイルを付与
      resultArea.innerHTML = `
        <div class="error-msg-box">
          <p class="error-text">データの取得に失敗しました。一時的な通信エラーの可能性があります。</p>
          <span class="retry-btn" id="retryFetchBtn">再試行</span>
        </div>
      `;
      
      // ボタンがクリックされたら、保持しているsafeQueryで再取得を実行
      document.getElementById('retryFetchBtn').addEventListener('click', () => {
        // 検索中の表示に戻す
        resultArea.innerHTML = `<div class="loading-msg">検索中…</div>`;
        // 再取得を実行
        fetchSingerData(safeQuery);
      });
    }
  }
}

// 表生成
function renderResult() {
  const resultArea = document.getElementById("resultArea");
  const sortSelect = document.getElementById("sortSelect");
  const sortVal = sortSelect ? sortSelect.value : 'furigana_asc';

  let displayData = (currentDisplayType === 'normal') ? allMatches.normal : allMatches.shorts;

  sortData(displayData, sortVal);

  let html = `
    <div class="channel-name-box">
      <span class="channel-label">歌い手名</span>
      <p class="channel-name">${singerName}</p>
    </div>
    <div class="filter-section">
      <div class="filter-row">
        <div class="video-type-box">
          <label><input type="radio" name="videoType" value="normal" ${currentDisplayType === 'normal' ? 'checked' : ''}><span>横動画</span></label>
          <label><input type="radio" name="videoType" value="shorts" ${currentDisplayType === 'shorts' ? 'checked' : ''}><span>ショート</span></label>
        </div>
        <div>
          <select id="sortSelect">
            <option value="furigana_asc" ${sortVal === 'furigana_asc' ? 'selected' : ''}>曲名順</option>
            <option value="channel_asc" ${sortVal === 'channel_asc' ? 'selected' : ''}>チャンネル名順</option>
            <option value="key_asc" ${sortVal === 'key_asc' ? 'selected' : ''}>キー順</option>
            <option value="date_desc" ${sortVal === 'date_desc' ? 'selected' : ''}>新しい順</option>
            <option value="date_asc" ${sortVal === 'date_asc' ? 'selected' : ''}>古い順</option>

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

  html += `<div class="card-block"><div class="table-head"><div class="table-col col-main">曲名 / 投稿日・チャンネル名</div><div class="table-col col-sub">キー</div></div>`;

  displayData.forEach(item => {
    const hasYt = !!item.url;
    const hasNico = !!item.nnUrl;

    const prevRow = document.querySelector(`.table-row[data-id="${item.url || item.nnUrl}"]`);
    let currentMode = prevRow ? prevRow.getAttribute('data-mode') : (hasYt ? 'yt' : 'nn');

    let keyDisplay = (item.key && item.key.trim() !== "") ? item.key : "±0";
    if (item.note) {
      keyDisplay += `<br><span class="octave-text">(${item.note})</span>`;
    }

    html += `
      <div class="table-row" data-mode="${currentMode}" data-id="${item.url || item.nnUrl}">
        <div class="bookmark-tabs">
          ${hasYt
        ? `<div class="tab tab-yt" data-target="yt"></div>`
        : `<div class="tab-spacer"></div>`
      }
          ${hasNico
        ? `<div class="tab tab-nn" data-target="nn"></div>`
        : `<div class="tab-spacer"></div>`
      }
      </div>
        <div class="table-col-value col-main">
          <div class="title-info-container">
            ${hasYt ? `
              <div class="info-yt">
                <a href="${item.url}" target="_blank" class="song-link">${item.song} <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
                <div class="sub-details">${item.date || ""} | ${item.channel || ""}</div>
              </div>` : ''}
            ${hasNico ? `
              <div class="info-nn">
                <a href="${item.nnUrl}" target="_blank" class="song-link">${item.nnTitle || item.song} <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
                <div class="sub-details">${item.nnDate || ""} | ${item.nnSinger || item.channel || ""}</div>
              </div>` : ''}
          </div>
        </div>
        <div class="table-col-value col-sub">
          <div class="key-display-text">${keyDisplay}</div>
        </div>
      </div>`;
  });

  html += `</div>`;
  resultArea.innerHTML = html;
  bindEvents();
}

// 切り替え
function bindEvents() {
  document.querySelectorAll('input[name="videoType"]').forEach(el => el.addEventListener('change', e => { currentDisplayType = e.target.value; renderResult(); }));
  document.getElementById("sortSelect")?.addEventListener('change', renderResult);

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      const row = e.target.closest('.table-row');
      const targetMode = e.target.dataset.target;
      row.setAttribute('data-mode', targetMode);
    });
  });
}

// ソート
function sortData(data, sortVal) {
  const [key, order] = sortVal.split('_');
  const keyOrder = ["±0", "-1", "-2", "-3", "-4", "-5", "-6", "+6", "+5", "+4", "+3", "+2", "+1"];

  data.sort((a, b) => {
    let res = 0;
    if (key === 'furigana') {
      // 曲名順
      res = (a.furigana || "").localeCompare(b.furigana || "", 'ja');
    } else if (key === 'date') {
      // 日付
      const getActiveDate = (item) => {
        const row = document.querySelector(`.table-row[data-id="${item.url || item.nnUrl}"]`);
        const mode = row ? row.getAttribute('data-mode') : (item.url ? 'yt' : 'nn');
        return new Date((mode === 'nn' ? item.nnDate : item.date) || 0);
      };
      res = getActiveDate(a) - getActiveDate(b);

    } else if (key === 'channel') {
      // チャンネル名
      const getActiveChannel = (item) => {
        const row = document.querySelector(`.table-row[data-id="${item.url || item.nnUrl}"]`);
        const mode = row ? row.getAttribute('data-mode') : (item.url ? 'yt' : 'nn');
        return (mode === 'nn' ? item.nnSinger : item.channel) || "";
      };
      res = getActiveChannel(a).localeCompare(getActiveChannel(b), 'ja');

    } else if (key === 'key') {
      // キー順
      const idxA = keyOrder.indexOf(a.key || "±0");
      const idxB = keyOrder.indexOf(b.key || "±0");
      res = (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);

      if (res === 0) {
        const getNotePriority = (note) => {
          if (!note) return 0;
          if (note === "※") return 1;
          if (note.includes("サビ下")) return 2;
          if (note.includes("オク上")) return 3;
          if (note.includes("オク下")) return 4;
          return 5;
        };
        res = getNotePriority(a.note) - getNotePriority(b.note);
      }
    }
    return order === 'asc' ? res : -res;
  });
}