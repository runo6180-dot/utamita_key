// --- 設定情報 ---
const SUPABASE_URL = "https://cypfzntcgmydbizacjvc.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5cGZ6bnRjZ215ZGJpemFjanZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM3OTE0NTYsImV4cCI6MjA4OTM2NzQ1Nn0.spMGohdeaZXDwi8cOFtErbgwdDwt2ZSJJqFi6t-Ps_o";
const YOUTUBE_API_KEY = "AIzaSyAHgMviuK8dImsOa91FNCHJYYNyib3TxNU";

// --- 1. Supabaseクライアントの初期化 ---
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- 2. グローバル変数 ---
let currentAllData = [];
let currentDisplayType = 'normal';
let currentSortType = 'newest';

// --- 3. 初期イベント設定 ---
window.addEventListener('DOMContentLoaded', () => {
  const helpOverlay = document.getElementById('helpModalOverlay');
  const openHelpBtn = document.getElementById('openHelpBtn');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  const helpModal = document.getElementById('helpModal');
  const pageShell = document.querySelector('.page-shell');

  // --- 詳細検索メニューの開閉処理 ---
  const toggleAdvancedBtn = document.getElementById('toggleAdvancedBtn');
  const advancedSearchMenu = document.getElementById('advancedSearchMenu');
  const arrowIcon = toggleAdvancedBtn?.querySelector('.arrow-icon');

  if (toggleAdvancedBtn && advancedSearchMenu) {
    toggleAdvancedBtn.addEventListener('click', () => {
      if (advancedSearchMenu.style.display === 'none') {
        advancedSearchMenu.style.display = 'block';
        if (arrowIcon) arrowIcon.textContent = '▲';
      } else {
        advancedSearchMenu.style.display = 'none';
        if (arrowIcon) arrowIcon.textContent = '▼';
      }
    });
  }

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
  const searchBtn = document.getElementById("searchBtn");
  const searchInput = document.getElementById("searchInput");

  if (searchBtn) {
    searchBtn.addEventListener("click", mainSearch);
  }

  if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === 'Enter') mainSearch();
    });
  }

  if (descCheck && searchInput) {
    descCheck.addEventListener("change", () => {
      if (descCheck.checked) {
        searchInput.placeholder = "曲名と本家動画IDを入力...";
      } else {
        searchInput.placeholder = "曲名を入力...";
      }
    });
  }
});

// --- 4. 補助関数 ---
function parseISO8601ToSeconds(duration) {
  if (!duration || typeof duration !== 'string') return 0;

  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const h = (parseInt(match[1]) || 0);
  const m = (parseInt(match[2]) || 0);
  const s = (parseInt(match[3]) || 0);
  return h * 3600 + m * 60 + s;
}

