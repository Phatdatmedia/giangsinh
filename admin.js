(() => {
  'use strict';
  const config = window.CHRISTMAS_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const table = config.table || 'christmas_cards';
  const slug = config.slug || 'my-love';
  let client = null;
  let currentCard = null;
  let selectedFile = null;

  function notice(id, message, error = false) {
    const element = $(id);
    element.textContent = message || '';
    element.classList.toggle('error', Boolean(error));
  }
  function createClient() {
    if (!window.supabase?.createClient || !config.supabaseUrl || !config.supabaseAnonKey) {
      throw new Error('Hãy điền supabaseUrl và supabaseAnonKey trong config.js trước.');
    }
    return window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  }
  function populate(card) {
    currentCard = card || {};
    $('photoUrl').value = currentCard.photo_url || currentCard.photoUrl || '';
    $('photoCaption').value = currentCard.photo_caption || currentCard.photoCaption || '';
    $('title').value = currentCard.title || '';
    $('message').value = currentCard.message || '';
    $('signoff').value = currentCard.signoff || '';
    $('signature').value = currentCard.signature || '';
    $('cardPassword').value = currentCard.password || '';
    $('slug').value = slug;
    $('cardSlug').textContent = slug;
    $('cardStatus').textContent = currentCard.title ? 'Đã cấu hình' : 'Chưa cấu hình';
    setPreview($('photoUrl').value);
  }
  function setPreview(url) {
    const image = $('preview'), empty = $('previewEmpty');
    if (!url) { image.hidden = true; image.removeAttribute('src'); empty.hidden = false; return; }
    image.onload = () => { image.hidden = false; empty.hidden = true; };
    image.onerror = () => { image.hidden = true; empty.hidden = false; empty.textContent = 'Không tải được ảnh xem trước'; };
    image.src = url;
  }
  async function loadRecordings() {
    const host = $('recordingsList');
    host.replaceChildren();
    const { data: { session } } = await client.auth.getSession();
    if (!session) return;
    const form = new FormData(); form.append('action', 'list'); form.append('slug', slug);
    const response = await fetch(`${config.supabaseUrl}/functions/v1/christmas-recording`, { method: 'POST', headers: { apikey: config.supabaseAnonKey, Authorization: `Bearer ${session.access_token}` }, body: form });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Không tải được video.');
    if (!result.files?.length) { host.innerHTML = '<p class="muted">Chưa có video nào.</p>'; return; }
    result.files.forEach(file => {
      const row = document.createElement('div'); row.className = 'recording-row';
      const name = document.createElement('span'); name.className = 'recording-name'; name.textContent = new Date(file.created_at || Date.now()).toLocaleString('vi-VN');
      const actions = document.createElement('div'); actions.className = 'recording-actions';
      if (file.url) { const link = document.createElement('a'); link.href = file.url; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'Xem video'; actions.append(link); }
      row.append(name, actions); host.append(row);
    });
  }  async function loadDashboard() {
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    if (!user) { $('loginPanel').classList.remove('hidden'); $('dashboard').classList.add('hidden'); return; }
    $('loginPanel').classList.add('hidden'); $('dashboard').classList.remove('hidden');
    const { data, error } = await client.from(table).select('*').eq('slug', slug).maybeSingle();
    if (error) throw error;
    populate(data);
    await loadRecordings();
    const { data: count, error: countError } = await client.rpc('get_christmas_open_count', { card_slug: slug });
    if (countError) throw countError;
    $('openCount').textContent = Number(count || 0).toLocaleString('vi-VN');
  }
  $('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    notice('loginNotice', 'Đang đăng nhập…');
    try {
      client ||= createClient();
      const { error } = await client.auth.signInWithPassword({ email: $('email').value.trim(), password: $('adminPassword').value });
      if (error) throw error;
      await loadDashboard();
      notice('loginNotice', '');
    } catch (error) { notice('loginNotice', error.message || 'Đăng nhập thất bại.', true); }
  });
  $('cardForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    notice('saveNotice', 'Đang lưu…');
    try {
      const payload = { slug, photo_url: $('photoUrl').value.trim() || null, photo_caption: $('photoCaption').value.trim(), title: $('title').value.trim(), message: $('message').value, signoff: $('signoff').value.trim(), signature: $('signature').value.trim(), password: $('cardPassword').value };
      const { data, error } = await client.from(table).upsert(payload, { onConflict: 'slug' }).select().single();
      if (error) throw error;
      currentCard = data;
      $('cardStatus').textContent = 'Đã lưu';
      notice('saveNotice', 'Đã lưu nội dung thiệp ♡');
    } catch (error) { notice('saveNotice', error.message || 'Không lưu được.', true); }
  });
  $('photoUrl').addEventListener('input', () => setPreview($('photoUrl').value.trim()));
  $('photoFile').addEventListener('change', (event) => {
    selectedFile = event.target.files?.[0] || null;
    if (selectedFile) setPreview(URL.createObjectURL(selectedFile));
  });
  $('uploadButton').addEventListener('click', async () => {
    if (!selectedFile) { notice('uploadNotice', 'Chọn ảnh trước nhé.', true); return; }
    notice('uploadNotice', 'Đang tải ảnh lên…');
    try {
      const safeName = selectedFile.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-');
      const path = `${slug}/${Date.now()}-${safeName}`;
      const { error } = await client.storage.from(config.storageBucket || 'christmas-photos').upload(path, selectedFile, { upsert: false, contentType: selectedFile.type });
      if (error) throw error;
      const { data } = client.storage.from(config.storageBucket || 'christmas-photos').getPublicUrl(path);
      $('photoUrl').value = data.publicUrl;
      setPreview(data.publicUrl);
      const { error: saveError } = await client.from(table).upsert({ slug, photo_url: data.publicUrl }, { onConflict: 'slug' });
      if (saveError) throw new Error('Ảnh upload xong nhưng URL chưa lưu vào bảng: ' + saveError.message);
      if (currentCard) currentCard.photo_url = data.publicUrl;
      notice('uploadNotice', 'Ảnh đã tải lên và lưu vào thiệp ♡');
    } catch (error) { notice('uploadNotice', error.message || 'Tải ảnh thất bại.', true); }
  });
  $('logoutButton').addEventListener('click', async () => {
    await client?.auth.signOut();
    $('dashboard').classList.add('hidden'); $('loginPanel').classList.remove('hidden');
  });
  try {
    client = createClient();
    loadDashboard().catch((error) => notice('loginNotice', error.message || 'Không tải được dữ liệu.', true));
  } catch (error) { notice('loginNotice', error.message, true); }
})();


