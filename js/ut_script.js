const apiURL = "https://script.google.com/macros/s/AKfycbzIuj_cQvFUriQKPnkGTEt-3psDuXxNafnIisENbJAV_vaUuzZsVRARBV3kdkQURl42ng/exec";

let allResults = [];
let currentDisplayType = 'normal';
let singerName = "";

// 歌い手読み込み
document.addEventListener("DOMContentLoaded", () => {
  const searchString = window.location.search;

  if (searchString && searchString.includes('handle=')) {
    const safeQuery = searchString.replace('?', '&').replace(/&/g, '__AND__');
    fetchSingerData(safeQuery);
  } else {
    document.getElementById("resultArea").innerHTML = "<p class='no-data-box'>歌い手が指定されていません。</p>";
  }

  setupResultAreaEvents({

    onTypeChange(value) {
      currentDisplayType = value;
      renderResult();
    },

    onSortChange() {
      renderResult();
    },

    onTabClick(tab) {
      const row = tab.closest(".table-row");
      if (!row) return;

      const targetMode = tab.dataset.target; 
      const id = row.dataset.id;

      row.dataset.mode = targetMode;
    }

  });
});

// スプレッドシート取得
async function fetchSingerData(safeQuery) {
  try {
    const response = await fetch(`${apiURL}?action=getDetails&queryString=${encodeURIComponent(safeQuery)}`);

    if (!response.ok) {
      throw new Error("Network response was not ok");
    }

    let rawData = await response.json();

    if (!rawData || rawData.error) {
      throw new Error("GAS execution error");
    }

    if (rawData.length > 0) {
      singerName = rawData[0].singerRealName;
    }

    if (rawData.length === 1 && rawData[0].isEmpty) {
      rawData = [];
    }

    rawData.forEach(item => {
      item.displayMode = item.url ? "yt" : "nn";
    });

    allResults = rawData;

    currentDisplayType = 'normal';
    renderResult();
  } catch (e) {
    console.error("Fetch error:", e);

    const resultArea = document.getElementById("resultArea");
    if (resultArea) {
      showError(
        resultArea,
        MESSAGE.NETWORK_ERROR,
        () => {

          showLoading(resultArea, MESSAGE.LOADING_DATA);
          fetchSingerData(safeQuery);
        }
      );
    }
  }
}

// 表生成
function renderResult() {
  const resultArea = document.getElementById("resultArea");
  const sortSelect = document.getElementById("sortSelect");
  const sortVal = sortSelect ? sortSelect.value : 'furigana_asc';

  let displayData = allResults.filter(item => {
    if (currentDisplayType === "normal") {
      return item.type === "normal";
    }

    return item.type === "short" || item.type === "shorts";
  });
  sortData(displayData, sortVal, item => {
    const row = document.querySelector(
      `.table-row[data-id="${item.url || item.nnUrl}"]`
    );

    const displayMode = row
      ? row.dataset.mode
      : (item.url ? "yt" : "nn");

    return {
      channel: displayMode === "nn"
        ? (item.nnSinger || item.channel)
        : item.channel,

      date: displayMode === "nn"
        ? (item.nnDate || item.date)
        : item.date
    };
  });

  let html = createHeader("歌い手名", singerName);

  html += createFilter({
    currentType: currentDisplayType,
    sortValue: sortVal,
    sortOptions: [
      { value: "furigana_asc", label: "曲名順" },
      { value: "channel_asc", label: "チャンネル名順" },
      { value: "key_asc", label: "キー順" },
      { value: "date_desc", label: "新しい順" },
      { value: "date_asc", label: "古い順" }
    ]
  });

  if (displayData.length === 0) {
    html += `<p class='no-data-box'>${MESSAGE.NO_CATEGORY}</p>`;
    resultArea.innerHTML = html;
    return;
  }

  html += `
    <div class="card-block">
  `;

  html += createTableHeader("曲名 / 投稿日・チャンネル名", "キー");
  displayData.forEach(item => {
    const hasYt = !!item.url;
    const hasNico = !!item.nnUrl;

    const displayMode = item.displayMode || (hasYt ? "yt" : "nn");

    const keyDisplay = createKeyDisplay(item);

    html += `
      <div class="table-row" data-mode="${displayMode}" data-id="${item.url || item.nnUrl}">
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
}