document.addEventListener("DOMContentLoaded", () => {
  //メニューバー
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'css/menu.css';
  document.head.appendChild(link);

  const menuHtml = `
    <div id="menu-trigger" class="menu-trigger">
      <span></span><span></span><span></span>
    </div>
    <div id="side-menu" class="side-menu">
      <div class="menu-header">MENU</div>
      <nav class="menu-list">
        <a href="index.html">ホーム</a>
        <a href="song_list.html">楽曲・プレイリスト一覧</a>
        <a href="composer_list.html">作曲者・歌手一覧</a>
        <a href="utaite_list.html">歌い手一覧</a>
        <a href="channel_key.html">チャンネルから探す</a>
        <a href="video_key.html">動画から探す</a>
        <a href="search.html">歌ってみたを探す</a>
        <a href="precautions.html">注意事項</a>
      </nav>
    </div>
    <div id="menu-overlay" class="menu-overlay"></div>
  `;
  document.body.insertAdjacentHTML('beforeend', menuHtml);

  const trigger = document.getElementById('menu-trigger');
  const menu = document.getElementById('side-menu');
  const overlay = document.getElementById('menu-overlay');

  const toggleMenu = () => {
    trigger?.classList.toggle('active');
    menu?.classList.toggle('active');
    overlay?.classList.toggle('active');
  };

  trigger?.addEventListener('click', toggleMenu);
  overlay?.addEventListener('click', toggleMenu);

  //ヘルプモーダル
  const helpOverlay = document.getElementById('helpModalOverlay');
  const openHelpBtn = document.getElementById('openHelpBtn');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  const helpModal = document.getElementById('helpModal');
  const pageShell = document.querySelector('.page-shell');

  function positionHelpModal() {
    if (pageShell && helpModal) {
      const rect = pageShell.getBoundingClientRect();
      helpModal.style.left = `${rect.left + rect.width / 2}px`;
    }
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

// ===== 共通メッセージ =====
const MESSAGE = {
  NETWORK_ERROR: "データの取得に失敗しました。一時的な通信エラーの可能性があります。",
  NOT_FOUND: "見つかりませんでした。",
  NO_CATEGORY: "このカテゴリの動画はありません。",
  LOADING: "検索中…",
  LOADING_DATA: "読み込み中…",
};

// ===== 共通関数 =====
function showLoading(resultArea, message = MESSAGE.LOADING) {
  resultArea.innerHTML = `
    <div class="loading-msg">${message}</div>
  `;
}

function showNoData(resultArea, message = MESSAGE.NOT_FOUND) {
  resultArea.innerHTML = `
    <p class="no-data-box">${message}</p>
  `;
}

function showError(resultArea, message, retryCallback) {
  resultArea.innerHTML = `
    <div class="error-msg-box">
      <p class="error-text">${message}</p>
      <span class="retry-btn" id="retryBtn">再試行</span>
    </div>
  `;

  document
    .getElementById("retryBtn")
    ?.addEventListener("click", retryCallback);
}

function setupResultAreaEvents({
  onTypeChange,
  onSortChange,
  onTabClick
}) {
  const resultArea = document.getElementById("resultArea");
  if (!resultArea) return;

  resultArea.addEventListener("change", (e) => {

    if (e.target.name === "videoType") {
      onTypeChange?.(e.target.value);

    } else if (e.target.id === "sortSelect") {
      onSortChange?.();
    }

  });

  resultArea.addEventListener("click", (e) => {

    const tab = e.target.closest(".tab");
    if (!tab) return;

    onTabClick?.(tab);

  });
}

function setupSearchEvents({
  onSearch
}) {
  const searchBtn = document.getElementById("searchBtn");
  const resultArea = document.getElementById("resultArea");
  const searchInput = document.getElementById("searchInput");

  if (searchBtn) {
    searchBtn.addEventListener("click", () => {
      onSearch({
        searchBtn,
        resultArea,
        searchInput
      });
    });
  }

  if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        onSearch({
          searchBtn,
          resultArea,
          searchInput
        });
      }
    });
  }
}