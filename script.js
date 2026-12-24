(() => {
  'use strict';
  const config = window.CHRISTMAS_CONFIG || {};
  const fallback = config.fallback || {};
  const $ = (id) => document.getElementById(id);
  const state = { card: null, unlocked: false, started: false };
  const sceneOne = $('sceneOne'), sceneTwo = $('sceneTwo');
  const portraitCard = $('portraitCard'), passPanel = $('passPanel'), passInput = $('passInput');
  const passFeedback = $('passFeedback'), giftBox = $('giftBox'), letterOverlay = $('letterOverlay');

  function fillSnow(id, count = 75) {
    const holder = $(id); if (!holder) return;
    for (let i = 0; i < count; i++) {
      const flake = document.createElement('i'); flake.className = 'snowflake';
      const size = 2 + Math.random() * 4;
      flake.style.cssText = `left:${Math.random()*100}%;width:${size}px;height:${size}px;opacity:${.2+Math.random()*.62};animation-duration:${7+Math.random()*12}s;animation-delay:${-Math.random()*18}s;--drift:${-45+Math.random()*90}px`;
      holder.appendChild(flake);
    }
  }
  fillSnow('snowfall'); fillSnow('snowfallTwo', 65);

  function setPhoto(rawUrls) {
    const image = $('loverPhoto');
    const hint = $('photoPlaceholder')?.querySelector('small');
    const photos = [...new Set((Array.isArray(rawUrls) ? rawUrls : [rawUrls]).map((url) => String(url || '').trim()).filter(Boolean))];
    let photoIndex = 0;
    if (!photos.length) {
      image.hidden = true;
      if (hint) hint.textContent = 'THÊM ẢNH VÀO img/lover.jpg';
      return;
    }
    image.onload = () => { $('photoPlaceholder').hidden = true; };
    image.onerror = () => {
      photoIndex += 1;
      if (photoIndex < photos.length) {
        image.src = photos[photoIndex];
        return;
      }
      image.hidden = true;
      if (hint) hint.textContent = 'THÊM ẢNH VÀO img/lover.jpg';
    };
    image.hidden = false;
    image.src = photos[photoIndex];
  }

  async function loadCard() {
    let card = { ...fallback };
    // Show the configured fallback photo immediately; do not wait on Supabase.
    setPhoto(['img/lover.jpg', fallback.photoUrl || fallback.photo_url]);
    const ready = config.supabaseUrl && config.supabaseAnonKey && window.supabase?.createClient;
    if (ready) {
      try {
        const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
        const { data, error } = await client.from(config.table || 'christmas_cards')
          .select('*').eq('slug', config.slug || 'my-love').maybeSingle()
          .abortSignal(AbortSignal.timeout(10000));
        if (error) throw error;
        if (data) card = { ...card, ...data };
        const countKey = 'christmas-opened:' + (config.slug || 'my-love');
        if (!sessionStorage.getItem(countKey)) {
          sessionStorage.setItem(countKey, '1');
          client.rpc('record_christmas_open', { card_slug: config.slug || 'my-love' })
            .then(({ error: countError }) => { if (countError) console.warn('Không ghi được lượt mở thiệp.', countError); })
            .catch(error => console.warn('Không ghi được lượt mở thiệp.', error));
        }
      } catch (error) {
        console.warn('Không tải được thiệp từ Supabase; đang dùng nội dung dự phòng.', error);
      }
    }
    state.card = card;
    $('photoCaption').textContent = 'Merry Christmas';
    $('letterTitle').textContent = card.title || 'Giáng sinh an lành an lành, người đặc biệt nhất';
    $('letterBody').textContent = card.message || card.body || 'Chúc em một mùa Giáng sinh an lành thật ấm áp, bình yên và ngập tràn yêu thương. Cảm ơn em đã làm mỗi ngày của anh trở nên đặc biệt. ♡';
    $('letterSignoff').textContent = card.signoff || '';
    $('secondNoteBody').textContent = card.second_message || card.secondMessage || fallback.secondMessage || 'Quà hiện vật đang chờ bạn vào ngày … ♡';
    $('letterSignature').textContent = card.signature || '♡';
    // Prefer the saved row URL, falling back to the known public photo URL.
    setPhoto(['img/lover.jpg', card.photo_url || card.photoUrl || card.image_url || fallback.photoUrl || '']);
  }
  function startJourney() {
    if (state.started) return;
    state.started = true;
    $('sleigh')?.classList.add('spiraling');
    window.setTimeout(() => $('intro').classList.add('departed'), 4500);
  }
  window.addEventListener('scroll', () => { if (window.scrollY > 12) startJourney(); }, { passive: true });
  window.setTimeout(startJourney, 500);
  window.addEventListener('keydown', (event) => { if (event.key === 'ArrowDown' || event.key === ' ') startJourney(); });


  portraitCard.addEventListener('click', () => {
    if (!state.unlocked) { startJourney(); portraitCard.classList.add('opened'); passPanel.classList.add('visible'); window.setTimeout(() => passInput.focus({ preventScroll: true }), 600); }
  });
  function unlock() {
    state.unlocked = true;
    passFeedback.textContent = 'Đúng rồi. Món quà của  đang được gói lại… ♡';
    passFeedback.classList.remove('error');
    passPanel.classList.remove('visible');
    portraitCard.classList.add('boxified');
    window.setTimeout(() => {
      sceneOne.classList.add('hidden'); sceneTwo.classList.remove('hidden');
      $('arrival-sleigh')?.classList.add('spiraling');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }, 850);
  }
  $('passPanel').addEventListener('submit', (event) => {
    event.preventDefault();
    const expected = String(state.card?.password || state.card?.passcode || fallback.password || '2512').trim();
    if (passInput.value.trim() === expected) unlock();
    else { passFeedback.textContent = 'Mật mã chưa đúng, em thử lại nhé ♡'; passFeedback.classList.add('error'); passInput.select(); }
  });
  $('skipPass').addEventListener('click', unlock);
  function openLetterFromGift(event) {
    event?.preventDefault();
    letterOverlay.classList.add('open');
    letterOverlay.setAttribute('aria-hidden', 'false');
    $('letterClose').focus();
  }
  giftBox.addEventListener('click', openLetterFromGift);
  $('letterGiftOne').addEventListener('click', () => {
    const letter = document.querySelector('.letter');
    letter.classList.add('physical-gift-view');
    $('secondNote').hidden = false;
    $('secondNote').scrollTop = 0;
  });
  function closeLetter() {
    letterOverlay.classList.remove('open');
    letterOverlay.setAttribute('aria-hidden', 'true');
    document.querySelector('.letter').classList.remove('physical-gift-view');
    $('secondNote').hidden = true;
  }
  $('letterClose').addEventListener('click', closeLetter);
  $('letterBackdrop').addEventListener('click', closeLetter);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeLetter(); });

  // Play the optional local Christmas ambience after a click (browser autoplay rules).
  $('soundButton').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const music = $('christmasAudio');
    if (button.dataset.on === 'true') {
      music.pause(); music.currentTime = 0;
      button.dataset.on = 'false'; button.querySelector('span').textContent = 'Âm thanh'; return;
    }
    try {
      await music.play();
      button.dataset.on = 'true'; button.querySelector('span').textContent = 'Tắt âm thanh';
    } catch (error) {
      button.dataset.on = 'false';
      button.querySelector('span').textContent = 'Thêm nhạc Noel';
      console.warn('Chưa có audio/christmas-ambience.wav.', error);
    }
  });
  loadCard();
})(); 

















