const GAS_URL = "https://script.google.com/macros/s/AKfycbzIuj_cQvFUriQKPnkGTEt-3psDuXxNafnIisENbJAV_vaUuzZsVRARBV3kdkQURl42ng/exec";

let currentSystemMode = "normal"; 

// スプレッドシート読み込み
window.addEventListener('DOMContentLoaded', async () => {
  async function loadSingerData() {
    const loadingArea = document.getElementById('loading');
    if (!loadingArea) return;

    loadingArea.style.display = "block";
    showLoading(loadingArea, MESSAGE.LOADING_DATA);

    try {
      const response = await fetch(`${GAS_URL}?action=getSingerIndex`);
      const singerList = await response.json();

      renderNamePage(
        singerList,
        createSingerCard
      );

      initSearchModal();
    } catch (e) {
      console.error("Fetch Error:", e);

      loadingArea.className = "";

      showError(
        loadingArea,
        MESSAGE.NETWORK_ERROR,
        loadSingerData
      );
    }
  }

  loadSingerData();
});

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

function updateCollaboCount() {
  const checkedBoxes = document.querySelectorAll('.collabo-checkbox:checked');
  const checkedCount = checkedBoxes.length;

  const countLabel = document.getElementById('collaboCountLabel');
  const submitBtn = document.getElementById('submitSearchBtn');
  const openBtn = document.getElementById('openSearchBtn');
  const stickyBar = document.getElementById('collaboStickyBar');
  const stickyText = document.getElementById('stickySelectedText');
  const stickySubmitBtn = document.getElementById('stickySubmitBtn');

  if (currentSystemMode === "collabo") {
    const selectedNames = [];
    checkedBoxes.forEach(cb => {
      const card = cb.closest('.item-card');
      if (card) {
        const nameText = card.querySelector('.singer-name').textContent.trim();
        selectedNames.push(nameText);
      }
    });

    countLabel.textContent = `リストから選択してください (${checkedCount}人選択中)`;
    openBtn.textContent = "詳細設定";


    stickyBar.classList.add('show');

    if (checkedCount >= 2) {
      stickyText.textContent = `👥 選択中: ${selectedNames.join(', ')}`;

      submitBtn.disabled = false;
      submitBtn.textContent = `選択した ${checkedCount} 人で決定！`;
      stickySubmitBtn.disabled = false;
      stickySubmitBtn.textContent = `${checkedCount}人で決定！`;

    } else if (checkedCount === 1) {
      stickyText.textContent = `👥 選択中: ${selectedNames.join(', ')} (あと1人以上選択してください)`;

      submitBtn.disabled = true;
      submitBtn.textContent = `あと1人以上選択してください`;
      stickySubmitBtn.disabled = true;
      stickySubmitBtn.textContent = `あと1人`;

    } else {
      stickyText.textContent = "👥 歌い手を選択してください";
      submitBtn.disabled = true;
      submitBtn.textContent = `歌い手を選択してください`;
      stickySubmitBtn.disabled = true;
      stickySubmitBtn.textContent = "決定！";
    }
  } else {
    openBtn.textContent = "詳細設定";
    if (stickyBar) {
      stickyBar.classList.remove('show');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = "閉じる";
  }
}

function initSearchModal() {
  const overlay = document.getElementById('searchModalOverlay');
  const openBtn = document.getElementById('openSearchBtn');
  const closeBtn = document.getElementById('closeSearchBtn');
  const tabNormal = document.getElementById('tabNormal');
  const tabCollabo = document.getElementById('tabCollabo');
  const groupNormal = document.getElementById('groupNormal');
  const groupCollabo = document.getElementById('groupCollabo');
  const submitBtn = document.getElementById('submitSearchBtn');
  const stickySubmitBtn = document.getElementById('stickySubmitBtn');
  const listShell = document.getElementById('list-content');

  openBtn.onclick = () => { overlay.style.display = 'block'; };
  closeBtn.onclick = () => { overlay.style.display = 'none'; };
  overlay.onclick = (e) => { if (e.target === overlay) overlay.style.display = 'none'; };

  tabNormal.onclick = () => {
    currentSystemMode = "normal";
    tabNormal.classList.add('active');
    tabCollabo.classList.remove('active');
    groupNormal.classList.add('active');
    groupCollabo.classList.remove('active');
    listShell.classList.remove('collabo-mode-active');
    updateCollaboCount();
  };

  tabCollabo.onclick = () => {
    currentSystemMode = "collabo";
    tabCollabo.classList.add('active');
    tabNormal.classList.remove('active');
    groupCollabo.classList.add('active');
    groupNormal.classList.remove('active');
    listShell.classList.add('collabo-mode-active');
    updateCollaboCount();
  };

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

  submitBtn.onclick = () => {
    overlay.style.display = 'none';
    if (currentSystemMode === "normal") return;
    executeSearch();
  };

  stickySubmitBtn.onclick = () => {
    executeSearch();
  };
}