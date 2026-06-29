const GAS_URL = "https://script.google.com/macros/s/AKfycbzIuj_cQvFUriQKPnkGTEt-3psDuXxNafnIisENbJAV_vaUuzZsVRARBV3kdkQURl42ng/exec";

// システム状態管理変数
let currentSystemMode = "normal"; // "normal" または "collabo"

// スプレッドシート読み込み
window.addEventListener('DOMContentLoaded', async () => {
  // データの取得処理を行う本体（リトライ時にも再利用できるよう関数化）
  async function loadSingerData() {
    const loadingArea = document.getElementById('loading');
    if (!loadingArea) return;

    // 1. 読み込み開始（または再試行時）に、クラスと表示内容を初期状態に戻す
    loadingArea.className = "loading-msg";
    loadingArea.style.display = "block";
    loadingArea.innerHTML = "データを読み込み中…";

    try {
      const response = await fetch(`${GAS_URL}?action=getSingerIndex`);
      const singerList = await response.json();
      renderSingers(singerList);
      initSearchModal(); // ポップアップ連動ロジックの初期化
    } catch (e) {
      console.error("Fetch Error:", e);
      
      // 2. エラー発生時、html側の loading-msg クラスを完全に消去して文字の残存（重複）を防ぐ
      loadingArea.className = "";
      loadingArea.innerHTML = `
        <div class="error-msg-box">
          <p class="error-text">データの取得に失敗しました。一時的な通信エラーの可能性があります。</p>
          <span class="retry-btn" id="retrySearchBtn">再試行</span>
        </div>
      `;

      // 3. イベントの蓄積・多重発火を防ぐため、onclick で安全に一回だけ登録する
      const retrySearchBtn = document.getElementById('retrySearchBtn');
      if (retrySearchBtn) {
        retrySearchBtn.onclick = () => {
          loadSingerData(); // ボタン押下時のみ安全に再実行
        };
      }
    }
  }

  // 初回のデータ読み込みを実行
  loadSingerData();

  // --- ここから下は元のモーダル処理を一切変更せずそのまま維持 ---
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

// リスト生成
function renderSingers(singerList) {
  const listContent = document.getElementById('list-content');
  document.getElementById('loading').style.display = 'none';

  let html = "";
  let currentSection = "";

  singerList.forEach(singer => {
    const firstChar = getSingleChar(singer.ruby);
    if (firstChar !== currentSection) {
      currentSection = firstChar;
      html += `<div class="section-header" id="sec-${currentSection}">${currentSection}</div>`;
    }

    const cleanHandle = singer.handle ? singer.handle.replace(/^@/, '') : '';

    html += `
      <div class="item-card" data-handle="${cleanHandle}" onclick="handleSingerCardClick(this, event)">
        <div class="flex-truncate-container">
          <div class="checkbox-container">
            <input type="checkbox" class="collabo-checkbox" value="${cleanHandle}" onclick="event.stopPropagation(); updateCollaboCount();">
          </div>
          
          <span class="name-link">
            ${singer.name}
            ${singer.handle ? `<span class="singer-handle">${singer.handle}</span>` : ''}
          </span>
          
        </div>
        <div class="name-meta">
          <span class="name-count"> (${singer.count || 0})</span>
          <div class="arrow">›</div>
        </div>
      </div>
    `;
  });
  listContent.innerHTML = html;

  createIndexBar();
}

// 歌い手カードがタップされたときの挙動制御
function handleSingerCardClick(element, event) {
  const checkbox = element.querySelector('.collabo-checkbox');

  if (currentSystemMode === "collabo") {
    checkbox.checked = !checkbox.checked;
    updateCollaboCount();
  } else {
    const handle = element.getAttribute('data-handle');
    const selectedSubMode = document.querySelector('input[name="normalSubMode"]:checked').value;

    let targetUrl = `utaite_key.html?handle=${encodeURIComponent(handle)}`;
    if (selectedSubMode === "only") targetUrl += "&mode=only";
    if (selectedSubMode === "collabo") targetUrl += "&mode=collabo";

    window.location.href = targetUrl;
  }
}

// コラボモードでの選択人数と「名前」を引き出して画面を更新する
function updateCollaboCount() {
  const checkedBoxes = document.querySelectorAll('.collabo-checkbox:checked');
  const checkedCount = checkedBoxes.length;

  // 各種ボタン・ラベル要素の取得
  const countLabel = document.getElementById('collaboCountLabel');
  const submitBtn = document.getElementById('submitSearchBtn');
  const openBtn = document.getElementById('openSearchBtn');
  const stickyBar = document.getElementById('collaboStickyBar');
  const stickyText = document.getElementById('stickySelectedText');
  const stickySubmitBtn = document.getElementById('stickySubmitBtn');

  if (currentSystemMode === "collabo") {
    // 選択された歌い手の「名前」をDOMから綺麗に引き出す
    const selectedNames = [];
    checkedBoxes.forEach(cb => {
      const card = cb.closest('.item-card');
      if (card) {
        const nameText = card.querySelector('.singer-name').textContent;
        selectedNames.push(nameText);
      }
    });

    // ポップアップ内のテキスト更新
    countLabel.textContent = `リストから選択してください (${checkedCount}人選択中)`;
    openBtn.textContent = "詳細設定";

    // クラスを付与してCSS側でも確実に表示スイッチを入れます
    stickyBar.classList.add('show');

    // 💡 2人以上選択されている場合のみボタンを有効化する
    if (checkedCount >= 2) {
      stickyText.textContent = `👥 選択中: ${selectedNames.join(', ')}`;

      // ポップアップ内と下部バーの両方の決定ボタンを有効化
      submitBtn.disabled = false;
      submitBtn.textContent = `選択した ${checkedCount} 人で決定！`;
      stickySubmitBtn.disabled = false;
      stickySubmitBtn.textContent = `${checkedCount}人で決定！`;

    } else if (checkedCount === 1) {
      // 1人だけ選択されているときは、まだボタンを押せないようにする
      stickyText.textContent = `👥 選択中: ${selectedNames.join(', ')} (あと1人以上選択してください)`;

      submitBtn.disabled = true;
      submitBtn.textContent = `あと1人以上選択してください`;
      stickySubmitBtn.disabled = true;
      stickySubmitBtn.textContent = `あと1人`;

    } else {
      // 0人選択のとき
      stickyText.textContent = "👥 歌い手を選択してください";
      submitBtn.disabled = true;
      submitBtn.textContent = `歌い手を選択してください`;
      stickySubmitBtn.disabled = true;
      stickySubmitBtn.textContent = "決定！";
    }
  } else {
    // 通常モードの時は下部固定バーを完全に非表示にする
    openBtn.textContent = "詳細設定";
    if (stickyBar) {
      stickyBar.classList.remove('show');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = "閉じる";
  }
}

// 詳細検索ポップアップの連動ロジック一式
function initSearchModal() {
  const overlay = document.getElementById('searchModalOverlay');
  const openBtn = document.getElementById('openSearchBtn');
  const closeBtn = document.getElementById('closeSearchBtn');
  const tabNormal = document.getElementById('tabNormal');
  const tabCollabo = document.getElementById('tabCollabo');
  const groupNormal = document.getElementById('groupNormal');
  const groupCollabo = document.getElementById('groupCollabo');
  const submitBtn = document.getElementById('submitSearchBtn');
  const stickySubmitBtn = document.getElementById('stickySubmitBtn'); // 下部バーの決定ボタン
  const listShell = document.getElementById('list-content');

  openBtn.onclick = () => { overlay.style.display = 'block'; };
  closeBtn.onclick = () => { overlay.style.display = 'none'; };
  overlay.onclick = (e) => { if (e.target === overlay) overlay.style.display = 'none'; };

  // タブ切り替え：通常モード
  tabNormal.onclick = () => {
    currentSystemMode = "normal";
    tabNormal.classList.add('active');
    tabCollabo.classList.remove('active');
    groupNormal.classList.add('active');
    groupCollabo.classList.remove('active');
    listShell.classList.remove('collabo-mode-active');
    updateCollaboCount();
  };

  // タブ切り替え：コラボモード
  tabCollabo.onclick = () => {
    currentSystemMode = "collabo";
    tabCollabo.classList.add('active');
    tabNormal.classList.remove('active');
    groupCollabo.classList.add('active');
    groupNormal.classList.remove('active');
    listShell.classList.add('collabo-mode-active');
    updateCollaboCount();
    // 💡 「overlay.style.display = 'none';」を削除しました。これで勝手に閉じなくなります！
  };

  // 検索URLを組み立ててジャンプする共通処理
  const executeSearch = () => {
    const checkedBoxes = document.querySelectorAll('.collabo-checkbox:checked');
    if (checkedBoxes.length === 0) return;

    const handles = Array.from(checkedBoxes).map(cb => cb.value);
    const jointHandles = handles.join('&');
    const selectedSubMode = document.querySelector('input[name="collaboSubMode"]:checked').value;

    let targetUrl = `utaite_key.html?handle=${jointHandles}`;
    if (selectedSubMode === "only") targetUrl += "&mode=only";

    window.location.href = targetUrl;
  };

  // ポップアップ内の確定ボタン
  submitBtn.onclick = () => {
    overlay.style.display = 'none'; // 条件確定なのでウィンドウを閉じる
    if (currentSystemMode === "normal") return;
    executeSearch();
  };

  // 画面下部の常駐決定ボタンを押した時も同じ検索を実行
  stickySubmitBtn.onclick = () => {
    executeSearch();
  };
}

// インデックスバー生成
function createIndexBar() {
  const indexBar = document.getElementById('index-bar');
  const kanaRows = ["あ", "か", "さ", "た", "な", "は", "ま", "や", "ら", "わ", "#"];

  indexBar.innerHTML = "";
  kanaRows.forEach(row => {
    const item = document.createElement('div');
    item.className = 'index-item';
    item.innerText = row;
    item.onclick = (e) => {
      e.preventDefault();
      scrollToRow(row);
    };
    indexBar.appendChild(item);
  });
}

// スクロール処理
function scrollToRow(row) {
  const rowMap = {
    "あ": /[あ-お]/, "か": /[か-ご]/, "さ": /[さ-ぞ]/, "た": /[た-ど]/,
    "な": /[な-の]/, "は": /[は-ぼぽ]/, "ま": /[ま-も]/, "や": /[や-よ]/,
    "ら": /[ら-ろ]/, "わ": /[わをん]/, "#": /#/
  };

  const sections = document.querySelectorAll('.section-header');
  for (let sec of sections) {
    const char = sec.innerText;
    if (rowMap[row].test(char)) {
      sec.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    }
  }
}

function getSingleChar(ruby) {
  if (!ruby) return "#";
  const f = ruby.trim().charAt(0);
  const char = f.normalize('NFD').charAt(0);
  return char.match(/[ぁ-ん]/) ? char : "#";
}