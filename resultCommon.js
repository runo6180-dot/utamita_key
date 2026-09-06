// ===== ソート・比較ロジック =====
const KEY_ORDER = [
  "±0", "-1", "-2", "-3", "-4",
  "-5", "-6", "+6", "+5", "+4",
  "+3", "+2", "+1"
];

function getNotePriority(note) {
  if (note === "基準") return 0;
  if (!note) return 1;
  if (note === "上下") return 2;
  if (note === "※") return 3;
  if (note === "サビ下") return 4;
  if (note === "オク上") return 5;
  if (note === "オク下※") return 6;
  if (note === "オク下") return 7;
  if (note === "2オク下") return 8;
  if (note === "コーラス") return 9;
  if (note === "その他") return 10;

  return 10;
}

function compareFurigana(furiganaA, furiganaB) {
  return (furiganaA || "").localeCompare(furiganaB || "", "ja");
}

function compareDate(dateA, dateB) {
  return new Date(dateA || 0) - new Date(dateB || 0);
}

function compareChannel(channelA, channelB) {
  return (channelA || "").localeCompare(channelB || "", "ja");
}

function compareKey(a, b) {
  const idxA = KEY_ORDER.indexOf(a.key);
  const idxB = KEY_ORDER.indexOf(b.key);

  let res = (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);

  if (res === 0) {
    res = getNotePriority(a.note) - getNotePriority(b.note);
  }

  return res;
}

function sortData(data, sortVal, getDisplayInfo = null) {
  const [key, order] = (sortVal || "").split("_");

  data.sort((a, b) => {
    const infoA = getDisplayInfo ? getDisplayInfo(a) : a;
    const infoB = getDisplayInfo ? getDisplayInfo(b) : b;
    let res = 0;

    if (key === "channel") {
      res = compareChannel(infoA.channel, infoB.channel);
    } else if (key === "date") {
      res = compareDate(infoA.date, infoB.date);
    } else if (key === "furigana") {
      res = compareFurigana(infoA.furigana, infoB.furigana);
    } else if (key === "key") {
      res = compareKey(a, b);
    }

    return order === "asc" ? res : -res;
  });
}

function createKeyDisplay(item, emptyValue = "-") {
  const keyNum =
    item.key && item.key.trim() !== ""
      ? item.key
      : emptyValue;

  let html = `<span class="key-num">${keyNum}</span>`;

  if (item.note) {
    html += `<br><span class="octave-text">(${item.note})</span>`;
  }

  return html;
}

function createHeader(label, value) {
  return `
    <div class="channel-name-box">
      <span class="channel-label">${label}</span>
      <p class="channel-name">${value}</p>
    </div>
  `;
}

function createTableHeader(mainTitle, subTitle) {
  return `
    <div class="table-head">
      <div class="table-col col-main">${mainTitle}</div>
      <div class="table-col col-sub">${subTitle}</div>
    </div>
  `;
}

function createFilter({
  currentType,
  normalValue = "normal",
  shortValue = "shorts",
  sortValue,
  sortOptions,
  showSort = true
}) {
  return `
    <div class="filter-section">
      <div class="filter-row">
        <div class="video-type-box">
          <label>
            <input type="radio" name="videoType" value="${normalValue}"
              ${currentType === normalValue ? "checked" : ""}>
            <span>横動画</span>
          </label>

          <label>
            <input type="radio" name="videoType" value="${shortValue}"
              ${currentType === shortValue ? "checked" : ""}>
            <span>ショート</span>
          </label>
        </div>

        ${showSort ? `
        <div>
          <select id="sortSelect">
            ${sortOptions.map(opt => `
              <option value="${opt.value}"
                ${sortValue === opt.value ? "selected" : ""}>
                ${opt.label}
              </option>
            `).join("")}
          </select>
        </div>
        ` : ""}
      </div>
    </div>
  `;
}

function createSongRow(item, {
  title,
  ytChannel,
  ytDate,
  nnTitle,
  nnChannel,
  nnDate,
  keyDisplay,
  rowMode
}) {
  const hasYt = !!item.url;
  const hasNico = !!item.nnUrl;

  return `
    <div class="table-row" data-mode="${rowMode}" data-id="${item.url || item.nnUrl}">
      <div class="bookmark-tabs">
        ${hasYt ? `<div class="tab tab-yt" data-target="yt"></div>` : `<div class="tab-spacer"></div>`}
        ${hasNico ? `<div class="tab tab-nn" data-target="nn"></div>` : `<div class="tab-spacer"></div>`}
      </div>

      <div class="table-col-value col-main">
        <div class="title-info-container">

          ${hasYt ? `
            <div class="info-yt">
              <a href="${item.url}" target="_blank" class="song-link">
                ${title}
                <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i>
              </a>
              <div class="sub-details">${ytDate ? ytDate + " | " : ""}${ytChannel}</div>
            </div>
          ` : ""}

          ${hasNico ? `
            <div class="info-nn">
              <a href="${item.nnUrl}" target="_blank" class="song-link">
                ${nnTitle}
                <i class="fa-solid fa-arrow-up-right-from-square title-icon"></i>
              </a>
              <div class="sub-details">${nnDate ? nnDate + " | " : ""}${nnChannel}</div>
            </div>
          ` : ""}

        </div>
      </div>

      <div class="table-col-value col-sub">
        <div class="key-display-text">${keyDisplay}</div>
      </div>
    </div>
  `;
}

