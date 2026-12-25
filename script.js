"use strict";

// Копирование телефона: Clipboard API + запасной вариант для file:// и старых браузеров.
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      // Переходим к запасному способу ниже.
    }
  }

  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.top = "-1000px";
  field.style.opacity = "0";
  document.body.append(field);
  field.select();
  field.setSelectionRange(0, field.value.length);

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch (error) {
    copied = false;
  }
  field.remove();
  return copied;
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy]");
  if (!button) return;

  const value = button.getAttribute("data-copy");
  const label = button.querySelector(".copy-label");
  if (!value || !label) return;

  const copied = await copyText(value);
  const originalText = button.dataset.originalLabel || label.textContent;

  button.dataset.originalLabel = originalText;
  label.textContent = copied ? "Скопировано" : "Не получилось";
  button.classList.toggle("is-copied", copied);

  window.clearTimeout(Number(button.dataset.resetTimer));
  button.dataset.resetTimer = String(
    window.setTimeout(() => {
      label.textContent = originalText;
      button.classList.remove("is-copied");
    }, 2200)
  );
});

// Мобильное меню: навигация и кнопки прячутся за кнопкой с тремя точками.
const siteHeader = document.querySelector(".site-header");
const menuToggle = siteHeader ? siteHeader.querySelector(".menu-toggle") : null;
const headerPanel = siteHeader ? siteHeader.querySelector(".header-panel") : null;

function setMenuOpen(open) {
  if (!siteHeader || !menuToggle) return;
  siteHeader.classList.toggle("is-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
}

if (siteHeader && menuToggle) {
  menuToggle.addEventListener("click", () => {
    setMenuOpen(!siteHeader.classList.contains("is-open"));
  });

  if (headerPanel) {
    headerPanel.addEventListener("click", (event) => {
      if (event.target.closest("a")) setMenuOpen(false);
    });
  }

  document.addEventListener("click", (event) => {
    if (!siteHeader.classList.contains("is-open")) return;
    if (!siteHeader.contains(event.target)) setMenuOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !siteHeader.classList.contains("is-open")) return;
    setMenuOpen(false);
    menuToggle.focus();
  });

  const desktopQuery = window.matchMedia("(min-width: 801px)");
  const closeOnDesktop = (event) => {
    if (event.matches) setMenuOpen(false);
  };
  if (typeof desktopQuery.addEventListener === "function") {
    desktopQuery.addEventListener("change", closeOnDesktop);
  } else if (typeof desktopQuery.addListener === "function") {
    desktopQuery.addListener(closeOnDesktop);
  }
}

// Шапка остаётся на экране при прокрутке и показывает прогресс чтения.
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (siteHeader) {
  const progressBar = document.createElement("span");
  progressBar.className = "scroll-progress";
  progressBar.setAttribute("aria-hidden", "true");
  siteHeader.append(progressBar);

  const visitFlower = document.querySelector(".visit-flower");
  let frame = 0;
  const updateScroll = () => {
    frame = 0;
    const top = window.scrollY || document.documentElement.scrollTop;
    siteHeader.classList.toggle("is-scrolled", top > 8);

    const max = document.documentElement.scrollHeight - window.innerHeight;
    const value = max > 0 ? Math.min(top / max, 1) : 0;
    progressBar.style.transform = `scaleX(${value})`;

    if (visitFlower && !reduceMotion.matches) {
      const rect = visitFlower.parentElement.getBoundingClientRect();
      if (rect.top < window.innerHeight + 160 && rect.bottom > -160) {
        const offset =
          (rect.top + rect.height / 2 - window.innerHeight / 2) / window.innerHeight;
        visitFlower.style.transform = `translateY(${(-offset * 26).toFixed(1)}px) rotate(${(offset * 5).toFixed(1)}deg)`;
      }
    }
  };
  const requestUpdate = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(updateScroll);
  };

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);
  updateScroll();
}

