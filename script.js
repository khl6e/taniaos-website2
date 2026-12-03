
// ==================================
// TANIAOS — WEBSITE INTERACTIONS
// ==================================

document.addEventListener("DOMContentLoaded", () => {
  // LOADING SCREEN
  const loadingScreen = document.getElementById("loadingScreen");

  function hideLoadingScreen() {
    if (!loadingScreen) return;

    setTimeout(() => {
      loadingScreen.classList.add("hidden");
    }, 700);
  }

  if (document.readyState === "complete") {
    hideLoadingScreen();
  } else {
    window.addEventListener("load", hideLoadingScreen, { once: true });
  }

  // DISCORD INVITE
  const inviteButton = document.getElementById("invite-button");

  const inviteURL =
    "https://discord.com/oauth2/authorize?client_id=1577787944947818598&permissions=1099511720982&scope=bot%20applications.commands";

  if (inviteButton) {
    inviteButton.addEventListener("click", (event) => {
      event.preventDefault();
      window.location.href = inviteURL;
    });
  }

  // MOBILE NAVIGATION
  const menuToggle = document.getElementById("mobileMenuToggle");
  const navigation = document.getElementById("mainNavigation");

  if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navigation.classList.toggle("open");

      menuToggle.classList.toggle("active", isOpen);
      menuToggle.setAttribute("aria-expanded", String(isOpen));
      menuToggle.setAttribute(
        "aria-label",
        isOpen ? "Close navigation menu" : "Open navigation menu"
      );
    });

    navigation.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navigation.classList.remove("open");
        menuToggle.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Open navigation menu");
      });
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 680) {
        navigation.classList.remove("open");
        menuToggle.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Open navigation menu");
      }
    });
  }

  // SMOOTH SCROLLING
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");

      if (!targetId || targetId === "#") return;

      const target = document.querySelector(targetId);

      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  // COMMAND SEARCH AND FILTERS
  const searchInput = document.getElementById("command-search");
  const filterButtons = document.querySelectorAll(".filter-button");
  const commandCards = document.querySelectorAll(".command-card");
  const categoryHeadings = document.querySelectorAll(
    ".command-category-heading"
  );
  const noResults = document.getElementById("no-results");

  let activeCategory = "all";

  function filterCommands() {
    if (!searchInput || !noResults) return;

    const searchText = searchInput.value.toLowerCase().trim();
    let visibleCount = 0;

    commandCards.forEach((card) => {
      const category = card.dataset.category;
      const cardText = card.textContent.toLowerCase();

      const matchesCategory =
        activeCategory === "all" || category === activeCategory;

      const matchesSearch = cardText.includes(searchText);
      const shouldShow = matchesCategory && matchesSearch;

      card.hidden = !shouldShow;

      if (shouldShow) visibleCount++;
    });

    categoryHeadings.forEach((heading) => {
      let nextElement = heading.nextElementSibling;
      const nextCards = [];

      while (
        nextElement &&
        !nextElement.classList.contains("command-category-heading")
      ) {
        if (nextElement.classList.contains("command-card")) {
          nextCards.push(nextElement);
        }

        nextElement = nextElement.nextElementSibling;
      }

      heading.hidden = !nextCards.some((card) => !card.hidden);
    });

    noResults.hidden = visibleCount !== 0;
  }

  if (searchInput) {
    searchInput.addEventListener("input", filterCommands);
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.filter;

      filterButtons.forEach((filterButton) => {
        filterButton.classList.remove("active");
      });

      button.classList.add("active");
      filterCommands();
    });
  });

  if (searchInput) {
    filterCommands();
  }

  // SCROLL TO TOP
  const scrollTopBtn = document.getElementById("scrollTopBtn");

  if (scrollTopBtn) {
    window.addEventListener("scroll", () => {
      scrollTopBtn.classList.toggle("visible", window.scrollY > 350);
    });

    scrollTopBtn.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    });
  }
});
