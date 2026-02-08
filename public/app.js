async function fetchNews(category=''){
  const url = '/api/news' + (category ? `?category=${category}` : '');
  const res = await fetch(url);
  return res.json();
}

async function checkCredibility(title, description) {
  const btn = event.target;
  btn.disabled = true;
  btn.textContent = '🔍 Checking...';
  
  try {
    const text = title + ' ' + description;
    const res = await fetch('/api/credibility', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    
    const result = await res.json();
    
    if (result.error) {
      alert('❌ Error: ' + result.error);
    } else {
      const realProb = Math.round(result.real_prob * 100);
      const fakeProb = Math.round(result.fake_prob * 100);
      const label = result.label;
      const emoji = label === 'Real' ? '✅ REAL' : '⚠️ FAKE';
      
      alert(`${emoji}\n\nReal: ${realProb}%\nFake: ${fakeProb}%`);
    }
  } catch (err) {
    console.error('Credibility check error:', err);
    alert('⚠️ Failed to check credibility\n' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '🔍 Check Credibility';
  }
}

let currentUtterance = null;

function speakArticle(title, description) {
  const btn = event.target;
  const text = title + '. ' + description;
  
  // Stop current speech if any
  if (currentUtterance) {
    speechSynthesis.cancel();
    btn.textContent = '🎧 Listen';
    currentUtterance = null;
    return;
  }

  // Browser doesn't support Web Speech API
  if (!('speechSynthesis' in window)) {
    alert('⚠️ Speech not supported in your browser');
    return;
  }

  currentUtterance = new SpeechSynthesisUtterance(text);
  currentUtterance.rate = 0.95;
  currentUtterance.pitch = 1;
  currentUtterance.volume = 1;

  btn.disabled = true;
  btn.textContent = '⏸️ Stop';

  currentUtterance.onend = () => {
    btn.disabled = false;
    btn.textContent = '🎧 Listen';
    currentUtterance = null;
  };

  currentUtterance.onerror = () => {
    btn.disabled = false;
    btn.textContent = '🎧 Listen';
    currentUtterance = null;
    alert('⚠️ Speech failed');
  };

  speechSynthesis.speak(currentUtterance);
}

function getSentimentClass(score) {
  if (score > 1) return 'sentiment-positive';
  if (score < -1) return 'sentiment-negative';
  return 'sentiment-neutral';
}

function getSentimentLabel(score) {
  if (score > 1) return '😊 Positive';
  if (score < -1) return '😞 Negative';
  return '😐 Neutral';
}

function renderArticles(list){
  const container = document.getElementById('articles');
  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <h3>No articles found</h3>
        <p>Try selecting a different category or refreshing</p>
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  list.forEach(a => {
    const el = document.createElement('div');
    el.className = 'card';
    const sentimentClass = getSentimentClass(a.sentimentScore);
    const sentimentLabel = getSentimentLabel(a.sentimentScore);
    el.innerHTML = `
      <div class="card-header">
        <h3>${escapeHtml(a.title)}</h3>
        <div class="card-meta">
          <span>📍 ${escapeHtml(a.source || 'Unknown')}</span>
          <span>⏰ ${new Date(a.publishedAt).toLocaleDateString()}</span>
        </div>
      </div>
      <div class="card-body">
        <p>${escapeHtml(a.description || 'No description available')}</p>
        <div>
          <span class="sentiment-badge ${sentimentClass}">
            ${sentimentLabel} (${a.sentimentScore})
          </span>
        </div>
      </div>
      <div class="card-footer">
        <a href="${a.url}" target="_blank" class="btn-read">📖 Read Full</a>
        <a href="${a.youtubeLink}" target="_blank" class="btn-youtube">🎥 YouTube</a>
        <button class="btn-listen" onclick="speakArticle('${escapeHtml(a.title).replace(/'/g, "\\'")}', '${escapeHtml(a.description || '').replace(/'/g, "\\'")}')">🎧 Listen</button>
        <button class="btn-credibility" onclick="checkCredibility('${escapeHtml(a.title).replace(/'/g, "\\'")}', '${escapeHtml(a.description || '').replace(/'/g, "\\'")}')">🔍 Check Credibility</button>
      </div>
      <div class="card-footer">
        <button class="btn-favorite" data-title="${escapeHtml(a.title)}" data-desc="${escapeHtml(a.description||'')}" data-url="${a.url}" data-source="${escapeHtml(a.source||'')}" data-pub="${a.publishedAt}" data-sentiment="${a.sentimentScore}">⭐ Save</button>
      </div>
    `;
    container.appendChild(el);
  });

  document.querySelectorAll('.btn-favorite').forEach(b => b.addEventListener('click', () => addFavorite(b)));
}

async function logout() {
  const res = await fetch('/api/logout', { method: 'POST' });
  if (res.ok) {
    window.location.href = '/login.html';
  }
}

async function checkAuth() {
  const res = await fetch('/api/user');
  const data = await res.json();

  if (!data.user) {
    window.location.href = '/login.html';
    return false;
  }

  // Show user email and logout button
  document.getElementById('userEmail').textContent = '👤 ' + data.user.email;
  document.getElementById('logoutBtn').style.display = 'block';
  return true;
}

function escapeHtml(s){
  return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function addFavorite(btn){
  btn.disabled = true;
  btn.textContent = '✔️ Saving...';
  const body = {
    title: btn.dataset.title,
    description: btn.dataset.desc,
    url: btn.dataset.url,
    source: btn.dataset.source,
    publishedAt: btn.dataset.pub,
    sentimentScore: Number(btn.dataset.sentiment)
  };
  await fetch('/api/favorites', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
  btn.textContent = '✔️ Saved!';
  setTimeout(() => {
    btn.disabled = false;
    btn.textContent = '⭐ Save';
  }, 2000);
}

async function loadFavorites(){
  const res = await fetch('/api/favorites');
  const data = await res.json();
  const container = document.getElementById('fav-list');
  
  if (!data.favorites || data.favorites.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">💔</div>
        <h3>No favorites yet</h3>
        <p>Save your favorite articles to see them here</p>
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  data.favorites.forEach(f => {
    const el = document.createElement('div');
    el.className = 'card';
    const sentimentClass = getSentimentClass(f.sentiment);
    const sentimentLabel = getSentimentLabel(f.sentiment);
    el.innerHTML = `
      <div class="card-header">
        <h3>${escapeHtml(f.title)}</h3>
        <div class="card-meta">
          <span>📍 ${escapeHtml(f.source || 'Unknown')}</span>
          <span>⏰ ${new Date(f.publishedAt).toLocaleDateString()}</span>
        </div>
      </div>
      <div class="card-body">
        <p>${escapeHtml(f.description || 'No description available')}</p>
        <div>
          <span class="sentiment-badge ${sentimentClass}">
            ${sentimentLabel} (${f.sentiment})
          </span>
        </div>
      </div>
      <div class="card-footer">
        <a href="${f.url}" target="_blank" class="btn-read">📖 Read Full</a>
        <button class="btn-delete" data-id="${f.id}">🗑️ Delete</button>
      </div>
    `;
    container.appendChild(el);
  });

  document.querySelectorAll('.btn-delete').forEach(b => {
    b.addEventListener('click', async () => {
      if (confirm('Remove this article from favorites?')) {
        await fetch('/api/favorites/' + b.dataset.id, { method: 'DELETE' });
        await loadFavorites();
      }
    });
  });
}

function initThemeToggle() {
  // Dark mode removed - keeping bright colorful UI only
}

async function init(){
  const cat = document.getElementById('category');
  const refresh = document.getElementById('refresh');
  const viewFavs = document.getElementById('view-favs');
  const closeFavs = document.getElementById('close-favs');
  const loading = document.getElementById('loading');
  const favModal = document.getElementById('favorites');

  async function load(){
    loading.classList.remove('hidden');
    document.getElementById('articles').innerHTML = '';
    try {
      const data = await fetchNews(cat.value);
      loading.classList.add('hidden');
      renderArticles(data.articles || []);
    } catch (err) {
      loading.classList.add('hidden');
      document.getElementById('articles').innerHTML = '<div class="empty-state"><p>Error loading news. Please try again.</p></div>';
    }
  }

  refresh.addEventListener('click', load);
  cat.addEventListener('change', load);
  viewFavs.addEventListener('click', async (e) => { 
    e.preventDefault(); 
    favModal.classList.remove('hidden'); 
    await loadFavorites(); 
  });
  closeFavs.addEventListener('click', () => favModal.classList.add('hidden'));
  
  favModal.addEventListener('click', (e) => {
    if (e.target === favModal) favModal.classList.add('hidden');
  });

  // Check auth before loading
  const isAuth = await checkAuth();
  if (isAuth) {
    await load();
  }
}

init().catch(console.error);