// Плавное появление блоков при прокрутке: лёгкий подъём и проявление.
if (
  window.matchMedia("(min-width: 801px)").matches &&
  !reduceMotion.matches &&
  "IntersectionObserver" in window &&
  typeof Element.prototype.animate === "function"
) {
  const revealSelectors = [
    ".hero-copy > *",
    ".hero-illustration",
    ".intro-strip",
    ".section-heading",
    ".service-card",
    ".review-card",
    ".review-links",
    ".visit-banner",
    ".contact-copy > *",
    ".contact-map",
    ".page-hero > *",
    ".price-list li",
    ".price-section > .button",
    ".next-service",
    ".works-grid figure",
    ".salon-gallery figure",
    ".site-footer > *:not(.copyright)"
  ];

  const seen = new Set();
  const revealItems = [];

  revealSelectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((element) => {
      if (seen.has(element)) return;
      seen.add(element);
      revealItems.push(element);
    });
  });

  revealItems.forEach((element) => {
    const siblings = element.parentElement ? [...element.parentElement.children] : [];
    const index = Math.max(siblings.indexOf(element), 0);
    element.dataset.revealDelay = String(Math.min(index * 55, 220));
    element.style.opacity = "0";
    element.style.transform = "translateY(22px)";
    element.style.willChange = "opacity, transform";
  });

  const revealAnimations = new WeakMap();

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const element = entry.target;

        if (entry.isIntersecting && entry.intersectionRatio >= 0.12) {
          revealObserver.unobserve(element);
          const previous = revealAnimations.get(element);
          if (previous) previous.cancel();

          const animation = element.animate(
            [
              { opacity: 0, transform: "translateY(22px)" },
              { opacity: 1, transform: "translateY(0)" }
            ],
            {
              duration: 720,
              delay: Number(element.dataset.revealDelay || 0),
              easing: "cubic-bezier(.22,.7,.24,1)",
              fill: "both"
            }
          );

          revealAnimations.set(element, animation);

          animation.onfinish = () => {
            element.style.opacity = "";
            element.style.transform = "";
            element.style.willChange = "";
            animation.cancel();
            revealAnimations.delete(element);
          };
        }
      });
    },
    { threshold: [0, 0.12], rootMargin: "0px 0px -6% 0px" }
  );

  revealItems.forEach((element) => revealObserver.observe(element));
}

// Мобильные карусели: горизонтальные списки должны быть доступны и с клавиатуры.
const carouselLists = [
  { element: document.querySelector(".service-cards"), label: "services-title" },
  { element: document.querySelector(".review-grid"), label: "reviews-title" },
  { element: document.querySelector(".works-grid"), label: "works-gallery-title" },
  { element: document.querySelector(".salon-gallery"), label: "salon-title" }
].filter((item) => item.element);
const narrowQuery = window.matchMedia("(max-width: 580px)");

const syncCarousels = () => {
  carouselLists.forEach(({ element, label }) => {
    if (narrowQuery.matches) {
      element.setAttribute("tabindex", "0");
      element.setAttribute("role", "group");
      element.setAttribute("aria-labelledby", label);
    } else {
      element.removeAttribute("tabindex");
      element.removeAttribute("role");
      element.removeAttribute("aria-labelledby");
    }
  });
};

carouselLists.forEach(({ element }) => {
  element.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const card = element.firstElementChild;
    if (!card) return;
    const step = card.getBoundingClientRect().width + 12;
    element.scrollBy({
      left: event.key === "ArrowRight" ? step : -step,
      behavior: reduceMotion.matches ? "auto" : "smooth"
    });
    event.preventDefault();
  });
});

syncCarousels();
if (typeof narrowQuery.addEventListener === "function") {
  narrowQuery.addEventListener("change", syncCarousels);
} else if (typeof narrowQuery.addListener === "function") {
  narrowQuery.addListener(syncCarousels);
}

// Новогодний снегопад: лёгкий canvas поверх страницы. На компьютере идёт
// постоянно, на телефонах и планшетах — один раз: 18 секунд и плавное затухание.
// Отключается, если пользователь попросил уменьшить движение.
const snowCanvas = document.createElement("canvas");
snowCanvas.className = "snowfall";
snowCanvas.setAttribute("aria-hidden", "true");
document.body.append(snowCanvas);
const snowContext = snowCanvas.getContext ? snowCanvas.getContext("2d") : null;