// --- 🌟 URLからチャンネルID（UC）を取得またはAPIで変換する関数 🌟 ---
async function convertToChannelId(inputStr) {
  if (!inputStr) return "";
  let trimmed = inputStr.trim();

  // 1. パラメータ（?si=... や &feature=... など）を完全に除去
  trimmed = trimmed.split(/[?#]/)[0];

  // 2. すでに「UC」から始まるIDが直接入力されている場合はそのまま返す
  if (/^UC[a-zA-Z0-9_-]{22}$/.test(trimmed)) {
    return trimmed;
  }

  // URLからチャンネルの識別部分を抽出する
  let handleOrName = "";

  if (trimmed.includes("youtube.com/")) {
    // URLの形式ごとに分解
    if (trimmed.includes("/@")) {
      // 例: https://www.youtube.com/@9Lana -> @9Lana
      handleOrName = "@" + trimmed.split("/@")[1].split("/")[0];
    } else if (trimmed.includes("/channel/")) {
      // 例: https://www.youtube.com/channel/UCxxxx -> UCxxxx
      const possibleId = trimmed.split("/channel/")[1].split("/")[0];
      if (/^UC[a-zA-Z0-9_-]{22}$/.test(possibleId)) return possibleId;
    } else if (trimmed.includes("/c/")) {
      // 例: https://www.youtube.com/c/ChannelName -> ChannelName
      handleOrName = trimmed.split("/c/")[1].split("/")[0];
    } else if (trimmed.includes("/user/")) {
      // 例: https://www.youtube.com/user/UserName -> UserName
      handleOrName = trimmed.split("/user/")[1].split("/")[0];
    }
  } else if (trimmed.startsWith("@")) {
    handleOrName = trimmed;
  } else if (/^[a-zA-Z0-9_.-]+$/.test(trimmed) && !trimmed.startsWith("UC")) {
    // UCから始まらない単なる文字列なら、頭に@をつけてハンドル扱いにする
    handleOrName = "@" + trimmed;
  }

  // 3. ハンドル名（@名前）やカスタムURL名が取得できた場合、YouTube APIを使ってUCに変換
  if (handleOrName) {
    try {
      // @付きのハンドルの場合は forHandle、それ以外は forUsername を使用する
      const isHandle = handleOrName.startsWith("@");
      const paramName = isHandle ? "forHandle" : "forUsername";

      const url = `https://www.googleapis.com/youtube/v3/channels?part=id&${paramName}=${encodeURIComponent(handleOrName)}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return "";

      const data = await res.json();
      if (data && data.items && data.items.length > 0) {
        return data.items[0].id; // ➔ 見つかった「UC...」のIDを返す
      }
    } catch (err) {
      console.error("Channel ID conversion error:", err);
    }
  }

  // どれにも該当せず変換できなかった場合は空文字を返す（または元の入力をそのままにする）
  return "";
}

// --- 🌟追加：入力された文字列（URL混じり可）から動画IDのみを取り出す関数 ---
function extractVideoIds(inputText) {
  if (!inputText) return [];

  // 空白（スペースや改行）で分割
  const rawWords = inputText.trim().split(/\s+/);

  // YouTube用とニコニコ動画用の正規表現
  const youtubeReg = /(?:youtube\.com\/(?:watch\?.*v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const niconicoReg = /(?:nicovideo\.js\/watch|nico\.ms)\/([a-z]{2}\d+)/; // sm12345 や so12345 など

  return rawWords.map(word => {
    // 1. YouTubeのURL判定
    const ytMatch = word.match(youtubeReg);
    if (ytMatch && ytMatch[1]) {
      return ytMatch[1].toLowerCase();
    }

    // 2. ニコニコ動画のURL判定
    const nicoMatch = word.match(niconicoReg);
    if (nicoMatch && nicoMatch[1]) {
      return nicoMatch[1].toLowerCase();
    }

    // 3. URLではない（直打ちのIDなど）ならそのまま小文字にして返す
    return word.toLowerCase();
  }).filter(word => word !== ""); // 空の要素を除外
}

// --- 5. メイン検索処理 ---
// --- 5. メイン検索処理（概要欄・チャンネル両方複数対応版） ---
async function mainSearch() {
  const searchInputEl = document.getElementById('searchInput');
  if (!searchInputEl) return;

  const fullQuery = searchInputEl.value.trim();

  // アコーディオン内の独立した各入力欄から値を読み取る
  const descQuery = document.getElementById('descSearchInput')?.value.trim() || '';
  const rawChannelInput = document.getElementById('channelIdInput')?.value.trim() || '';
  const startDate = document.getElementById('startDateInput')?.value || '';
  const endDate = document.getElementById('endDateInput')?.value || '';

  // 1️⃣ 【概要欄検索の単体チェック】概要欄に入力があるのに、他の欄がすべて空っぽの場合はアラート
  if (descQuery && !fullQuery && !rawChannelInput && !startDate && !endDate) {
    alert("概要欄（動画ID・URL）のみでの検索はできません。曲名、チャンネル、または日付のいずれかも合わせて入力してください。");
    return;
  }

  // 2️⃣ 【完全な空っぽ防止】すべての入力欄が完全に空っぽの場合もアラートを出して止める
  if (!fullQuery && !descQuery && !rawChannelInput && !startDate && !endDate) {
    alert("検索キーワード、または絞り込み条件（チャンネル・日付など）を入力してください。");
    return;
  }

  // メイン窓の単語分解（1語目をSupabaseへ送る）
  const searchWords = fullQuery.split(/\s+/);
  const firstWord = searchWords[0] || '';

  // 専用の関数を呼び出して検索キーワード（ID）の配列を作る
  const descWords = extractVideoIds(descQuery);

  const resultArea = document.getElementById("resultArea");
  if (resultArea) {
    resultArea.innerHTML = `<div class="loading-msg">検索中…</div>`;
  }

  // エラー＆再検索ボタン表示関数
  const renderErrorWithRetry = (message) => {
    if (!resultArea) return;
    resultArea.innerHTML = `
      <div class="error-msg-box">
        <p class="error-text">${message}</p>
        <span class="retry-btn" id="retrySearchBtn">再試行</span>
      </div>
    `;
    document.getElementById('retrySearchBtn').addEventListener('click', mainSearch);
  };

  // 🌟【追加・修正】複数のチャンネル入力をループ処理でチャンネルID配列に変換する
  let channelIds = [];
  if (rawChannelInput) {
    // スペース区切りで分割
    const rawChannelWords = rawChannelInput.trim().split(/\s+/);

    for (let word of rawChannelWords) {
      let trimmed = word.replace(/[?#].*$/, ''); // パラメータ除去

      if (/^UC[a-zA-Z0-9_-]{22}$/.test(trimmed)) {
        channelIds.push(trimmed);
      } else {
        let handleOrName = "";
        if (trimmed.includes("youtube.com/")) {
          if (trimmed.includes("/@")) handleOrName = "@" + trimmed.split("/@")[1].split("/")[0];
          else if (trimmed.includes("/channel/")) {
            const possibleId = trimmed.split("/channel/")[1].split("/")[0];
            if (/^UC[a-zA-Z0-9_-]{22}$/.test(possibleId)) channelIds.push(possibleId);
          } else if (trimmed.includes("/c/")) handleOrName = trimmed.split("/c/")[1].split("/")[0];
          else if (trimmed.includes("/user/")) handleOrName = trimmed.split("/user/")[1].split("/")[0];
        } else if (trimmed.startsWith("@")) {
          handleOrName = trimmed;
        }

        if (handleOrName) {
          try {
            const isHandle = handleOrName.startsWith("@");
            const paramName = isHandle ? "forHandle" : "forUsername";
            const url = `https://www.googleapis.com/youtube/v3/channels?part=id&${paramName}=${encodeURIComponent(handleOrName)}&key=${YOUTUBE_API_KEY}`;
            const res = await fetch(url);
            if (res.ok) {
              const data = await res.json();
              if (data && data.items && data.items.length > 0) {
                channelIds.push(data.items[0].id);
              }
            }
          } catch (err) {
            console.error("Channel ID conversion error:", err);
          }
        }
      }
    }

    // チャンネルの入力があったのに、1つもIDに変換できなかった場合はエラーにして終了
    if (channelIds.length === 0) {
      if (resultArea) resultArea.innerHTML = `<div class="no-data-box">有効なチャンネルURL、またはIDを入力してください。</div>`;
      return;
    }
  }

  let idList = [];

  // --- STEP 1: Supabase RPCの呼び出し ---
  try {
    // 🌟 複数チャンネル対応のため、配列をカンマ区切りの文字列にする（空ならnull）
    const targetChannelsStr = channelIds.length > 0 ? channelIds.join(',') : null;

    const { data: ids, error } = await supabaseClient.rpc('search_videos', {
      search_term: firstWord,
      target_channel_id: targetChannelsStr, // 🌟 カンマ区切りで送信
      start_date: startDate || null,
      end_date: endDate || null
    });

    if (!error && (!ids || ids.length === 0)) {
      if (resultArea) {
        resultArea.innerHTML = `<div class="no-data-box">見つかりませんでした。</div>`;
      }
      return;
    }

    if (error) {
      renderErrorWithRetry("データの取得に失敗しました。一時的な通信エラーの可能性があります。");
      return;
    }

    idList = ids.map(v => v.videoId);

  } catch (supabaseFetchError) {
    renderErrorWithRetry("データの取得に失敗しました。一時的な通信エラーの可能性があります。");
    return;
  }

  // 🛑【無駄なAPI消費対策】Supabaseからデータが返ってきた時点で500件以上なら終了
  if (idList.length >= 500) {
    if (resultArea) {
      resultArea.innerHTML = `<div class="no-data-box">検索結果が多すぎます（${idList.length}件）。キーワードや日付で条件を絞り込んでみてください。</div>`;
    }
    return;
  }

  // --- STEP 2: YouTube APIで詳細情報を取得 ＆ 各種条件で絞り込み ---
  let allVideoDetails = [];
  const isExact = document.getElementById('exactCheck')?.checked || false;

  try {
    for (let i = 0; i < idList.length; i += 50) {
      const chunk = idList.slice(i, i + 50);
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,status&id=${chunk.join(',')}&key=${YOUTUBE_API_KEY}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(`YouTube API error`);
      const data = await res.json();

      const processed = data.items
        .filter(item => item.status && item.status.privacyStatus === 'public')
        .filter(item => {
          const title = (item.snippet.title || "").toLowerCase();
          const desc = (item.snippet.description || "").toLowerCase();

          // 1️⃣ 【タイトル（メイン検索窓）の絞り込み】
          if (isExact) {
            if (!title.includes(fullQuery.toLowerCase())) return false;
          } else {
            const titleMatch = searchWords.every(word => title.includes(word.toLowerCase()));
            if (!titleMatch) return false;
          }

          // 2️⃣ 【アコーディオン内：概要欄の絞り込み】（someを使ったOR検索）
          if (descWords.length > 0) {
            const descMatch = descWords.some(word => desc.includes(word));
            if (!descMatch) return false;
          }

          return true;
        })
        .map(item => {
          const durationStr = (item.contentDetails && item.contentDetails.duration)
            ? item.contentDetails.duration
            : null;

          const sec = parseISO8601ToSeconds(durationStr);
          item.customType = (sec > 0 && sec <= 61) ? 'shorts' : 'normal';
          return item;
        });

      allVideoDetails = allVideoDetails.concat(processed);
    }

    currentAllData = allVideoDetails;
    renderResult();

  } catch (youtubeError) {
    console.error(youtubeError);
    renderErrorWithRetry("データの取得に失敗しました。一時的な通信エラーの可能性があります。");
  }
}

