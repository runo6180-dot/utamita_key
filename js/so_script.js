const apiURL = "https://script.google.com/macros/s/AKfycbwbhzwRHkf8mwrL95lt0S01E9lxOcIqIm1gxxgnrZeoINW1LKtHpx1eVETf7IxgB4Zt/exec";

let allResults = [];
let currentDisplayType = 'normal';
let targetSongName = "";
let currentMode = "";
let fetchedDataBundle = null;  // ★追加：一括データを丸ごと保存する用
let currentTabMode = "normal"; // ★追加：現在のタブ状態を管理用

// 💡 画面が開いたときに自動で実行される処理
document.addEventListener('DOMContentLoaded', () => {
  if (document.referrer && !document.referrer.includes('song_key.html')) {
    sessionStorage.setItem('songKeyOrigin', document.referrer);
  }
  const backLink = document.getElementById('backLink');
  const originUrl = sessionStorage.getItem('songKeyOrigin');
  if (backLink && originUrl) {
    backLink.href = originUrl;
  }

  const params = new URLSearchParams(window.location.search);
  const song = params.get('song');
  const mode = params.get('mode');

  if (song) {
    targetSongName = song;
    currentMode = mode || "";
    fetchData(song, mode);
  } else {
    document.getElementById("resultArea").innerHTML = "曲名が指定されていません。";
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

  // --- ★追加：タブボタンのクリックイベント処理 ---
  const modeTabs = document.querySelectorAll('.mode-tab-btn');
  modeTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      const targetMode = e.target.getAttribute('data-target-mode');

      modeTabs.forEach(t => t.classList.remove('active'));
      e.target.classList.add('active');

      switchDisplayMode(targetMode);
    });
  });
});

// スプレッドシート取得（💡一括取得対応版）
async function fetchData(songName, mode) {
  try {
    // 💡 modeを送らず、曲名だけで一括リクエスト
    let fetchUrl = `${apiURL}?action=getDetails&songName=${encodeURIComponent(songName)}`;

    const response = await fetch(fetchUrl);
    if (!response.ok) throw new Error("Network response was not ok");

    const rawData = await response.json();
    if (!rawData || rawData.error) throw new Error("GAS execution error");

    fetchedDataBundle = rawData; // 一括データを丸ごと保存

    // 初期読み込み時のタブのアクティブ表示制御
    if (mode === 'key' || mode === 'singer') {
      currentTabMode = mode;
      const tabs = document.querySelectorAll('.mode-tab-btn');
      tabs.forEach(t => {
        if (t.getAttribute('data-target-mode') === mode) {
          tabs.forEach(tab => tab.classList.remove('active'));
          t.classList.add('active');
        }
      });
    }

    switchDisplayMode(currentTabMode);
  } catch (error) {
    console.error("Fetch error:", error);
    
    const resultArea = document.getElementById("resultArea");
    if (resultArea) {
      // HTML構造はそのまま、onclickを外してidを付与
      resultArea.innerHTML = `
        <div class="error-msg-box">
          <p class="error-text">データの取得に失敗しました。一時的な通信エラーの可能性があります。</p>
          <span class="retry-btn" id="retryFetchBtn">再試行</span>
        </div>
      `;
      
      // ボタンがクリックされたら、保持している曲名とモードで再検索を実行
      document.getElementById('retryFetchBtn').addEventListener('click', () => {
        // 検索中の表示に戻す
        resultArea.innerHTML = `<div class="loading-msg">検索中…</div>`;
        // 再取得を実行
        fetchData(targetSongName, currentMode);
      });
    }
  }
}

// ★追加：タブ切り替え時にデータを適切に割り振って、元の renderResult を呼ぶ関数
function switchDisplayMode(mode) {
  currentTabMode = mode;
  currentMode = mode; // 元々ある renderResult 内の keyMode 分岐ロジックに適合させます
  if (!fetchedDataBundle) return;

  if (mode === 'key') {
    allResults = fetchedDataBundle.keyMode || [];
  } else if (mode === 'singer') {
    allResults = fetchedDataBundle.singer || [];
  } else {
    allResults = fetchedDataBundle.normal || [];
  }

  renderResult(); // あなたが作成したメインの描画関数をそのまま実行
}

