// TANIAOS — WEBSITE INTERACTIONS & COMMAND DIRECTORY
document.addEventListener("DOMContentLoaded", () => {
  // Loading screen: never leave the page covered if an image or resource is slow.
  const loadingScreen = document.getElementById("loadingScreen");
  const hideLoader = () => {
    if (loadingScreen) window.setTimeout(() => loadingScreen.classList.add("hidden"), 350);
  };
  if (document.readyState === "complete") hideLoader();
  else window.addEventListener("load", hideLoader, { once: true });
  window.setTimeout(hideLoader, 1800);

  // Keep the footer year current.
  const year = document.getElementById("currentYear");
  if (year) year.textContent = new Date().getFullYear();

  // Invite links all use the same bot authorization URL.
  const inviteURL = "https://discord.com/oauth2/authorize?client_id=1577787944947818598&permissions=1099511720982&scope=bot%20applications.commands";
  document.querySelectorAll(".invite-link").forEach((link) => {
    link.href = inviteURL;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });

  // Mobile navigation.
  const menuToggle = document.getElementById("mobileMenuToggle");
  const navigation = document.getElementById("mainNavigation");
  const closeMenu = () => {
    if (!menuToggle || !navigation) return;
    navigation.classList.remove("open");
    menuToggle.classList.remove("active");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation menu");
  };
  if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
      const open = !navigation.classList.contains("open");
      navigation.classList.toggle("open", open);
      menuToggle.classList.toggle("active", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    });
    navigation.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 720) closeMenu();
    });
  }

  // Smooth in-page navigation.
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const selector = link.getAttribute("href");
      if (!selector || selector === "#") return;
      const target = document.querySelector(selector);
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      history.replaceState(null, "", selector);
    });
  });

  // Search and category filters for the command directory.
  const searchInput = document.getElementById("command-search");
  const filterButtons = [...document.querySelectorAll(".filter-button")];
  const cards = [...document.querySelectorAll(".command-card")];
  const headings = [...document.querySelectorAll(".command-category-heading")];
  const noResults = document.getElementById("noResults");
  const count = document.getElementById("directoryCount");
  let activeCategory = "all";

  function filterCommands() {
    const query = (searchInput?.value || "").toLowerCase().trim();
    let visible = 0;
    cards.forEach((card) => {
      const haystack = `${card.textContent} ${card.dataset.search || ""}`.toLowerCase();
      const show = (activeCategory === "all" || card.dataset.category === activeCategory) && haystack.includes(query);
      card.hidden = !show;
      if (show) visible += 1;
      if (!show) {
        const details = card.querySelector("details");
        if (details) details.open = false;
      }
    });
    headings.forEach((heading) => {
      const category = heading.dataset.heading;
      heading.hidden = !cards.some((card) => card.dataset.category === category && !card.hidden);
    });
    if (noResults) noResults.hidden = visible !== 0;
    if (count) count.textContent = `${visible} ${visible === 1 ? "command" : "commands"}`;
  }

  if (searchInput) searchInput.addEventListener("input", filterCommands);
  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.filter || "all";
      filterButtons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      filterCommands();
    });
  });
  filterButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.classList.contains("active"))));
  filterCommands();

  // Copy command examples from the directory.
  const commandList = document.getElementById("commandList");
  if (commandList) {
    commandList.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-copy]");
      if (!button) return;
      const originalLabel = button.textContent;
      try {
        await navigator.clipboard.writeText(button.dataset.copy || "");
        button.textContent = "Copied! ♡";
        button.classList.add("copied");
      } catch {
        button.textContent = "Copy unavailable";
      }
      window.setTimeout(() => {
        button.textContent = originalLabel;
        button.classList.remove("copied");
      }, 1600);
    });
  }

  // Scroll-to-top control.
  const scrollTop = document.getElementById("scrollTopBtn");
  if (scrollTop) {
    const updateScrollButton = () => scrollTop.classList.toggle("visible", window.scrollY > 350);
    window.addEventListener("scroll", updateScrollButton, { passive: true });
    updateScrollButton();
    scrollTop.addEventListener("click", () => window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    }));
  }
});
