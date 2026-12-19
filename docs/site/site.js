/* XenNative project website — i18n and small progressive enhancements. */
(() => {
  const root = document.documentElement;
  const dictionary = window.XENNATIVE_I18N || {};
  const supportedLocales = Object.keys(dictionary);
  const storageKey = "xennative-site-lang";

  let locale = "en";
  let latestRelease = null;

  const copyButtons = Array.from(document.querySelectorAll("[data-copy]"));
  const copyStatus = document.querySelector("[data-copy-status]");
  const releaseLinks = Array.from(document.querySelectorAll("[data-release-link]"));
  const releaseLabels = Array.from(document.querySelectorAll("[data-release-label]"));

  const t = (key, values) => {
    const table = dictionary[locale] || {};
    const fallback = dictionary.en || {};
    let text = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : fallback[key];
    if (text === undefined) return key;
    if (values && typeof values === "object") {
      text = text.replace(/\{(\w+)\}/g, (match, name) =>
        Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match
      );
    }
    return text;
  };

  const renderRelease = () => {
    const label = latestRelease
      ? t("download.latestVersion", { version: latestRelease.version })
      : t("download.latestFallback");

    releaseLabels.forEach((element) => {
      element.textContent = label;
    });

    if (latestRelease && latestRelease.url) {
      releaseLinks.forEach((link) => {
        link.setAttribute("href", latestRelease.url);
      });
    }
  };

  const applyTranslations = (nextLocale, { persist = false } = {}) => {
    if (!dictionary[nextLocale]) nextLocale = "en";
    locale = nextLocale;
    root.lang = locale;
    root.dataset.locale = locale;

    if (persist) {
      try {
        window.localStorage.setItem(storageKey, locale);
      } catch {
        /* Private browsing or storage disabled: the page still switches. */
      }
    }

    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const key = element.getAttribute("data-i18n");
      if (key) element.textContent = t(key);
    });

    document.querySelectorAll("[data-i18n-html]").forEach((element) => {
      const key = element.getAttribute("data-i18n-html");
      if (key) element.innerHTML = t(key);
    });

    document.querySelectorAll("[data-i18n-attr]").forEach((element) => {
      const pairs = (element.getAttribute("data-i18n-attr") || "").split(";");
      for (const pair of pairs) {
        const separator = pair.indexOf(":");
        if (separator === -1) continue;
        const attribute = pair.slice(0, separator).trim();
        const key = pair.slice(separator + 1).trim();
        if (attribute && key) element.setAttribute(attribute, t(key));
      }
    });

    document.querySelectorAll("[data-set-locale]").forEach((button) => {
      const active = button.getAttribute("data-set-locale") === locale;
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    copyButtons.forEach((button) => {
      window.clearTimeout(button._copyTimer);
      button.dataset.copied = "false";
    });
    if (copyStatus) copyStatus.textContent = "";

    renderRelease();
  };

  /* Choose the saved language, or follow a Spanish browser on first visit. */
  let storedLocale = null;
  try {
    storedLocale = window.localStorage.getItem(storageKey);
  } catch {
    storedLocale = null;
  }
  const browserPrefersSpanish =
    (Array.isArray(navigator.languages) && navigator.languages.some((item) => /^es\b/i.test(item))) ||
    /^es\b/i.test(navigator.language || "");
  const initialLocale =
    supportedLocales.includes(storedLocale)
      ? storedLocale
      : browserPrefersSpanish && dictionary.es
        ? "es"
        : "en";

  applyTranslations(initialLocale);

  document.querySelectorAll("[data-set-locale]").forEach((button) => {
    button.addEventListener("click", () => {
      applyTranslations(button.getAttribute("data-set-locale"), { persist: true });
    });
  });

  /* Mobile navigation popover ------------------------------------------- */
  const nav = document.getElementById("primary-menu");
  const navToggle = document.querySelector(".nav-toggle");

  if (nav && navToggle) {
    if (typeof nav.showPopover === "function" && typeof nav.hidePopover === "function") {
      const syncToggle = () => {
        navToggle.setAttribute("aria-expanded", nav.matches(":popover-open") ? "true" : "false");
      };
      nav.addEventListener("toggle", syncToggle);
      nav.addEventListener("click", (event) => {
        if (event.target.closest("a") && nav.matches(":popover-open")) {
          nav.hidePopover();
        }
      });
      syncToggle();
    } else {
      // Browsers without the Popover API: keep the menu usable.
      root.classList.add("no-popover");
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.addEventListener("click", () => {
        const open = nav.classList.toggle("is-open");
        navToggle.setAttribute("aria-expanded", String(open));
      });
      nav.addEventListener("click", (event) => {
        if (event.target.closest("a")) {
          nav.classList.remove("is-open");
          navToggle.setAttribute("aria-expanded", "false");
        }
      });
    }
  }

  /* Current section in the top navigation -------------------------------- */
  const navLinks = Array.from(document.querySelectorAll('.site-nav a[href^="#"]'));
  const sections = navLinks
    .map((link) => document.getElementById(link.hash.slice(1)))
    .filter(Boolean);

  if (sections.length) {
    let frame = 0;

    const updateCurrentSection = () => {
      frame = 0;
      let currentId = null;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= 150) {
          currentId = section.id;
        }
      }
      for (const link of navLinks) {
        if (currentId && link.hash.slice(1) === currentId) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      }
    };

    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateCurrentSection);
    };

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    updateCurrentSection();
  }

  /* Copy the first-launch command ---------------------------------------- */
  copyButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      const target = document.querySelector(button.dataset.copy);
      const label = button.querySelector(".copy-label");
      if (!target) return;
      const text = target.textContent.trim();
      let copied = false;

      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(text);
          copied = true;
        } catch {
          /* Fall back to selecting the text below. */
        }
      }

      if (!copied) {
        try {
          const range = document.createRange();
          range.selectNodeContents(target);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          copied = document.execCommand && document.execCommand("copy");
        } catch {
          copied = false;
        }
      }

      if (!copied) return;

      if (label) label.textContent = t("download.copied");
      button.dataset.copied = "true";
      if (copyStatus) copyStatus.textContent = t("download.copiedStatus");

      window.clearTimeout(button._copyTimer);
      button._copyTimer = window.setTimeout(() => {
        button.dataset.copied = "false";
        if (label) label.textContent = t("download.copy");
        if (copyStatus) copyStatus.textContent = "";
      }, 2200);
    });
  });

  /* Latest release lookup (progressive enhancement) ----------------------- */
  if (releaseLinks.length && typeof window.fetch === "function") {
    window
      .fetch("https://api.github.com/repos/YanxReal/XenNative/releases/latest", {
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store"
      })
      .then((response) => (response.ok ? response.json() : null))
      .then((release) => {
        if (!release || !release.tag_name) return;
        const version = String(release.tag_name).replace(/^xennative-/i, "").replace(/^v/i, "");
        const asset = Array.isArray(release.assets)
          ? release.assets.find((item) => /\.dmg$/i.test(item.name || ""))
          : null;
        const url = asset && asset.browser_download_url ? asset.browser_download_url : release.html_url;
        if (!url) return;
        latestRelease = { version, url };
        renderRelease();
      })
      .catch(() => {
        /* Keep the static link to the releases page. */
      });
  }
})();
