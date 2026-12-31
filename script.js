(() => {
  "use strict";
  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
  const screens = $$(".screen");
  const toast = $("#toast");
  let toastTimer;
  let finaleTimer = null;
  let currentScreen = "home";
  let giftOpened = false;
  let questionMusicWasPlaying = false;
  let questionMusicPreviousVolume = 0.42;
  let previousScreenWasQuestion = false;
  // Tracks the visitor's own choice separately from the cutscene's temporary pause.
  let musicManuallyPaused = false;
  const PROGRESS_KEY = "goldenMomentsUnlockedSections_v1";
  const sectionOrder = ["home", "gift", "letter", "memories", "secrets", "feelings", "heartwords", "message", "question", "finale"];
  const readProgress = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "null");
      return new Set(["home", ...(Array.isArray(saved) ? saved.filter(id => sectionOrder.includes(id)) : [])]);
    } catch { return new Set(["home"]); }
  };
  const unlockedSections = readProgress();
  const saveProgress = () => { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify([...unlockedSections])); } catch {} };
  const navButtons = $$('[data-go]');
  function updateNavigation() {
    navButtons.forEach(button => {
      const id = button.dataset.go;
      const locked = !unlockedSections.has(id);
      button.classList.toggle("nav-locked", locked);
      button.classList.toggle("nav-unlocked", !locked);
      button.setAttribute("aria-disabled", String(locked));
      button.dataset.locked = String(locked);
      if (button.closest(".bottom-nav")) {
        const label = button.getAttribute("aria-label") || id;
        button.title = locked ? `${label} — locked` : label;
      }
    });
  }
  function unlockSection(id) {
    if (!sectionOrder.includes(id)) return;
    unlockedSections.add(id);
    saveProgress();
    updateNavigation();
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 4300);
  }

  function go(id) {
    const target = document.getElementById(id);
    if (!target || !target.classList.contains("screen")) {
      showToast("That part of the surprise is still being prepared.");
      return;
    }
    if (!unlockedSections.has(id)) {
      const labels = {gift:"the first gift",letter:"the letter",memories:"the memories",secrets:"the hidden notes",feelings:"the words I want you to read",heartwords:"the words from my heart",message:"the message for Dev",question:"the little question",finale:"the New Year wish"};
      showToast(`This surprise is still tucked away. Explore the current part to unlock ${labels[id] || "the next part"}.`);
      return;
    }
    const wasQuestionScreen = currentScreen === "question";
    if (wasQuestionScreen && id !== "question") {
      window.dispatchEvent(new Event("golden:question-exit"));
    }
    screens.forEach(screen => screen.classList.toggle("active", screen === target));
    currentScreen = id;
    previousScreenWasQuestion = wasQuestionScreen;
    // Let the music continue during the opening beat of the question scene.
    // It pauses only after the first YES button has completed its 1-second fall.
    if (id === "question") {
      questionMusicWasPlaying = !!music && !music.paused;
      questionMusicPreviousVolume = music ? music.volume : 0.42;
      window.dispatchEvent(new Event("golden:question-enter"));
      if (musicState) musicState.textContent = questionMusicWasPlaying ? "PLAYING" : "PAUSED";
      if (musicToggle) { musicToggle.disabled = true; musicToggle.setAttribute("aria-label", "Music controls temporarily unavailable"); musicToggle.title = "Music controls temporarily unavailable"; }
    } else if (previousScreenWasQuestion) {
      // Restore the saved volume and always re-enable the player after the scene.
      // If the visitor had paused music before entering, keep it paused but leave
      // the play control available so playback can be restarted normally.
      if (music) music.volume = questionMusicPreviousVolume;
      if (musicToggle) musicToggle.disabled = !experienceStarted;
      if (questionMusicWasPlaying && !musicManuallyPaused && experienceStarted) {
        playCurrentTrack();
      } else {
        updateMusicUI();
      }
      previousScreenWasQuestion = false;
    }
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (id === "finale") {
      burst(150);
      if (!finaleTimer && pageVisible) finaleTimer = setInterval(() => burst(36), 2600);
    } else if (finaleTimer) {
      clearInterval(finaleTimer);
      finaleTimer = null;
    }
  }

  updateNavigation();

  // Five-attempt password gate. The attempt counter is stored in this browser's localStorage.
  // This is a casual privacy screen only: client-side passwords can be bypassed by a technical visitor.
  const ACCESS_PASSWORD = "1Dec!2026forVidisha";
  const ATTEMPT_KEY = "goldenMomentsPasswordAttempts";
  const UNLOCK_KEY = "goldenMomentsUnlocked";
  const passwordGate = $("#passwordGate");
  const passwordForm = $("#passwordForm");
  const passwordInput = $("#sitePassword");
  const passwordFeedback = $("#passwordFeedback");
  const passwordSubmit = $("#passwordSubmit");
  const readAttempts = () => { try { return Math.min(5, Math.max(0, Number(localStorage.getItem(ATTEMPT_KEY)) || 0)); } catch { return 0; } };
  const writeAttempts = value => { try { localStorage.setItem(ATTEMPT_KEY, String(value)); } catch {} };
  let attempts = readAttempts();
  let passwordAccepted = false;
  function lockPasswordGate() {
    if (!passwordFeedback) return;
    passwordFeedback.textContent = "Sorry, we cannot determine that it's you because you were unable to enter the password correctly. This page is locked in this browser.";
    passwordFeedback.className = "password-feedback locked";
    if (passwordInput) passwordInput.disabled = true;
    if (passwordSubmit) passwordSubmit.disabled = true;
  }
  if (attempts >= 5) lockPasswordGate();
  try { if (localStorage.getItem(UNLOCK_KEY) === "yes") passwordAccepted = true; } catch {}
  if (passwordAccepted) passwordGate?.classList.add("hidden");
  passwordForm?.addEventListener("submit", event => {
    event.preventDefault();
    if (attempts >= 5 || passwordAccepted) return;
    if (passwordInput?.value === ACCESS_PASSWORD) {
      passwordAccepted = true;
      try { localStorage.setItem(UNLOCK_KEY, "yes"); } catch {}
      passwordGate?.classList.add("password-gate-leaving");
      setTimeout(() => passwordGate?.classList.add("hidden"), 450);
      return;
    }
    attempts += 1;
    writeAttempts(attempts);
    if (passwordInput) passwordInput.value = "";
    if (attempts >= 5) lockPasswordGate();
    else {
      passwordFeedback.textContent = `That password doesn't match. ${5-attempts} attempt${5-attempts===1?"":"s"} remaining.`;
      passwordFeedback.className = "password-feedback error";
      passwordInput?.focus();
    }
  });

  // Local music player. The first track is loaded and played directly inside
  // the welcome-button click handler so browser user-gesture permissions apply.
  const welcomeGate = $("#welcomeGate");
  const beginButton = $("#beginSurprise");
  const music = $("#backgroundMusic");
  const musicToggle = $("#musicToggle");
  const musicToggleIcon = $("#musicToggleIcon");
  const musicState = $("#musicState");
  const musicPlaylist = ["assets/music.mp3", "assets/music2.mp3"];
  let currentTrackIndex = 0;
  let experienceStarted = false;
  let visualizerFrame = 0;
  const visualizerCanvas = $("#musicVisualizer");
  const visualizerCtx = visualizerCanvas?.getContext("2d");

  function currentTrackPath() {
    return musicPlaylist[currentTrackIndex] || musicPlaylist[0];
  }
  function resolvedTrackUrl(path=currentTrackPath()) {
    // document.baseURI makes this work at both domain root and GitHub project pages.
    return new URL(path, document.baseURI).href;
  }
  function setMusicTrack(index) {
    if (!music) return;
    currentTrackIndex = (index + musicPlaylist.length) % musicPlaylist.length;
    const nextUrl = resolvedTrackUrl();
    if (music.src !== nextUrl) {
      music.src = nextUrl;
      music.load();
    }
    if (musicState) musicState.textContent = "LOADING";
  }

  // Begin downloading track one while the password gate is still on screen.
  // Playback still waits for the visitor's explicit welcome-button click.
  if (music) {
    music.preload = "auto";
    setMusicTrack(0);
  }

  // Track two is deliberately fetched only near the end of track one.
  let secondTrackPreloader = null;
  let secondTrackPreloadStarted = false;
  function preloadSecondTrackNearEnd() {
    if (currentTrackIndex !== 0 || secondTrackPreloadStarted) return;
    if (!music || !Number.isFinite(music.duration) || music.duration <= 0) return;
    if (music.duration - music.currentTime > 30) return;
    secondTrackPreloadStarted = true;
    secondTrackPreloader = new Audio();
    secondTrackPreloader.preload = "auto";
    secondTrackPreloader.src = resolvedTrackUrl(musicPlaylist[1]);
    secondTrackPreloader.load();
  }
  function updateMusicUI() {
    const playing = !!music && !music.paused && !music.ended;
    if (musicToggle) {
      musicToggle.disabled = !experienceStarted || currentScreen === "question";
      musicToggle.setAttribute("aria-label", currentScreen === "question" ? "Music controls temporarily unavailable" : (playing ? "Pause music" : "Play music"));
      musicToggle.title = currentScreen === "question" ? "Music controls temporarily unavailable" : (playing ? "Pause music" : "Play music");
    }
    if (musicToggleIcon) musicToggleIcon.textContent = playing ? "Ⅱ" : "▶";
    if (musicState && currentScreen !== "question" && (playing || music?.paused)) musicState.textContent = playing ? "PLAYING" : (experienceStarted ? "PAUSED" : "READY");
  }
  function stopVisualizer() {
    if (visualizerFrame) cancelAnimationFrame(visualizerFrame);
    visualizerFrame = 0;
    if (visualizerCtx && visualizerCanvas) {
      const w = visualizerCanvas.clientWidth || 150;
      const h = visualizerCanvas.clientHeight || 24;
      visualizerCtx.clearRect(0, 0, w, h);
    }
  }
  function resizeVisualizer() {
    if (!visualizerCanvas || !visualizerCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(100, visualizerCanvas.clientWidth || 150);
    const h = Math.max(18, visualizerCanvas.clientHeight || 24);
    visualizerCanvas.width = Math.floor(w * dpr);
    visualizerCanvas.height = Math.floor(h * dpr);
    visualizerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function startVisualizer() {
    if (!visualizerCtx || !visualizerCanvas || visualizerFrame || music?.paused || document.hidden) return;
    resizeVisualizer();
    const draw = timestamp => {
      if (!music || music.paused || document.hidden) { stopVisualizer(); return; }
      const w = visualizerCanvas.clientWidth || 150;
      const h = visualizerCanvas.clientHeight || 24;
      const bars = 22;
      const gap = 2;
      const barW = (w - gap * (bars - 1)) / bars;
      visualizerCtx.clearRect(0, 0, w, h);
      for (let i = 0; i < bars; i++) {
        const waveA = Math.abs(Math.sin(timestamp * 0.004 + i * 0.55));
        const waveB = Math.abs(Math.sin(timestamp * 0.0021 - i * 0.31));
        const level = 0.12 + 0.88 * (waveA * 0.68 + waveB * 0.32);
        const barH = 3 + level * (h - 5);
        visualizerCtx.fillStyle = `rgba(231,197,104,${0.42 + level * 0.55})`;
        visualizerCtx.fillRect(i * (barW + gap), (h - barH) / 2, barW, barH);
      }
      visualizerFrame = requestAnimationFrame(draw);
    };
    visualizerFrame = requestAnimationFrame(draw);
  }
  function playbackFailed(error) {
    stopVisualizer();
    updateMusicUI();
    const code = music?.error?.code;
    const path = currentTrackPath();
    if (musicState) {
      if (code === 4) musicState.textContent = "CHECK MUSIC FILE";
      else if (code === 2) musicState.textContent = "NETWORK ERROR";
      else if (code === 3) musicState.textContent = "AUDIO FILE ERROR";
      else musicState.textContent = "TAP ▶ TO RETRY";
      musicState.title = `Could not load ${path}. Expected URL: ${resolvedTrackUrl(path)}`;
    }
    console.error("Golden Moments audio playback failed.", {
      path,
      resolvedUrl: resolvedTrackUrl(path),
      mediaErrorCode: code || null,
      error: error || null
    });
  }
  function playCurrentTrack() {
    if (!music) {
      if (musicState) musicState.textContent = "AUDIO ELEMENT MISSING";
      return;
    }
    // Intentionally call play() immediately, without awaiting or doing async work first.
    const playPromise = music.play();
    if (musicState) { musicState.textContent = "LOADING"; musicState.title = `Loading ${currentTrackPath()}`; }
    if (playPromise && typeof playPromise.then === "function") {
      playPromise.then(() => {
        updateMusicUI();
        startVisualizer();
      }).catch(playbackFailed);
    }
  }
  music?.addEventListener("playing", () => {
    if (musicState) musicState.textContent = "PLAYING";
    updateMusicUI();
    startVisualizer();
  });
  music?.addEventListener("pause", () => {
    stopVisualizer();
    updateMusicUI();
    if (currentScreen === "question" && musicState) musicState.textContent = "PAUSED";
  });
  music?.addEventListener("timeupdate", preloadSecondTrackNearEnd);
  music?.addEventListener("loadedmetadata", preloadSecondTrackNearEnd);
  music?.addEventListener("waiting", () => {
    if (musicState) musicState.textContent = "BUFFERING";
  });
  music?.addEventListener("error", () => {
    playbackFailed(music.error || null);
  });
  music?.addEventListener("ended", () => {
    // Track two should already be in the browser cache before track one ends.
    // The normal source switch reuses that cached response.
    if (currentTrackIndex === 0 && secondTrackPreloader) {
      try { secondTrackPreloader.pause(); } catch {}
    }
    setMusicTrack(currentTrackIndex + 1);
    playCurrentTrack();
  });
  musicToggle?.addEventListener("click", () => {
    if (!experienceStarted || !music || currentScreen === "question") return;
    if (music.paused) {
      musicManuallyPaused = false;
      // Restore the normal player volume in case the cutscene just ended.
      if (music.volume <= 0) music.volume = questionMusicPreviousVolume || 0.42;
      playCurrentTrack();
    } else {
      musicManuallyPaused = true;
      music.pause();
      updateMusicUI();
    }
  });
  window.addEventListener("resize", resizeVisualizer, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopVisualizer();
    else if (music && !music.paused) startVisualizer();
  });

  function beginExperience() {
    if (experienceStarted) return;
    experienceStarted = true;
    musicManuallyPaused = false;
    if (musicToggle) musicToggle.disabled = false;
    if (music) {
      music.volume = 0.42;
      // Track one was already requested during the password screen; this call
      // occurs synchronously in the welcome-button click gesture for autoplay permission.
      playCurrentTrack();
    } else if (musicState) {
      musicState.textContent = "AUDIO ELEMENT MISSING";
    }
    welcomeGate?.classList.add("welcome-gate-leaving");
    setTimeout(() => welcomeGate?.classList.add("hidden"), 650);
    burst(85);
  }
  beginButton?.addEventListener("click", beginExperience);
  updateMusicUI();
  resizeVisualizer();

  // A gentle pulse draws attention if the opening button is left untouched.
  const pulseTimer = setInterval(() => {
    if (welcomeGate && !welcomeGate.classList.contains("hidden")) {
      beginButton?.classList.remove("attention-pop");
      void beginButton?.offsetWidth;
      beginButton?.classList.add("attention-pop");
    } else clearInterval(pulseTimer);
  }, 5200);

  // The first section becomes available only after the visitor chooses to discover it.
  $("#discoverButton")?.addEventListener("click", () => unlockSection("gift"));

  // Navigation for the persistent navigation bar and other intentional links.
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-go]");
    if (trigger) {
      event.preventDefault();
      go(trigger.dataset.go);
    }
  });

  // Three gifts are delivered sequentially: letter -> game memories -> hidden notes.
  const giftBox = $("#giftBox");
  const giftReveal = $("#giftReveal");
  const giftContinue = $("#giftContinue");
  giftBox?.addEventListener("click", () => {
    if (giftOpened) return;
    giftOpened = true;
    giftBox.classList.add("opened");
    const hint = $("#giftHint");
    if (hint) hint.textContent = "A little something, chosen just for you ✦";
    burst(90);
    setTimeout(() => {
      giftBox.classList.add("hidden");
      hint?.classList.add("hidden");
      giftReveal?.classList.remove("hidden");
      giftReveal?.classList.add("gift-reveal-show");
    }, 650);
  });
  giftContinue?.addEventListener("click", () => { unlockSection("letter"); go("letter"); });
  $("#letterNext")?.addEventListener("click", () => { unlockSection("memories"); go("memories"); });
  $("#memoriesNext")?.addEventListener("click", () => { unlockSection("secrets"); go("secrets"); });

  const secretStars = $$(".secret-star");
  const secretsNext = $("#secretsNext");
  function updateSecretProgress() {
    const found = secretStars.filter(button => button.classList.contains("found")).length;
    if (secretsNext) {
      secretsNext.disabled = found !== secretStars.length;
      secretsNext.textContent = found === secretStars.length ? "Open the final surprise ↗" : `Find all ${secretStars.length} hidden notes (${found}/${secretStars.length})`;
    }
  }
  updateSecretProgress();
  secretStars.forEach(button => button.addEventListener("click", () => {
    if (button.classList.contains("found")) return;
    button.classList.add("found");
    const message = button.dataset.message || "A little thought, just for you.";
    showToast(message);
    const reveal = $("#secretReveal");
    if (reveal) reveal.textContent = message;
    burst(22);
    updateSecretProgress();
  }));
  secretsNext?.addEventListener("click", () => {
    if (secretStars.some(button => !button.classList.contains("found"))) return;
    unlockSection("feelings");
    go("feelings");
  });
  const heartWordsNextButton = $("#heartWordsNext");
  if (heartWordsNextButton) heartWordsNextButton.disabled = true;
  heartWordsNextButton?.addEventListener("click", () => {
    if (heartWordsNextButton.disabled) return;
    unlockSection("heartwords");
    go("heartwords");
  });
  $("#heartwordsNext")?.addEventListener("click", () => { unlockSection("message"); go("message"); });
  $("#messageNext")?.addEventListener("click", () => { unlockSection("question"); go("question"); });

  // Preloaded WAV effects for the question-scene cartoon. These are requested
  // while the visitor is still exploring, so the animation does not wait for audio.
  const questionSfxPaths = {
    thunder: "assets/thunder.wav",
    flap: "assets/Flap.wav", // Preserve the uploaded filename's capital F for GitHub Pages.
    cry: "assets/cry.wav",
    clap: "assets/clap.wav"
  };
  const questionSfx = Object.create(null);
  Object.entries(questionSfxPaths).forEach(([name, path]) => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = new URL(path, document.baseURI).href;
    audio.load();
    questionSfx[name] = audio;
  });

  // Cartoon sequence: the first YES falls, the doodle walks in, cries, fetches
  // the laptop, types, repairs NO, then lets the visitor choose either YES.
  const yesChoice = $("#yesChoice");
  const noChoice = $("#noChoice");
  const doodleScene = $("#doodleScene");
  const questionScreen = $("#question");
  const questionStage = $("#questionStage");
  const doodleCaption = $("#doodleCaption");
  const doodleDialogue = $("#doodleDialogue");
  const questionHint = $("#questionHint");
  const questionResult = $("#questionResult");
  const questionContinue = $("#questionContinue");
  let questionAnswered = false;
  let fallComplete = false;
  let repairInProgress = false;
  let repairComplete = false;
  let doodleTimers = [];
  let doodleIntervals = [];
  let questionSfxStopTimers = [];
  let doodleAudioContext = null;
  let doodleAudioCompressor = null;

  function playQuestionSfx(name, { loop=false, from=0, volume=1 }={}) {
    const audio = questionSfx[name];
    if (!audio) return null;
    try {
      audio.pause();
      audio.loop = loop;
      audio.volume = volume;
      // Seeking is synchronous for preloaded WAVs. If metadata is not ready yet,
      // playback still starts from the beginning once the browser can decode it.
      if (from > 0) audio.currentTime = from;
      else audio.currentTime = 0;
      const promise = audio.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(error => console.warn(`Question sound '${name}' could not play.`, error));
      }
      return audio;
    } catch (error) {
      console.warn(`Question sound '${name}' could not start.`, error);
      return null;
    }
  }
  function stopQuestionSfx(name) {
    const audio = questionSfx[name];
    if (!audio) return;
    audio.pause();
    audio.loop = false;
    try { audio.currentTime = 0; } catch {}
  }
  function stopAllQuestionSfx() {
    Object.keys(questionSfx).forEach(stopQuestionSfx);
    questionSfxStopTimers.forEach(clearTimeout);
    questionSfxStopTimers = [];
  }

  function getDoodleAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!doodleAudioContext) {
      doodleAudioContext = new AudioCtx();
      doodleAudioCompressor = doodleAudioContext.createDynamicsCompressor();
      doodleAudioCompressor.threshold.value = -18;
      doodleAudioCompressor.knee.value = 18;
      doodleAudioCompressor.ratio.value = 4;
      doodleAudioCompressor.attack.value = 0.003;
      doodleAudioCompressor.release.value = 0.18;
      doodleAudioCompressor.connect(doodleAudioContext.destination);
    }
    if (doodleAudioContext.state === "suspended") doodleAudioContext.resume().catch(() => {});
    return doodleAudioContext;
  }
  function doodleTone({ frequency=440, endFrequency=frequency, duration=.09, type="sine", volume=.22, delay=0 }={}) {
    const ctx = getDoodleAudio();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + Math.max(.025, duration));
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.min(volume * 1.4, 0.95), start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(gain); gain.connect(doodleAudioCompressor || ctx.destination);
    osc.start(start); osc.stop(start + duration + .025);
  }
  // Keep the existing keyboard click sound: the user approved its current sound.
  function playKeyboardTap() {
    doodleTone({frequency:760 + Math.random()*420,endFrequency:520,duration:.035,type:"square",volume:.13});
  }
  function stopDoodleSounds() {
    doodleIntervals.forEach(clearInterval);
    doodleIntervals = [];
  }
  function startFlapWalk(duration=900) {
    const flap = () => playQuestionSfx("flap", { volume: .95 });
    flap();
    const interval = setInterval(flap, 280);
    doodleIntervals.push(interval);
    questionLater(() => {
      clearInterval(interval);
      doodleIntervals = doodleIntervals.filter(id => id !== interval);
    }, duration);
  }
  function showQuestionHint(message) {
    if (!questionHint) return;
    questionHint.textContent = message;
    questionHint.classList.add("visible");
    const oldTimer = questionHint._hideTimer;
    if (oldTimer) clearTimeout(oldTimer);
    questionHint._hideTimer = setTimeout(() => questionHint.classList.remove("visible"), 2400);
  }
  function resetQuestionScene() {
    doodleTimers.forEach(clearTimeout);
    doodleTimers = [];
    stopDoodleSounds();
    stopAllQuestionSfx();
    questionAnswered = false;
    fallComplete = false;
    repairInProgress = false;
    repairComplete = false;
    questionScreen?.classList.remove("screen-shake");
    [questionStage, doodleScene, yesChoice, noChoice, doodleDialogue, questionContinue].forEach(el => {
      if (!el) return;
      el.classList.remove("yes-sequence", "doodle-arrives", "doodle-crying", "doodle-mischief", "doodle-leaves", "doodle-with-laptop", "doodle-typing", "button-falls-and-stays", "fallen-clickable", "hacked-to-yes", "no-chosen", "show", "crying", "mischief");
    });
    if (yesChoice) { yesChoice.disabled = false; yesChoice.style.animation = "none"; void yesChoice.offsetWidth; yesChoice.style.animation = ""; }
    if (noChoice) { noChoice.disabled = false; noChoice.textContent = "NO"; }
    if (doodleCaption) doodleCaption.textContent = "One tiny technical adjustment...";
    if (doodleDialogue) doodleDialogue.textContent = "";
    if (questionHint) {
      questionHint.textContent = "";
      questionHint.classList.remove("visible");
      if (questionHint._hideTimer) clearTimeout(questionHint._hideTimer);
      questionHint._hideTimer = null;
    }
    if (questionResult) { questionResult.textContent = ""; questionResult.classList.remove("visible"); }
    questionContinue?.classList.add("hidden");
  }
  window.addEventListener("golden:question-enter", resetQuestionScene);
  window.addEventListener("golden:question-exit", () => {
    doodleTimers.forEach(clearTimeout);
    doodleTimers = [];
    stopDoodleSounds();
    stopAllQuestionSfx();
    questionScreen?.classList.remove("screen-shake");
    if (questionHint?._hideTimer) clearTimeout(questionHint._hideTimer);
  });
  function questionLater(fn, delay) { doodleTimers.push(setTimeout(fn, delay)); }
  function finishQuestionScene(message) {
    if (questionResult) {
      questionResult.textContent = message;
      questionResult.classList.add("visible");
      questionResult.setAttribute("aria-live", "assertive");
    }
    questionContinue?.classList.remove("hidden");
  }
  function sayDoodle(message, mood="") {
    if (!doodleDialogue) return;
    doodleDialogue.textContent = message;
    doodleDialogue.className = `doodle-dialogue show ${mood}`.trim();
  }
  function hideDoodleDialogue() {
    if (!doodleDialogue) return;
    doodleDialogue.classList.remove("show", "crying", "mischief");
    doodleDialogue.textContent = "";
  }

  yesChoice?.addEventListener("click", () => {
    // Once it has landed, the original YES button is intentionally still clickable
    // only to reveal a small broken-button hint; it never records an answer.
    if (questionAnswered) {
      if (fallComplete && !repairComplete) showQuestionHint("That YES button is broken now — Doodie is fixing the other one!");
      else if (repairComplete) showQuestionHint("That one's still broken. Try the repaired YES button!");
      return;
    }
    questionAnswered = true;
    repairInProgress = false;
    playQuestionSfx("thunder", { volume: 1 });
    questionScreen?.classList.remove("screen-shake");
    void questionScreen?.offsetWidth;
    questionScreen?.classList.add("screen-shake");
    questionStage?.classList.add("yes-sequence");
    yesChoice.classList.add("button-falls-and-stays");
    yesChoice.disabled = true;

    // The music continues during the fall, then pauses exactly on the landing.
    questionLater(() => {
      if (currentScreen !== "question") return;
      if (music) { music.pause(); music.volume = 0; }
      stopVisualizer();
      if (musicState) musicState.textContent = "PAUSED";
      fallComplete = true;
      yesChoice.disabled = false;
      yesChoice.classList.add("fallen-clickable");
    }, 1000);
    questionLater(() => questionScreen?.classList.remove("screen-shake"), 1050);

    // Walk in with one flap sound for each animated step.
    questionLater(() => {
      if (currentScreen !== "question") return;
      doodleScene?.classList.add("doodle-arrives");
      startFlapWalk(880);
    }, 1030);

    // He notices the broken button only after finishing the short walk, then cries.
    questionLater(() => {
      if (currentScreen !== "question") return;
      doodleScene?.classList.add("doodle-crying");
      sayDoodle("how did it fall T-T!!..... too much pain these days :(", "crying");
      playQuestionSfx("cry", { loop: true, volume: .98 });
      questionLater(() => stopQuestionSfx("cry"), 3000);
    }, 1910);

    // Give the crying line three seconds, then a reassuring two-second reply.
    questionLater(() => {
      stopQuestionSfx("cry");
      sayDoodle("don't worry, I gotchu.... hehe", "mischief");
      doodleScene?.classList.remove("doodle-crying");
      doodleScene?.classList.add("doodle-mischief");
    }, 4910);

    // He walks out to fetch the laptop, then walks back in carrying it.
    questionLater(() => {
      doodleScene?.classList.add("doodle-leaves");
      if (doodleDialogue) doodleDialogue.classList.remove("show");
      startFlapWalk(820);
    }, 6910);
    questionLater(() => {
      doodleScene?.classList.remove("doodle-leaves");
      doodleScene?.classList.add("doodle-with-laptop");
      startFlapWalk(880);
      if (doodleCaption) doodleCaption.textContent = "*sneaky keyboard noises*";
    }, 7780);

    // Typing is left as the existing synthesized keyboard click, with enough
    // time to read the scene before the repair happens.
    questionLater(() => {
      if (currentScreen !== "question") return;
      repairInProgress = true;
      doodleScene?.classList.add("doodle-typing", "doodle-mischief");
      playKeyboardTap();
      doodleIntervals.push(setInterval(playKeyboardTap, 115));
    }, 8700);

    // Repair happens after a deliberate typing beat. Clap WAV replaces typing here.
    questionLater(() => {
      stopDoodleSounds();
      repairInProgress = false;
      repairComplete = true;
      playQuestionSfx("clap", { from: 1.0, volume: 1 });
      const clapStopTimer = setTimeout(() => stopQuestionSfx("clap"), 3200);
      questionSfxStopTimers.push(clapStopTimer);
      if (noChoice) {
        noChoice.classList.add("hacked-to-yes");
        noChoice.textContent = "YES ♡";
        noChoice.disabled = true;
      }
      doodleScene?.classList.remove("doodle-typing");
      sayDoodle("I fixed it for you :)", "mischief");
      questionLater(() => {
        sayDoodle("Now you can continue with your option.", "mischief");
        if (noChoice) noChoice.disabled = false;
      }, 2000);
      questionLater(hideDoodleDialogue, 5000);
    }, 11900);
  });

  noChoice?.addEventListener("click", () => {
    if (noChoice.classList.contains("hacked-to-yes")) {
      if (noChoice.disabled) return;
      noChoice.disabled = true;
      hideDoodleDialogue();
      finishQuestionScene("Damnn, Dev will become water at this point : ))");
      return;
    }
    if (repairInProgress) {
      showQuestionHint("Wait for Doodie to do something... he's working on it!");
      return;
    }
    if (questionAnswered) {
      showQuestionHint("Doodie is still on his way — give him a moment!");
      return;
    }
    questionAnswered = true;
    noChoice.classList.add("no-chosen");
    if (yesChoice) yesChoice.disabled = true;
    finishQuestionScene("Thanks for being honest. No pressure, and I hope you enjoy the rest of the surprise. ♡");
  });
  questionContinue?.addEventListener("click", () => { unlockSection("finale"); go("finale"); });

  // Private message form: sends only the message text. Timestamp is added server-side.
  const MESSAGE_ENDPOINT = "https://script.google.com/macros/s/AKfycbxaJ2beUvTfKY3y-XbikKwQThGvZgRx8IRt2NTKZMVG95Ztcxoe1ETwMo3qGgfUtVarqw/exec";
  const messageForm = $("#messageForm");
  const visitorMessage = $("#visitorMessage");
  const messageStatus = $("#messageStatus");
  const sendMessageButton = $("#sendMessage");
  const messageWebsite = $("#messageWebsite");
  messageForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const message = visitorMessage?.value.trim() || "";
    if (messageWebsite?.value) return; // quiet honeypot for basic bot filtering
    if (!message || message.length > 1000) {
      if (messageStatus) messageStatus.textContent = "Please write a message (up to 1,000 characters).";
      return;
    }
    const now = Date.now();
    let lastSent = 0;
    try { lastSent = Number(localStorage.getItem("goldenMomentsLastMessageSent") || 0); } catch {}
    if (now - lastSent < 30000) {
      if (messageStatus) messageStatus.textContent = "Please wait a little before sending another message.";
      return;
    }
    if (sendMessageButton) { sendMessageButton.disabled = true; sendMessageButton.textContent = "Sending…"; }
    if (messageStatus) messageStatus.textContent = "Sending your message…";
    try {
      await fetch(MESSAGE_ENDPOINT, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ message })
      });
      try { localStorage.setItem("goldenMomentsLastMessageSent", String(now)); } catch {}
      if (visitorMessage) visitorMessage.value = "";
      if (messageStatus) messageStatus.textContent = "Your message has been sent to Dev's message inbox ♡";
    } catch (error) {
      if (messageStatus) messageStatus.textContent = "Couldn't send it just now. Please check your connection and try again.";
    } finally {
      if (sendMessageButton) { sendMessageButton.disabled = false; sendMessageButton.textContent = "Send a little message ♡"; }
    }
  });

  // Sealed envelope: opens locally with a gentle reveal.
  const envelopeButton = $("#envelopeButton");
  const envelopeLetter = $("#envelopeLetter");
  envelopeButton?.addEventListener("click", () => {
    const opened = envelopeButton.getAttribute("aria-expanded") === "true";
    envelopeButton.setAttribute("aria-expanded", String(!opened));
    envelopeButton.classList.toggle("opened", !opened);
    envelopeLetter?.classList.toggle("hidden", opened);
    if (!opened) burst(28);
  });

  // Wish storage is strictly local to this browser/device. No network request or Supabase write.
  const WISH_KEY = "goldenMoments2027LocalWish";
  const wishForm = $("#wishForm");
  const wishInput = $("#wishInput");
  const wishSaved = $("#wishSaved");
  const wishStatus = $("#wishStatus");
  const wishClear = $("#wishClear");
  function showSavedWish(value) {
    if (!wishSaved || !wishClear || !wishInput) return;
    wishSaved.textContent = value;
    wishSaved.classList.remove("hidden");
    wishClear.classList.remove("hidden");
    wishInput.value = value;
    if (wishStatus) wishStatus.textContent = "Saved only in this browser on this device. It is not sent to Dev, and Dev cannot read or interact with it.";
  }
  try {
    const existingWish = localStorage.getItem(WISH_KEY);
    if (existingWish) showSavedWish(existingWish);
  } catch {}
  wishForm?.addEventListener("submit", event => {
    event.preventDefault();
    const value = wishInput?.value.trim();
    if (!value) return;
    try {
      localStorage.setItem(WISH_KEY, value);
      showSavedWish(value);
      showToast("Your wish is saved privately on this device. ✦");
      burst(24);
    } catch {
      if (wishStatus) wishStatus.textContent = "This browser couldn't save the wish locally. You can still keep it written here while this page stays open.";
    }
  });
  wishClear?.addEventListener("click", () => {
    try { localStorage.removeItem(WISH_KEY); } catch {}
    if (wishInput) wishInput.value = "";
    wishSaved?.classList.add("hidden");
    wishClear.classList.add("hidden");
    if (wishStatus) wishStatus.textContent = "Cleared from this browser. This wish was never sent to Dev.";
  });

  const endingPopup = $("#endingPopup");
  $("#fireworksButton")?.addEventListener("click", () => {
    burst(190);
    showToast("May 2027 bring you beautiful things, Vidisha. — Dev");
    setTimeout(() => endingPopup?.classList.remove("hidden"), 650);
  });
  $("#endingClose")?.addEventListener("click", () => endingPopup?.classList.add("hidden"));

  // The large golden heart gently recedes as the visitor scrolls through the feelings chapter.
  const feelingsSection = $("#feelings");
  const scrollHeart = $("#scrollHeart");
  const feelingsDoodle = $("#feelingsDoodle");
  let scrollTicking = false;
  function updateScrollHeart() {
    if (!feelingsSection || !feelingsSection.classList.contains("active")) { scrollTicking = false; return; }
    const rect = feelingsSection.getBoundingClientRect();
    const maxScroll = Math.max(1, feelingsSection.scrollHeight - innerHeight);
    const travelled = Math.max(0, Math.min(1, (-rect.top) / maxScroll));
    const reachedEnd = travelled >= 0.94 || (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 80);
    if (heartWordsNextButton) {
      heartWordsNextButton.disabled = !reachedEnd;
      heartWordsNextButton.textContent = reachedEnd ? "There's one more thing I want to say ↗" : "Keep reading to reveal the next surprise ↓";
    }
    if (scrollHeart) {
      const scale = 1.12 - travelled * .82;
      const opacity = 1 - travelled * .28;
      scrollHeart.style.transform = `translateZ(0) scale(${scale})`;
      scrollHeart.style.opacity = opacity;
    }
    if (feelingsDoodle) {
      // Starts below the viewport, then glides upward along the screen edge while she reads.
      feelingsDoodle.style.transform = `translateY(${(1 - travelled) * 76}vh) rotate(90deg)`;
    }
    scrollTicking = false;
  }
  window.addEventListener("scroll", () => { if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(updateScrollHeart); } }, {passive:true});
  window.addEventListener("resize", updateScrollHeart, {passive:true});
  const feelingsObserver = new MutationObserver(() => { if (feelingsSection?.classList.contains("active")) updateScrollHeart(); });
  if (feelingsSection) feelingsObserver.observe(feelingsSection, {attributes:true,attributeFilter:["class"]});
  const heartWordsNext = $("#heartWordsNext");
  heartWordsNext?.addEventListener("click", () => burst(55));

  // Canvas fireworks: visibility-aware, bounded and idle when no particles remain.
  const canvas = $("#fireworks");
  const ctx = canvas?.getContext("2d", { alpha: true });
  let particles = [];
  let lastFrame = 0;
  let animationFrame = 0;
  const MAX_PARTICLES = 420;
  let pageVisible = !document.hidden;

  function resize() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize, { passive: true });
  resize();

  function stopFireworks(clear = true) {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = 0;
    if (clear) particles = [];
    if (ctx && canvas) ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (finaleTimer) { clearInterval(finaleTimer); finaleTimer = null; }
  }
  function scheduleFrame() {
    if (!animationFrame && pageVisible && particles.length) animationFrame = requestAnimationFrame(frame);
  }
  function burst(count = 80) {
    if (!ctx || !pageVisible) return;
    const amount = Math.min(55, Math.max(1, count));
    const groups = Math.max(1, Math.ceil(count / 42));
    for (let group = 0; group < groups; group++) {
      const x = innerWidth * (.12 + Math.random() * .76);
      const y = innerHeight * (.12 + Math.random() * .48);
      for (let i = 0; i < amount && particles.length < MAX_PARTICLES; i++) {
        const angle = (Math.PI * 2 * i / amount) + Math.random() * .15;
        const speed = 1.1 + Math.random() * 3.8;
        particles.push({ x, y, px: x, py: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 48 + Math.random() * 42, max: 90, size: .8 + Math.random() * 2.1, color: Math.random() > .18 ? `hsl(${42 + Math.random() * 9}, 82%, ${62 + Math.random() * 22}%)` : "#fff4cf" });
      }
    }
    scheduleFrame();
  }
  function frame(timestamp = 0) {
    animationFrame = 0;
    if (!ctx || !pageVisible || document.hidden) { stopFireworks(true); return; }
    const delta = Math.min(2, (timestamp - lastFrame) / 16.67 || 1);
    lastFrame = timestamp;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const alive = [];
    for (const p of particles) {
      p.px = p.x; p.py = p.y; p.x += p.vx * delta; p.y += p.vy * delta;
      p.vy += .025 * delta; p.vx *= .993; p.vy *= .993; p.life -= delta;
      if (p.life <= 0) continue;
      alive.push(p);
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * .7, 0, Math.PI * 2); ctx.fill();
    }
    particles = alive;
    ctx.globalAlpha = 1;
    if (particles.length) scheduleFrame();
    else lastFrame = 0;
  }
  document.addEventListener("visibilitychange", () => {
    pageVisible = !document.hidden;
    stopFireworks(true);
    if (pageVisible && currentScreen === "finale") finaleTimer = setInterval(() => burst(36), 2600);
  });
  window.addEventListener("pagehide", () => { pageVisible = false; stopFireworks(true); });
  window.addEventListener("pageshow", () => { pageVisible = !document.hidden; stopFireworks(true); });

  setTimeout(() => { if (currentScreen === "home") burst(36); }, 900);
})();
