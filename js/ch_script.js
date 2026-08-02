let allMatches = [];
let currentDisplayType = 'youtube_normal';

document.addEventListener("DOMContentLoaded", () => {

  const searchInput = document.getElementById("searchInput");
  const searchBtn = document.getElementById("searchBtn");
  const resultArea = document.getElementById("resultArea");

  if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter" && searchBtn) {
        searchBtn.click();
      }
    });
  }

  if (searchBtn) {
    searchBtn.addEventListener("click", () => {
      fetchChannelData();
    });
  }

  setupResultAreaEvents({
    onTypeChange: (value) => {
      currentDisplayType = value;
      renderResult();
    },

    onSortChange: () => {
      renderResult();
    }
  });
});

function fetchChannelData() {
  const searchBtn = document.getElementById("searchBtn");
  const url = document.getElementById("searchInput").value.trim();
  if (!url) return;

  const resultArea = document.getElementById("resultArea");
  showLoading(resultArea, MESSAGE.LOADING);

  const apiURL = "https://script.google.com/macros/s/AKfycbwmoeqG8k4Af0xF_UtivMtYCHDKIFKg5E3zNmStsiyCQGYtKZAHolyasvPlZX76xHbR/exec";

  fetch(`${apiURL}?url=${encodeURIComponent(url)}`)
    .then(response => response.json())
    .then(data => {
      if (!data || data.error || !data.matches) {
        showError(
          resultArea,
          MESSAGE.NETWORK_ERROR,
          () => searchBtn.click()
        );
        return;
      }

      if (data.matches.length === 0) {
        showNoData(resultArea, MESSAGE.NOT_FOUND);
        return;
      }

      allMatches = data.matches;
      currentDisplayType = allMatches[0].type;
      renderResult();
    })
    .catch(() => {
      showError(
        resultArea,
        MESSAGE.NETWORK_ERROR,
        () => searchBtn.click()
      );
    });
}

// 表生成
function renderResult() {
  const resultArea = document.getElementById("resultArea");
  const sortSelect = document.getElementById("sortSelect");
  const sortVal = sortSelect ? sortSelect.value : 'furigana_asc';

  let displayData = allMatches.filter(m => m.type === currentDisplayType);
  const channel = allMatches[0].channel || "(不明)";
  const isNico = (allMatches[0].type === 'nico' || allMatches[0].type === 'short');

  const normalVal = isNico ? 'nico' : 'youtube_normal';
  const shortVal = isNico ? 'short' : 'youtube_shorts';

  let html = createHeader("チャンネル名", channel);

  html += createFilter({
    currentType: currentDisplayType,
    normalValue: normalVal,
    shortValue: shortVal,
    sortValue: sortVal,
    sortOptions: [
      { value: "furigana_asc", label: "曲名順" },
      { value: "date_desc", label: "新しい順" },
      { value: "date_asc", label: "古い順" },
      { value: "key_asc", label: "キー順" }
    ]
  });

  if (displayData.length === 0) {
    html += `<p class="no-data-box">${MESSAGE.NO_CATEGORY}</p>`;
    resultArea.innerHTML = html;
    return;
  }

  sortData(displayData, sortVal);


  html += `
    <div class="card-block">
  `;

  html += createTableHeader("曲名 / 投稿日", "キー");

  displayData.forEach(item => {
    const keyDisplay = createKeyDisplay(item);

    html += `
      <div class="table-row">
        <div class="table-col-value col-main">
          <div class="title-info-container">
            <a href="${item.url}" target="_blank"  class="song-link">${item.song}<i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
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
}