if (snowContext) {
  const snowMaxFlakes = 140;
  const snowSmallScreen = 800;
  const snowSmallDuration = 18000;
  const snowSmallFade = 3000;
  let snowflakes = [];
  let snowFrame = 0;
  let snowLastTime = 0;
  let snowWidth = 0;
  let snowHeight = 0;
  let snowElapsed = 0;
  let snowSmallDone = false;

  const isSmallSnow = () => window.innerWidth <= snowSmallScreen;
  const isSnowActive = () =>
    !reduceMotion.matches &&
    document.visibilityState !== "hidden" &&
    !(isSmallSnow() && snowSmallDone);

  const createFlake = (randomY = false) => {
    const depth = Math.pow(Math.random(), 0.85);
    return {
      x: Math.random() * snowWidth,
      y: randomY ? Math.random() * snowHeight : -12,
      radius: 0.9 + depth * 2.2 + Math.random() * 0.3,
      depth,
      speed: 0.3 + depth * 0.95 + Math.random() * 0.25,
      drift: 0.18 + Math.random() * 0.42,
      sway: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      twinkle: 0.6 + Math.random() * 1.1,
      alpha: 0.46 + depth * 0.36,
      gold: Math.random() < 0.24
    };
  };

  const resetSnowSize = () => {
    const small = isSmallSnow();
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    snowWidth = window.innerWidth;
    snowHeight = window.innerHeight;
    snowCanvas.width = Math.round(snowWidth * dpr);
    snowCanvas.height = Math.round(snowHeight * dpr);
    snowCanvas.style.width = `${snowWidth}px`;
    snowCanvas.style.height = `${snowHeight}px`;
    snowContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = small
      ? Math.max(18, Math.min(46, Math.round((snowWidth * snowHeight) / 16000)))
      : Math.max(30, Math.min(snowMaxFlakes, Math.round((snowWidth * snowHeight) / 12000)));
    snowflakes = Array.from({ length: count }, () => createFlake(true)).sort((a, b) => a.depth - b.depth);
  };

  const drawSnow = (time) => {
    snowFrame = 0;
    if (!isSnowActive()) return;
    const small = isSmallSnow();
    const frameMs = snowLastTime ? Math.min(time - snowLastTime, 60) : 16.67;
    const delta = frameMs / 16.67;
    snowLastTime = time;

    let fade = 1;
    if (small) {
      snowElapsed += frameMs;
      if (snowElapsed >= snowSmallDuration) {
        snowSmallDone = true;
        snowContext.clearRect(0, 0, snowWidth, snowHeight);
        snowCanvas.style.display = "none";
        return;
      }
      if (snowElapsed > snowSmallDuration - snowSmallFade) {
        fade = Math.max(0, (snowSmallDuration - snowElapsed) / snowSmallFade);
      }
    }
    snowContext.clearRect(0, 0, snowWidth, snowHeight);

    snowflakes.forEach((flake) => {
      flake.y += flake.speed * delta;
      flake.x += Math.sin(time * 0.00045 * flake.sway + flake.phase) * flake.drift * delta;
      if (flake.y > snowHeight + 14) {
        flake.y = -14;
        flake.x = Math.random() * snowWidth;
      }
      if (flake.x < -14) flake.x = snowWidth + 14;
      else if (flake.x > snowWidth + 14) flake.x = -14;

      const alpha = flake.alpha * fade * (0.8 + Math.sin(time * 0.0012 * flake.twinkle + flake.phase) * 0.2);
      const rgb = flake.gold ? "246, 217, 152" : "255, 250, 240";

      if (!small && flake.radius > 1.75) {
        snowContext.beginPath();
        snowContext.arc(flake.x, flake.y, flake.radius * 2.15, 0, Math.PI * 2);
        snowContext.fillStyle = `rgba(${rgb}, ${alpha * 0.16})`;
        snowContext.fill();
      }

      snowContext.beginPath();
      snowContext.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      snowContext.fillStyle = `rgba(${rgb}, ${alpha})`;
      snowContext.fill();
    });

    snowFrame = window.requestAnimationFrame(drawSnow);
  };

  const syncSnow = () => {
    if (!isSnowActive()) {
      if (snowFrame) window.cancelAnimationFrame(snowFrame);
      snowFrame = 0;
      snowLastTime = 0;
      snowContext.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
      snowCanvas.style.display = "none";
      return;
    }

    snowCanvas.style.display = "block";
    resetSnowSize();
    if (!snowFrame) {
      snowLastTime = 0;
      snowFrame = window.requestAnimationFrame(drawSnow);
    }
  };

  let snowResizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(snowResizeTimer);
    snowResizeTimer = window.setTimeout(syncSnow, 180);
  });
  document.addEventListener("visibilitychange", syncSnow);
  if (typeof reduceMotion.addEventListener === "function") {
    reduceMotion.addEventListener("change", syncSnow);
  } else if (typeof reduceMotion.addListener === "function") {
    reduceMotion.addListener(syncSnow);
  }
  syncSnow();
}
