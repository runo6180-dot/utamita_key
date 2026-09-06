const apiURL = "https://script.google.com/macros/s/AKfycbwbhzwRHkf8mwrL95lt0S01E9lxOcIqIm1gxxgnrZeoINW1LKtHpx1eVETf7IxgB4Zt/exec";

let allResults = [];
let currentDisplayType = 'normal';
let targetSongName = "";
let currentMode = "";
let fetchedDataBundle = null;
let currentTabMode = "normal";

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
    document.getElementById("resultArea").innerHTML =
      "<p class='no-data-box'>曲名が指定されていません。</p>";
  }

  const modeTabs = document.querySelectorAll('.mode-tab-btn');
  modeTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      const targetMode = e.target.getAttribute('data-target-mode');

      modeTabs.forEach(t => t.classList.remove('active'));
      e.target.classList.add('active');

      switchDisplayMode(targetMode);
    });
  });
  setupResultAreaEvents({
    onTypeChange: (value) => {
      currentDisplayType = value;
      renderResult();
    },
    onSortChange: () => {
      renderResult();
    },
    onTabClick: (tab) => {
      const row = tab.closest(".table-row");
      if (!row) return;

      const targetMode = tab.dataset.target;

      row.dataset.mode = targetMode;

      const id = row.dataset.id;

      const item = allResults.find(item => (item.url || item.nnUrl) === id);

      if (item) {
        item.displayMode = targetMode;
      }

    }
  });
});

async function fetchData(songName, mode) {
  try {
    let fetchUrl = `${apiURL}?action=getDetails&songName=${encodeURIComponent(songName)}`;

    const response = await fetch(fetchUrl);
    if (!response.ok) throw new Error("Network response was not ok");

    const rawData = await response.json();
    if (!rawData || rawData.error) throw new Error("GAS execution error");

    fetchedDataBundle = rawData;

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
      showError(
        resultArea,
        MESSAGE.NETWORK_ERROR,
        () => {
          showLoading(resultArea, MESSAGE.LOADING_DATA);
          fetchData(targetSongName, currentMode);
        }
      );
    }
  }
}

function switchDisplayMode(mode) {
  currentTabMode = mode;
  currentMode = mode;
  if (!fetchedDataBundle) return;

  if (mode === 'key') {
    allResults = fetchedDataBundle.keyMode || [];
  } else if (mode === 'singer') {
    allResults = fetchedDataBundle.singer || [];
  } else {
    allResults = fetchedDataBundle.normal || [];
  }

  renderResult();
}

