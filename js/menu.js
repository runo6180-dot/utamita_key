document.addEventListener("DOMContentLoaded", () => {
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
    trigger.classList.toggle('active');
    menu.classList.toggle('active');
    overlay.classList.toggle('active');
  };

  trigger.addEventListener('click', toggleMenu);
  overlay.addEventListener('click', toggleMenu);
});