// --- 6. 描画処理 ---
function renderResult() {
  const resultArea = document.getElementById("resultArea");
  if (!resultArea) return;

  let displayData = currentAllData.filter(v => v.customType === currentDisplayType);

  if (currentSortType === 'newest') {
    displayData.sort((a, b) => new Date(b.snippet.publishedAt) - new Date(a.snippet.publishedAt));
  } else if (currentSortType === 'oldest') {
    displayData.sort((a, b) => new Date(a.snippet.publishedAt) - new Date(b.snippet.publishedAt));
  } else if (currentSortType === 'views') {
    displayData.sort((a, b) => Number(b.statistics.viewCount || 0) - Number(a.statistics.viewCount || 0));
  } else if (currentSortType === 'likes') {
    displayData.sort((a, b) => Number(b.statistics.likeCount || 0) - Number(a.statistics.likeCount || 0));
  } else if (currentSortType === 'channel') {
    displayData.sort((a, b) => a.snippet.channelTitle.localeCompare(b.snippet.channelTitle, 'ja'));
  }

  let html = `
    <div class="filter-section">
      <div class="filter-row">
        <div class="video-type-box">
          <label><input type="radio" name="vType" value="normal" ${currentDisplayType === 'normal' ? 'checked' : ''}><span>横動画</span></label>
          <label><input type="radio" name="vType" value="shorts" ${currentDisplayType === 'shorts' ? 'checked' : ''}><span>ショート</span></label>
        </div>
        <div>
        <select id="sortSelect">
          <option value="newest" ${currentSortType === 'newest' ? 'selected' : ''}>新しい順</option>
          <option value="oldest" ${currentSortType === 'oldest' ? 'selected' : ''}>古い順</option>
          <option value="channel" ${currentSortType === 'channel' ? 'selected' : ''}>チャンネル名順</option>
          <option value="views" ${currentSortType === 'views' ? 'selected' : ''}>再生回数順</option>
          <option value="likes" ${currentSortType === 'likes' ? 'selected' : ''}>高評価順</option>
        </select>
      </div>
    </div>
  `;

  if (displayData.length === 0) {
    html += `<p class='no-data-box'>このカテゴリの動画はありません。</p>`;
    resultArea.innerHTML = html;
    bindEvents();
    return;
  }

  html += `<div class="card-block">
                <div class="table-head">
                    <div class="table-col video-info-box">タイトル / 投稿日・チャンネル名・統計</div>
                </div>`;

  displayData.forEach(item => {
    const s = item.snippet;
    const stats = item.statistics || {};
    const dateRaw = new Date(s.publishedAt);
    const date = `${dateRaw.getFullYear()}/${(dateRaw.getMonth() + 1).toString().padStart(2, '0')}/${dateRaw.getDate().toString().padStart(2, '0')}`;
    const url = (item.customType === 'shorts') ? `https://www.youtube.com/shorts/${item.id}` : `https://www.youtube.com/watch?v=${item.id}`;

    html += `
            <div class="table-row">
                <div class="table-col-value video-info-box">
                    <div class="title-info-container">
                        <div class="video-title-box">
                            <a href="${url}" target="_blank" class="song-link">${s.title}<i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
                        </div>
                        
                        <div class="sub-details-container">
                            <div class="sub-details">${date} | ${s.channelTitle}</div>
                            <div class="sub-details-right">
                                <span class="stat-item">
                                    <i class="fa-solid fa-arrow-trend-up"></i>
                                    <span class="stat-value">${Number(stats.viewCount || 0).toLocaleString()}</span>
                                </span>
                                <span class="stat-item">
                                    <i class="fa-solid fa-thumbs-up"></i>
                                    <span class="stat-value">${stats.likeCount ? Number(stats.likeCount).toLocaleString() : '-'}</span>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;
  });

  html += `</div>`;
  resultArea.innerHTML = html;
  const rows = resultArea.querySelectorAll('.table-row');
  if (rows.length > 0) {
    let maxViewsWidth = 0;
    let maxLikesWidth = 0;

    rows.forEach(row => {
      const viewsArea = row.querySelector('.stat-item:first-child');
      const likesArea = row.querySelector('.stat-item:last-child');

      viewsArea.style.width = 'auto';
      likesArea.style.width = 'auto';

      maxViewsWidth = Math.max(maxViewsWidth, viewsArea.offsetWidth);
      maxLikesWidth = Math.max(maxLikesWidth, likesArea.offsetWidth);
    });

    rows.forEach(row => {
      const viewsArea = row.querySelector('.stat-item:first-child');
      const likesArea = row.querySelector('.stat-item:last-child');

      viewsArea.style.setProperty('width', Math.ceil(maxViewsWidth) + 'px', 'important');
      likesArea.style.setProperty('width', Math.ceil(maxLikesWidth) + 'px', 'important');
    });
  }
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll('input[name="vType"]').forEach(r => {
    r.addEventListener('change', e => {
      currentDisplayType = e.target.value;
      renderResult();
    });
  });
  const ss = document.getElementById("sortSelect");
  if (ss) {
    ss.addEventListener('change', e => {
      currentSortType = e.target.value;
      renderResult();
    });
  }
}