// データ作成メイン
function renderResult() {
  const resultArea = document.getElementById("resultArea");

  // ------------------------------------------
  // 💡【アップデート】mode=key（個人別キー表示）の場合の描画
  // ------------------------------------------
  if (currentMode === 'key') {
    renderKeyMode(resultArea);
    return;
  }

  // ------------------------------------------
  // 既存の通常表示 ＆ mode=singer の描画
  // ------------------------------------------
  const sortSelect = document.getElementById("sortSelect");
  const sortVal = sortSelect ? sortSelect.value : 'key_asc';

  let displayData = allResults.filter(item => {
    if (currentDisplayType === 'normal') return item.type === 'normal';
    return item.type === 'shorts' || item.type === 'short';
  });

  sortData(displayData, sortVal);

  let html = `
    <div class="channel-name-box">
      <span class="channel-label">対象楽曲</span>
      <p class="channel-name">${targetSongName}</p>
    </div>
  `;

  html += `
    <div class="filter-section">
      <div class="filter-row">
        <div class="video-type-box">
          <label><input type="radio" name="videoType" value="normal" ${currentDisplayType === 'normal' ? 'checked' : ''}><span>横動画</span></label>
          <label><input type="radio" name="videoType" value="shorts" ${currentDisplayType === 'shorts' ? 'checked' : ''}><span>ショート</span></label>
        </div>
        <div>
          <select id="sortSelect">
            <option value="key_asc" ${sortVal === 'key_asc' ? 'selected' : ''}>キー順</option>
            <option value="channel_asc" ${sortVal === 'channel_asc' ? 'selected' : ''}>チャンネル名順</option>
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

  // 💡 mode=singer のときはヘッダーの文字を「歌い手名〜」に切り替える
  const mainHeaderLabel = currentMode === 'singer' ? '歌い手名 / 投稿日・チャンネル名' : 'タイトル / 投稿日・チャンネル名';

  html += `
    <div class="card-block">
      <div class="table-head">
        <div class="table-col col-main">${mainHeaderLabel}</div>
        <div class="table-col col-sub">キー</div>
      </div>
  `;

  displayData.forEach((item) => {
    const formatDate = (dateStr) => {
      if (!dateStr) return "";
      const d = new Date(dateStr);
      return `${d.getFullYear()}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getDate().toString().padStart(2, '0')}`;
    };

    const ytDate = formatDate(item.date);
    const nnDate = formatDate(item.nnDate);

    let keyDisplay = (item.key && item.key.trim() !== "") ? item.key : "-";
    if (item.note) {
      keyDisplay += `<br><span class="octave-text">(${item.note})</span>`;
    }

    const hasYt = !!item.url;
    const hasNico = !!item.nnUrl;
    const prevRow = document.querySelector(`.table-row[data-id="${item.url || item.nnUrl}"]`);
    const currentMode = prevRow ? prevRow.getAttribute('data-mode') : (hasYt ? 'yt' : 'nn');

    html += `
      <div class="table-row" data-mode="${currentMode}" data-id="${item.url || item.nnUrl}">
        <div class="bookmark-tabs">
          ${hasYt ? `<div class="tab tab-yt" data-target="yt"></div>` : `<div class="tab-spacer"></div>`}
          ${hasNico ? `<div class="tab tab-nn" data-target="nn"></div>` : `<div class="tab-spacer"></div>`}
        </div>
        <div class="table-col-value col-main">
          <div class="title-info-container">
            ${hasYt ? `
              <div class="info-yt">
                <a href="${item.url}" target="_blank" class="song-link">${item.title} <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
                <div class="sub-details">${ytDate ? ytDate + ' | ' : ''}${item.singer || ""}</div>
              </div>
            ` : ''}
            ${hasNico ? `
              <div class="info-nn">
                <a href="${item.nnUrl}" target="_blank" class="song-link">${item.nnTitle} <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
                <div class="sub-details">${nnDate ? nnDate + ' | ' : ''}${item.nnSinger || ""}</div>
              </div>
            ` : ''}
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

