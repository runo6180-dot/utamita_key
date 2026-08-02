function getSingleChar(ruby) {
  if (!ruby) return "#";
  const f = ruby.trim().charAt(0).toLowerCase();
  if (/[a-z]/.test(f)) return f;
  const char = f.normalize("NFD").charAt(0);
  return char.match(/[ぁ-ん]/) ? char : "#";
}

const ROW_MAP_KANA = {
  "あ": /[あ-お]/,
  "か": /[か-ご]/,
  "さ": /[さ-ぞ]/,
  "た": /[た-ど]/,
  "な": /[な-の]/,
  "は": /[は-ぼぽ]/,
  "ま": /[ま-も]/,
  "や": /[や-よ]/,
  "ら": /[ら-ろ]/,
  "わ": /[わをん]/,
  "#": /#/
};

const ROW_MAP_KANA_EN = {
  "A-Z": /^[A-Z]$/,
  ...ROW_MAP_KANA
};

const INDEX_ROWS_KANA = [
  "あ",
  "か",
  "さ",
  "た",
  "な",
  "は",
  "ま",
  "や",
  "ら",
  "わ",
  "#"
];

const INDEX_ROWS_KANA_EN = [
  "A-Z",
  ...INDEX_ROWS_KANA
];

function createIndexBar(rows, rowMap) {
  const indexBar = document.getElementById("index-bar");
  indexBar.innerHTML = "";

  rows.forEach(row => {
    const item = document.createElement("div");
    item.className = "index-item";
    item.innerText = row;

    item.onclick = e => {
      e.preventDefault();

      const sections = document.querySelectorAll(".section-header");

      for (const sec of sections) {
        if (rowMap[row].test(sec.innerText)) {
          sec.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
          break;
        }
      }
    };

    indexBar.appendChild(item);
  });
}

// 楽曲カード
function createSectionHeader(section) {
  return `<div class="section-header" id="sec-${section}">${section}</div>`;
}

function createSongCard(song, link) {
  const countDisplay = song.count
    ? `<span class="song-count">(${song.count})</span>`
    : "";

  return `
    <div class="item-card" onclick="location.href='${link(song)}'">
      <div class="name-link" title="${song.name}">
        ${song.name}${countDisplay}
      </div>

      <div class="playlist-links" onclick="event.stopPropagation();">
        ${
          song.playlist
            ? `<a href="${song.playlist}" target="_blank" class="pl-btn btn-normal">横</a>`
            : '<div class="btn-placeholder"></div>'
        }

        ${
          song.shortPlaylist
            ? `<a href="${song.shortPlaylist}" target="_blank" class="pl-btn btn-short">ショ</a>`
            : '<div class="btn-placeholder"></div>'
        }
      </div>
    </div>
  `;
}

function renderSongList({
  data,
  listContent,
  link,
  indexRows,
  rowMap
}) {
  let html = "";
  let currentSection = "";

  data.forEach(item => {
    const firstChar = getSingleChar(item.ruby).toUpperCase();

    if (firstChar !== currentSection) {
      currentSection = firstChar;
      html += createSectionHeader(currentSection);
    }

    html += createSongCard(item, link);
  });

  listContent.innerHTML = html;

  createIndexBar(indexRows, rowMap);
}

function renderNamePage(nameList, createCard) {
  document.getElementById("loading").style.display = "none";

  renderNameList({
    data: nameList,
    listContent: document.getElementById("list-content"),

    createCard,

    indexRows: INDEX_ROWS_KANA,
    rowMap: ROW_MAP_KANA
  });
}

function createNameCard(item) {
  return `
    <div class="item-card"
         onclick="location.href='composer_song.html?composer=${encodeURIComponent(item.name)}'">

      <span class="name-link">${item.name}</span>

      <div class="name-meta">
        <span class="name-count">(${item.count || 0})</span>
        <div class="arrow">›</div>
      </div>
    </div>
  `;
}

function renderNameList({
  data,
  listContent,
  createCard,
  link,
  indexRows,
  rowMap
}){
  let html = "";
  let currentSection = "";

  data.forEach(item => {
    const firstChar = getSingleChar(item.ruby).toUpperCase();

    if (firstChar !== currentSection) {
      currentSection = firstChar;
      html += createSectionHeader(currentSection);
    }

   html += createCard(item);
  });

  listContent.innerHTML = html;

  createIndexBar(indexRows, rowMap);
}

function createSingerCard(item) {
  const cleanHandle = item.handle ? item.handle.replace(/^@/, "") : "";

  return `
    <div class="item-card"
         data-handle="${cleanHandle}"
         onclick="handleSingerCardClick(this, event)">

      <div class="flex-truncate-container">

        <div class="checkbox-container">
          <input
            type="checkbox"
            class="collabo-checkbox"
            value="${cleanHandle}"
            onclick="event.stopPropagation(); updateCollaboCount();">
        </div>

        <span class="name-link">
          <span class="singer-name">${item.name}</span>
          ${
            item.handle
              ? `<span class="singer-handle">${item.handle}</span>`
              : ""
          }
        </span>

      </div>

      <div class="name-meta">
        <span class="name-count">(${item.count || 0})</span>
        <div class="arrow">›</div>
      </div>
    </div>
  `;
}

function renderSongPage(songList) {
  document.getElementById("loading").style.display = "none";

  renderSongList({
    data: songList,
    listContent: document.getElementById("list-content"),

    link: song =>
      `song_key.html?song=${encodeURIComponent(song.name)}`,

    indexRows: INDEX_ROWS_KANA_EN,
    rowMap: ROW_MAP_KANA_EN
  });
}