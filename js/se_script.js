// --- 設定情報 ---
const SUPABASE_URL = "https://cypfzntcgmydbizacjvc.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5cGZ6bnRjZ215ZGJpemFjanZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM3OTE0NTYsImV4cCI6MjA4OTM2NzQ1Nn0.spMGohdeaZXDwi8cOFtErbgwdDwt2ZSJJqFi6t-Ps_o";
const YOUTUBE_API_KEY = "AIzaSyAHgMviuK8dImsOa91FNCHJYYNyib3TxNU";

// --- 1. Supabaseクライアントの初期化 ---
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- 2. グローバル変数 ---
let allResults = [];
let displayType = 'normal';
let sortType = 'date_desc';

// --- 3. 初期イベント設定 ---
window.addEventListener('DOMContentLoaded', () => {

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

  setupResultAreaEvents({
    onTypeChange: (value) => {
      displayType = value;
      renderResult();
    },
    onSortChange: () => {
      sortType = document.getElementById("sortSelect").value;
      renderResult();
    }
  });

  setupSearchEvents({
    onSearch: mainSearch
  });

  // ↓ これだけ追加
  const searchInput = document.getElementById("searchInput");
  const descCheck = document.getElementById("descCheck");

  if (descCheck && searchInput) {
    descCheck.addEventListener("change", () => {
      searchInput.placeholder = descCheck.checked
        ? "曲名と本家動画IDを入力..."
        : "曲名を入力...";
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

  trimmed = trimmed.split(/[?#]/)[0];

  if (/^UC[a-zA-Z0-9_-]{22}$/.test(trimmed)) {
    return trimmed;
  }

  let handleOrName = "";

  if (trimmed.includes("youtube.com/")) {
    if (trimmed.includes("/@")) {
      handleOrName = "@" + trimmed.split("/@")[1].split("/")[0];
    } else if (trimmed.includes("/channel/")) {
      const possibleId = trimmed.split("/channel/")[1].split("/")[0];
      if (/^UC[a-zA-Z0-9_-]{22}$/.test(possibleId)) return possibleId;
    } else if (trimmed.includes("/c/")) {
      handleOrName = trimmed.split("/c/")[1].split("/")[0];
    } else if (trimmed.includes("/user/")) {
      handleOrName = trimmed.split("/user/")[1].split("/")[0];
    }
  } else if (trimmed.startsWith("@")) {
    handleOrName = trimmed;
  } else if (/^[a-zA-Z0-9_.-]+$/.test(trimmed) && !trimmed.startsWith("UC")) {
    handleOrName = "@" + trimmed;
  }

  if (handleOrName) {
    try {
      const isHandle = handleOrName.startsWith("@");
      const paramName = isHandle ? "forHandle" : "forUsername";

      const url = `https://www.googleapis.com/youtube/v3/channels?part=id&${paramName}=${encodeURIComponent(handleOrName)}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return "";

      const data = await res.json();
      if (data && data.items && data.items.length > 0) {
        return data.items[0].id;
      }
    } catch (err) {
      console.error("Channel ID conversion error:", err);
      throw err;
    }
  }

  return "";
}

function extractVideoIds(inputText) {
  if (!inputText) return [];

  const rawWords = inputText.trim().split(/\s+/);

  const youtubeReg = /(?:youtube\.com\/(?:watch\?.*v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const niconicoReg = /(?:nicovideo\.jp\/watch|nico\.ms)\/([a-z]{2}\d+)/;

  return rawWords.map(word => {
    // 1. YouTubeのURL判定
    const ytMatch = word.match(youtubeReg);
    if (ytMatch && ytMatch[1]) {
      return ytMatch[1];
    }

    // 2. ニコニコ動画のURL判定
    const nicoMatch = word.match(niconicoReg);
    if (nicoMatch && nicoMatch[1]) {
      return nicoMatch[1].toLowerCase();
    }

    return word;
  }).filter(word => word !== "");
}

// --- 5. メイン検索処理 ---
async function mainSearch() {
  const searchInputEl = document.getElementById('searchInput');
  if (!searchInputEl) return;

  const fullQuery = searchInputEl.value.trim();

  const descQuery = document.getElementById('descSearchInput')?.value.trim() || '';
  const rawChannelInput = document.getElementById('channelIdInput')?.value.trim() || '';
  const startDate = document.getElementById('startDateInput')?.value || '';
  const endDate = document.getElementById('endDateInput')?.value || '';

  if (descQuery && !fullQuery && !rawChannelInput && !startDate && !endDate) {
    alert("概要欄（動画ID・URL）のみでの検索はできません。曲名、チャンネル、または日付のいずれかも合わせて入力してください。");
    return;
  }

  if (!fullQuery && !descQuery && !rawChannelInput && !startDate && !endDate) {
    alert("検索キーワード、または絞り込み条件（チャンネル・日付など）を入力してください。");
    return;
  }

  const searchWords = fullQuery.split(/\s+/);
  const firstWord = searchWords[0] || '';

  const descWords = extractVideoIds(descQuery);

  const resultArea = document.getElementById("resultArea");
  if (resultArea) {
    showLoading(resultArea, MESSAGE.LOADING);
  }

  const renderErrorWithRetry = () => {
    showError(
      resultArea,
      MESSAGE.NETWORK_ERROR,
      mainSearch
    );
  };

  let channelIds = [];
  if (rawChannelInput) {
    const rawChannelWords = rawChannelInput.trim().split(/\s+/);

    try {
      for (const word of rawChannelWords) {
        const id = await convertToChannelId(word);
        if (id) channelIds.push(id);
      }
    } catch {
      renderErrorWithRetry();
      return;
    }

    if (channelIds.length === 0) {
      if (resultArea) resultArea.innerHTML = `<div class="no-data-box">有効なチャンネルURL、またはIDを入力してください。</div>`;
      return;
    }
  }

  let idList = [];

  try {
    const targetChannelsStr = channelIds.length > 0 ? channelIds.join(',') : null;

    const { data: ids, error } = await supabaseClient.rpc('search_videos', {
      search_term: firstWord,
      target_channel_id: targetChannelsStr,
      start_date: startDate || null,
      end_date: endDate || null
    });

    if (!error && (!ids || ids.length === 0)) {
      if (resultArea) {
        showNoData(resultArea, MESSAGE.NOT_FOUND);
      }
      return;
    }

    if (error) {
      renderErrorWithRetry();
      return;
    }

    idList = ids.map(v => v.videoId);

  } catch (supabaseFetchError) {
    renderErrorWithRetry();
    return;
  }

  if (idList.length >= 500) {
    if (resultArea) {
      resultArea.innerHTML = `<div class="no-data-box">検索結果が多すぎます（${idList.length}件）。キーワードや日付で条件を絞り込んでみてください。</div>`;
    }
    return;
  }

  allResults = [];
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

          const desc = item.snippet.description || "";

          if (isExact) {
            if (!title.includes(fullQuery.toLowerCase())) return false;
          } else {
            const titleMatch = searchWords.every(word => title.includes(word.toLowerCase()));
            if (!titleMatch) return false;
          }

          if (descWords.length > 0) {
            const descMatch = descWords.some(word =>
              desc.toLowerCase().includes(word.toLowerCase()) || desc.includes(word)
            );
            if (!descMatch) return false;
          }

          return true;
        })
        .map(item => {
          const durationStr = item.contentDetails?.duration;

          const sec = parseISO8601ToSeconds(durationStr);

          item.videoType = (sec > 0 && sec <= 61) ? "shorts" : "normal";
          item.publishDate = new Date(item.snippet.publishedAt);

          return item;
        });

      allResults = allResults.concat(processed);
    }

    renderResult();

  } catch (youtubeError) {
    console.error(youtubeError);
    renderErrorWithRetry();
  }
}

// --- 6. 描画処理 ---
function renderResult() {
  const resultArea = document.getElementById("resultArea");
  if (!resultArea) return;

  if (allResults.length === 0) {
    showNoData(resultArea, MESSAGE.NOT_FOUND);
    return;
  }

  let displayData = allResults.filter(v => v.videoType === displayType);

  if (sortType === "views") {

    displayData.sort((a, b) =>
      Number(b.statistics.viewCount || 0) -
      Number(a.statistics.viewCount || 0)
    );

  } else if (sortType === "likes") {

    displayData.sort((a, b) =>
      Number(b.statistics.likeCount || 0) -
      Number(a.statistics.likeCount || 0)
    );

  } else {

    sortData(displayData, sortType, item => ({
      date: item.publishDate,
      channel: item.snippet.channelTitle
    }));

  }

  let html = createFilter({
    currentType: displayType,
    sortValue: sortType,
    sortOptions: [
      { value: "date_desc", label: "新しい順" },
      { value: "date_asc", label: "古い順" },
      { value: "channel_asc", label: "チャンネル名順" },
      { value: "views", label: "再生回数順" },
      { value: "likes", label: "高評価順" }
    ]
  });

  if (displayData.length === 0) {
    html += `<p class='no-data-box'>${MESSAGE.NO_CATEGORY}</p>`;
    resultArea.innerHTML = html;
    return;
  }

  html += `<div class="card-block">
                <div class="table-head" style="display: flex; justify-content: space-between; align-items: center;">
                    <div class="table-col video-info-box">タイトル / 投稿日・チャンネル名・統計</div>
                    <div class="table-head-count">
                      ${displayData.length}件
                    </div>
                </div>`;

  displayData.forEach(item => {
    const s = item.snippet;
    const stats = item.statistics || {};
    const dateRaw = item.publishDate;
    const date = `${dateRaw.getFullYear()}/${(dateRaw.getMonth() + 1).toString().padStart(2, '0')}/${dateRaw.getDate().toString().padStart(2, '0')}`;
    const url = (item.videoType === 'shorts') ? `https://www.youtube.com/shorts/${item.id}` : `https://www.youtube.com/watch?v=${item.id}`;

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
}