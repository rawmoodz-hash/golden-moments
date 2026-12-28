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
    screens.forEach(screen => screen.classList.toggle("active", screen === target));
    currentScreen = id;
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (id === "finale") {
      burst(150);
      if (!finaleTimer) finaleTimer = setInterval(() => burst(45), 1900);
    } else if (finaleTimer) {
      clearInterval(finaleTimer);
      finaleTimer = null;
    }
  }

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

  // Welcome gate: the visitor deliberately starts the experience and unlocks music.
  const welcomeGate = $("#welcomeGate");
  const beginButton = $("#beginSurprise");
  const music = $("#backgroundMusic");
  async function beginExperience() {
    welcomeGate?.classList.add("welcome-gate-leaving");
    if (music) {
      try { music.volume = 0.42; await music.play(); }
      catch (error) { /* The experience still works if the browser blocks playback. */ }
    }
    setTimeout(() => welcomeGate?.classList.add("hidden"), 650);
    burst(85);
  }
  beginButton?.addEventListener("click", beginExperience);
  // A gentle pulse draws attention if the opening button is left untouched.
  const pulseTimer = setInterval(() => {
    if (welcomeGate && !welcomeGate.classList.contains("hidden")) {
      beginButton?.classList.remove("attention-pop");
      void beginButton?.offsetWidth;
      beginButton?.classList.add("attention-pop");
    } else clearInterval(pulseTimer);
  }, 5200);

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
  giftContinue?.addEventListener("click", () => go("letter"));
  $("#letterNext")?.addEventListener("click", () => go("memories"));
  $("#memoriesNext")?.addEventListener("click", () => go("secrets"));
  $("#secretsNext")?.addEventListener("click", () => go("feelings"));
  $("#heartWordsNext")?.addEventListener("click", () => go("heartwords"));
  $("#heartwordsNext")?.addEventListener("click", () => go("finale"));

  $$(".secret-star").forEach(button => button.addEventListener("click", () => {
    button.classList.add("found");
    const message = button.dataset.message || "A little thought, just for you.";
    showToast(message);
    const reveal = $("#secretReveal");
    if (reveal) reveal.textContent = message;
    burst(22);
  }));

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
    const travelled = Math.max(0, Math.min(1, (-rect.top) / Math.max(1, feelingsSection.scrollHeight - innerHeight)));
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

  // Canvas fireworks: glowing golden bursts with visible trails.
  const canvas = $("#fireworks");
  const ctx = canvas?.getContext("2d");
  let particles = [];
  let lastFrame = 0;
  function resize() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  function burst(count=80) {
    if (!ctx) return;
    const groups = Math.max(1, Math.ceil(count / 42));
    for (let group=0; group<groups; group++) {
      const x = innerWidth * (.12 + Math.random() * .76);
      const y = innerHeight * (.12 + Math.random() * .48);
      const amount = Math.min(55, count);
      for (let i=0; i<amount; i++) {
        const angle = (Math.PI * 2 * i / amount) + Math.random() * .15;
        const speed = 1.1 + Math.random() * 3.8;
        particles.push({x,y,px:x,py:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:48+Math.random()*42,max:90,size:.8+Math.random()*2.1,color:Math.random()>.18?`hsl(${42+Math.random()*9}, 82%, ${62+Math.random()*22}%)`:"#fff4cf"});
      }
    }
  }
  function frame(timestamp=0) {
    if (!ctx) return;
    const delta = Math.min(2, (timestamp-lastFrame)/16.67 || 1);
    lastFrame = timestamp;
    ctx.clearRect(0,0,innerWidth,innerHeight);
    particles = particles.filter(p => p.life > 0);
    for (const p of particles) {
      p.px=p.x; p.py=p.y; p.x+=p.vx*delta; p.y+=p.vy*delta; p.vy+=.025*delta; p.vx*=.993; p.vy*=.993; p.life-=delta;
      ctx.globalAlpha=Math.max(0,p.life/p.max); ctx.strokeStyle=p.color; ctx.lineWidth=p.size; ctx.beginPath(); ctx.moveTo(p.px,p.py); ctx.lineTo(p.x,p.y); ctx.stroke();
      ctx.fillStyle=p.color; ctx.beginPath(); ctx.arc(p.x,p.y,p.size*.7,0,Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha=1; requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setTimeout(() => { if (currentScreen === "home") burst(36); }, 900);
})();