// 💡 mode=key 専用のカード描画（キーでまとめ、備考ごとにバッジと段組みを表示する版）
function renderKeyMode(resultArea) {
  let filteredData = allResults.filter(item => {
    if (currentDisplayType === 'normal') return item.type === 'normal';
    return item.type === 'shorts' || item.type === 'short';
  });

  let html = `
    <div class="channel-name-box">
      <span class="channel-label">対象楽曲</span>
      <p class="channel-name">${targetSongName}</p>
    </div>
    <div class="filter-section">
      <div class="filter-row">
        <div class="video-type-box">
          <label><input type="radio" name="videoType" value="normal" ${currentDisplayType === 'normal' ? 'checked' : ''}><span>横動画</span></label>
          <label><input type="radio" name="videoType" value="shorts" ${currentDisplayType === 'shorts' ? 'checked' : ''}><span>ショート</span></label>
        </div>
      </div>
    </div>
  `;

  if (filteredData.length === 0) {
    html += `<p class='no-data-box'>このカテゴリの動画はありません。</p>`;
    resultArea.innerHTML = html;
    bindEvents();
    return;
  }

  const keyOrder = ["±0", "-1", "-2", "-3", "-4", "-5", "-6", "+6", "+5", "+4", "+3", "+2", "+1"];

  // ① 「キー単体」で大きくグループ化
  const keyGroupMap = {};
  const uniqueKeys = [];

  filteredData.forEach(item => {
    const k = (item.key && item.key.trim() !== "") ? item.key.trim() : "±0";
    if (!keyGroupMap[k]) {
      keyGroupMap[k] = [];
      uniqueKeys.push(k);
    }
    keyGroupMap[k].push(item);
  });

  uniqueKeys.sort((a, b) => {
    let idxA = keyOrder.indexOf(a);
    let idxB = keyOrder.indexOf(b);
    if (idxA === -1) idxA = 999;
    if (idxB === -1) idxB = 999;
    return idxA - idxB;
  });

  // ② 各キーのカードを生成
  // ② 各キーのカードを生成
  uniqueKeys.forEach(kVal => {
    const keyRows = keyGroupMap[kVal];

    // そのキー全体の「総本数」を計算
    const totalUrls = new Set();
    keyRows.forEach(item => {
      const url = item.url || item.nnUrl;
      if (url) totalUrls.add(url);
    });

    const displayTitle = `<span class="key-main-text">${kVal}</span>`;

    // 💡 楕円の背景（key-badge-item）を外し、シンプルな文字用のクラスにします
    const countText = `
      <div class="key-group-badges-top">
        <span class="key-count-text-top">${totalUrls.size}本</span>
      </div>
    `;

    html += `
      <div class="key-card-block">
        <div class="key-group-title">
          ${displayTitle}
          ${countText}
        </div>
        <div class="key-card-content">
    `;

    // ③ キーの中でさらに「備考」ごとに小分け
    const noteGroupMap = {};
    const noteInOrder = [];

    keyRows.forEach(item => {
      const note = (item.note && item.note.trim() !== "") ? item.note.trim() : "備考なし";
      if (!noteGroupMap[note]) {
        noteGroupMap[note] = [];
        noteInOrder.push(note);
      }
      noteGroupMap[note].push(item);
    });

    // 備考セクションの並び順
    // 💡 備考セクションの並び順（※数字の小さい順にも対応）
    noteInOrder.sort((a, b) => {
      const getNotePriority = (note) => {
        if (note === "備考なし") return 0;
        if (note.includes("基準")) return 1;
        if (/^※[0-9０-９]+$/.test(note)) return 2; // ※数字（全角半角両対応）
        if (note === "※") return 3;
        if (note.includes("サビ下")) return 4;
        if (note.includes("オク上")) return 5;
        if (note.includes("オク下")) return 6;
        return 7;
      };

      const priorityA = getNotePriority(a);
      const priorityB = getNotePriority(b);

      // どちらも「※数字」だった場合は、数字の小さい順に並び替える
      if (priorityA === 2 && priorityB === 2) {
        // 全角数字を半角数字に変換して数値を抽出
        const numA = parseInt(a.replace(/[^0-9０-９]/g, "").replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)), 10);
        const numB = parseInt(b.replace(/[^0-9０-９]/g, "").replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)), 10);
        return numA - numB;
      }

      // それ以外は優先度の番号順に並び替える
      return priorityA - priorityB;
    });

    // ④ 各備考ごとの処理（ここで人数と本数を計算！）
    noteInOrder.forEach((noteVal, noteIdx) => {
      const noteRows = noteGroupMap[noteVal];

      // 同一URL（動画）をマージする処理
      const urlMergeMap = new Map();
      noteRows.forEach(item => {
        const url = item.url || item.nnUrl || "#";
        if (!urlMergeMap.has(url)) urlMergeMap.set(url, []);
        urlMergeMap.get(url).push(item);
      });

      const mergedButtons = [];
      urlMergeMap.forEach((items, url) => {
        items.sort((a, b) => (a.ruby || a.name || "").localeCompare((b.ruby || b.name || ""), 'ja'));
        const combinedName = items.map(it => it.name.trim()).join(" ＆ ");
        const combinedRawName = items.map(it => (it.rawName || it.name).trim()).join(" ＆ ");
        const representativeRuby = items[0].ruby || items[0].name || "";

        mergedButtons.push({
          name: combinedName,
          rawName: combinedRawName,
          ruby: representativeRuby,
          url: url
        });
      });

      // 💡 【修正】この「備考ごと」の重複なし人数と総動画（URL）数をここで算出！
      const uniqueSingersInNote = new Set();
      noteRows.forEach(item => {
        if (item.rawName) uniqueSingersInNote.add(item.rawName.trim());
      });
      const singerCount = uniqueSingersInNote.size;
      const videoCount = mergedButtons.length;

      // 50音順ソート
      mergedButtons.sort((a, b) => a.ruby.localeCompare(b.ruby, 'ja'));

      // B列（rawName）基準の被りカウント
      const nameCounts = {};
      mergedButtons.forEach(btn => {
        nameCounts[btn.rawName] = (nameCounts[btn.rawName] || 0) + 1;
      });
      const currentNameIndex = {};

      // 2つ目以降の備考の間に区切り線を入れる
      if (noteIdx > 0) {
        html += `<div class="key-note-divider"></div>`;
      }

      // 💡 【修正】備考ラベルの横に「●人 (●本)」のバッジを並べるHTML構造
      html += `
        <div class="key-note-header-row">
          <span class="key-note-text">${noteVal !== "備考なし" ? noteVal : "備考なし"}</span>
          <div class="key-group-badges">
            <span class="key-badge-item-person">${singerCount}人</span>
          </div>
        </div>
      `;

      html += `<div class="singer-flex-container">`;

      mergedButtons.forEach(btn => {
        let displayName = btn.name;
        if (nameCounts[btn.rawName] > 1) {
          currentNameIndex[btn.rawName] = (currentNameIndex[btn.rawName] || 0) + 1;
          const numCircle = String.fromCodePoint(0x2460 + currentNameIndex[btn.rawName] - 1);
          displayName = `${btn.name} ${numCircle}`;
        }

        html += `
          <a href="${btn.url}" target="_blank" class="singer-badge-btn">
            ${displayName}<i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        `;
      });

      html += `</div>`; // singer-flex-container
    });

    html += `
        </div>
      </div>
    `; // key-card-block
  });

  resultArea.innerHTML = html;
  bindEvents();
}

