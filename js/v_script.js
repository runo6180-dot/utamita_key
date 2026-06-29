document.addEventListener("DOMContentLoaded", () => {
  // 要素の取得
  const helpOverlay = document.getElementById('helpModalOverlay');
  const openHelpBtn = document.getElementById('openHelpBtn');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  const helpModal = document.getElementById('helpModal');
  const pageShell = document.querySelector('.page-shell');

  const searchBtn = document.getElementById("searchBtn");
  const resultArea = document.getElementById("resultArea");
  const ytInput = document.getElementById("ytInput");

  // ヘルプモーダルの位置計算
  function positionHelpModal() {
    if (pageShell && helpModal) {
      const rect = pageShell.getBoundingClientRect();
      helpModal.style.left = `${rect.left + rect.width / 2}px`;
    }
  }

  // モーダル開閉イベント
  if (openHelpBtn) {
    openHelpBtn.onclick = () => {
      positionHelpModal();
      if (helpOverlay) helpOverlay.style.display = 'block';
    };
  }

  if (closeHelpBtn) {
    closeHelpBtn.onclick = () => {
      if (helpOverlay) helpOverlay.style.display = 'none';
    };
  }

  if (helpOverlay) {
    helpOverlay.onclick = (e) => {
      if (e.target === helpOverlay) {
        helpOverlay.style.display = 'none';
      }
    };
  }

  window.addEventListener('resize', positionHelpModal);

  // 検索処理
  if (searchBtn && resultArea && ytInput) {
    searchBtn.addEventListener("click", () => {
      const input = ytInput.value.trim();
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

      // 検索中表示
      resultArea.innerHTML = `<div class="loading-msg">検索中…</div>`;

      // APIリクエスト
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
          // GAS側からエラーが返ってきた場合
          if (data.error) {
            resultArea.innerHTML = `
              <div class="no-data-box">
                <p class="error-text">該当データが見つかりませんでした。</p>
                <span class="retry-btn" id="retrySearchBtn">再試行</span>
              </div>
            `;

            const retrySearchBtn = document.getElementById('retrySearchBtn');
            if (retrySearchBtn) {
              retrySearchBtn.addEventListener('click', () => {
                searchBtn.click();
              });
            }
            return;
          }
          const infoWithOct = data.fValue
            ? `${data.info}<span class="key-octave-text">(${data.fValue})</span>`
            : data.info;

          // 結果の描画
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

          // 通信エラー時の表示（ch_script.js の仕様に統一）
          resultArea.innerHTML = `
            <div class="error-msg-box">
              <p class="error-text">データの取得に失敗しました。一時的な通信エラーの可能性があります。</p>
              <span class="retry-btn" id="retrySearchBtn">再試行</span>
            </div>
          `;

          // 「もう一度検索」ボタンが押されたら、元の検索ボタンをクリックする
          const retrySearchBtn = document.getElementById('retrySearchBtn');
          if (retrySearchBtn) {
            retrySearchBtn.addEventListener('click', () => {
              searchBtn.click();
            });
          }
        });
    });
  }

  // Enterキーでの検索対応
  if (ytInput && searchBtn) {
    ytInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        searchBtn.click();
      }
    });
  }
});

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