function renderResult() {
  const resultArea = document.getElementById("resultArea");

  if (currentMode === 'key') {
    renderKeyMode(resultArea);
    return;
  }

  const sortSelect = document.getElementById("sortSelect");
  const sortVal = sortSelect ? sortSelect.value : 'key_asc';

  let displayData = allResults.filter(item => {
    if (currentDisplayType === 'normal') return item.type === 'normal';
    return item.type === 'shorts' || item.type === 'short';
  });

  sortData(displayData, sortVal, (item) => {
    const row = document.querySelector(
      `.table-row[data-id="${item.url || item.nnUrl}"]`
    );

    const displayMode = row
      ? row.dataset.mode
      : (item.url ? "yt" : "nn");

    return {
      channel: displayMode === "nn"
        ? (item.nnChannel || "")
        : (item.channel || ""),

      date: displayMode === "nn"
        ? (item.nnDate || "")
        : (item.date || "")
    };
  });

  let html = createHeader("対象楽曲", targetSongName);

  html += createFilter({
    currentType: currentDisplayType,
    sortValue: sortVal,
    sortOptions: [
      { value: "key_asc", label: "キー順" },
      { value: "channel_asc", label: "チャンネル名順" },
      { value: "date_desc", label: "新しい順" },
      { value: "date_asc", label: "古い順" }
    ]
  });

  if (displayData.length === 0) {
    html += `<p class="no-data-box">${MESSAGE.NO_CATEGORY}</p>`;
    resultArea.innerHTML = html;
    return;
  }

  const mainHeaderLabel = currentMode === 'singer' ? '歌い手名 / 投稿日・チャンネル名' : 'タイトル / 投稿日・チャンネル名';

  html += `
    <div class="card-block">
  `;

  html += createTableHeader(mainHeaderLabel, "キー");

  displayData.forEach((item) => {
    const formatDate = (dateStr) => {
      if (!dateStr) return "";
      const d = new Date(dateStr);
      return `${d.getFullYear()}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getDate().toString().padStart(2, '0')}`;
    };

    const ytDate = formatDate(item.date);
    const nnDate = formatDate(item.nnDate);

    const keyDisplay = createKeyDisplay(item);

    const hasYt = !!item.url;
    const hasNico = !!item.nnUrl;

    const displayMode = item.displayMode || (hasYt ? "yt" : "nn");

    html += `
      <div class="table-row" data-mode="${displayMode}" data-id="${item.url || item.nnUrl}">
        <div class="bookmark-tabs">
          ${hasYt ? `<div class="tab tab-yt" data-target="yt"></div>` : `<div class="tab-spacer"></div>`}
          ${hasNico ? `<div class="tab tab-nn" data-target="nn"></div>` : `<div class="tab-spacer"></div>`}
        </div>
        <div class="table-col-value col-main">
          <div class="title-info-container">
            ${hasYt ? `
              <div class="info-yt">
                <a href="${item.url}" target="_blank" class="song-link">${item.title} <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
                <div class="sub-details">${ytDate ? ytDate + ' | ' : ''}${item.channel || ""}</div>
              </div>
            ` : ''}
            ${hasNico ? `
              <div class="info-nn">
                <a href="${item.nnUrl}" target="_blank" class="song-link">${item.nnTitle} <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i></a>
                <div class="sub-details">${nnDate ? nnDate + ' | ' : ''}${item.nnChannel || ""}</div>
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

}

function renderKeyMode(resultArea) {
  let filteredData = allResults.filter(item => {
    if (currentDisplayType === 'normal') return item.type === 'normal';
    return item.type === 'shorts' || item.type === 'short';
  });

  let html = createHeader("対象楽曲", targetSongName);

  html += createFilter({
    currentType: currentDisplayType,
    showSort: false
  });

  if (filteredData.length === 0) {
    html += `<p class="no-data-box">${MESSAGE.NO_CATEGORY}</p>`;
    resultArea.innerHTML = html;
    return;
  }

  const keyOrder = ["±0", "-1", "-2", "-3", "-4", "-5", "-6", "+6", "+5", "+4", "+3", "+2", "+1"];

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

  uniqueKeys.forEach(kVal => {
    const keyRows = keyGroupMap[kVal];

    const totalUrls = new Set();
    keyRows.forEach(item => {
      const url = item.url || item.nnUrl;
      if (url) totalUrls.add(url);
    });

    const displayTitle = `<span class="key-main-text">${kVal}</span>`;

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

    const noteGroupMap = {};
    const noteInOrder = [];

    keyRows.forEach(item => {
      let note = (item.note && item.note.trim() !== "") ? item.note.trim() : "備考なし";

      if (/^[①-⑳]$/.test(note)) {
        note = "備考なし" + note;
      }

      if (!noteGroupMap[note]) {
        noteGroupMap[note] = [];
        noteInOrder.push(note);
      }
      noteGroupMap[note].push(item);
    });

    noteInOrder.sort((a, b) => {
      const parseNote = (note) => {
        if (!note || note === "備考なし") {
          return { base: "備考なし", num: 0 };
        }

        const match = note.match(/([①-⑳])$/);
        if (match) {
          const circleNum = match[1];
          const code = circleNum.charCodeAt(0);
          let num = 0;
          if (code >= 9312 && code <= 9331) {
            num = code - 9311;
          }
          const base = note.slice(0, -1);
          return { base, num };
        }

        return { base: note, num: 0 };
      };

      const getBasePriority = (base) => {
        if (base === "基準") return 0;
        if (base === "備考なし") return 1;
        if (base === "") return 2;
        if (base === "上下") return 3;
        if (base === "※") return 4;
        if (base === "サビ下") return 5;
        if (base === "オク上") return 6;
        if (base === "オク下※") return 7;
        if (base === "オク下") return 8;
        if (base === "2オク下") return 9;
        if (base === "コーラス") return 10;
        if (base === "その他") return 11;
        return 12;
      };

      const dataA = parseNote(a);
      const dataB = parseNote(b);

      const priorityA = getBasePriority(dataA.base);
      const priorityB = getBasePriority(dataB.base);

      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }

      return dataA.num - dataB.num;
    });

    noteInOrder.forEach((noteVal, noteIdx) => {
      const noteRows = noteGroupMap[noteVal];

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

      const uniqueSingersInNote = new Set();
      noteRows.forEach(item => {
        if (item.rawName) uniqueSingersInNote.add(item.rawName.trim());
      });
      const singerCount = uniqueSingersInNote.size;

      mergedButtons.sort((a, b) => a.ruby.localeCompare(b.ruby, 'ja'));

      const nameCounts = {};
      mergedButtons.forEach(btn => {
        nameCounts[btn.rawName] = (nameCounts[btn.rawName] || 0) + 1;
      });
      const currentNameIndex = {};

      if (noteIdx > 0) {
        html += `<div class="key-note-divider"></div>`;
      }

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

      html += `</div>`;
    });

    html += `
        </div>
      </div>
    `;
  });

  resultArea.innerHTML = html;
}