function bindEvents() {
  // 動画タイプ切り替え（通常表示・mode=key共通で動くように設定）
  document.querySelectorAll('input[name="videoType"]').forEach(r => {
    // 既存のイベントリスナーが重複しないよう、一度クローンするか単純に上書き処理
    r.removeEventListener('change', handleVideoTypeChange);
    r.addEventListener('change', handleVideoTypeChange);
  });

  const ss = document.getElementById("sortSelect");
  if (ss) ss.addEventListener('change', renderResult);

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      const row = e.target.closest('.table-row');
      const targetMode = e.target.closest('.tab').dataset.target;
      row.setAttribute('data-mode', targetMode);
    });
  });
}

// ラジオボタン変更時のハンドラー
function handleVideoTypeChange(e) {
  currentDisplayType = e.target.value;
  renderResult();
}

function sortData(data, sortVal) {
  const [key, order] = sortVal.split('_');
  const keyOrder = ["±0", "-1", "-2", "-3", "-4", "-5", "-6", "+6", "+5", "+4", "+3", "+2", "+1"];

  data.sort((a, b) => {
    let res = 0;
    if (key === 'channel') {
      const getActiveChannel = (item) => {
        const row = document.querySelector(`.table-row[data-id="${item.url || item.nnUrl}"]`);
        const mode = row ? row.getAttribute('data-mode') : (item.url ? 'yt' : 'nn');
        return (mode === 'nn' ? item.nnSinger : item.singer) || "";
      };
      res = getActiveChannel(a).localeCompare(getActiveChannel(b), 'ja');
    }
    if (key === 'date') {
      const dateA = new Date(a.date || a.nnDate || 0);
      const dateB = new Date(b.date || b.nnDate || 0);
      res = dateA - dateB;
    } else if (key === 'key') {
      const valA = (a.key && a.key.trim() !== "") ? keyOrder.indexOf(a.key) : 999;
      const valB = (b.key && b.key.trim() !== "") ? keyOrder.indexOf(b.key) : 999;

      if (valA !== valB) {
        res = valA - valB;
      } else {
        const getNotePriority = (note) => {
          if (!note) return 0;
          if (note.includes("基準")) return -1;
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