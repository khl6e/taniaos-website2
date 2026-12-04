document.addEventListener("DOMContentLoaded", () => {
  const API_BASE_URL = "https://taniaos-dashboard.onrender.com";
  const navLinks = document.querySelectorAll(".nav-link");
  const sections = document.querySelectorAll(
    "#overview, #moderation, #automod, #welcome, #music, #economy, #roles"
  );

  const connectButton = document.getElementById("connectDiscord");
  const serverSelect = document.getElementById("serverSelect");
  const serverName = document.getElementById("serverName");
  const serverDescription = document.getElementById("serverDescription");
  const serverIcon = document.getElementById("serverIcon");
  const serverStatus = document.getElementById("serverStatus");

  let guilds = [];
  let selectedGuildId = null;

  const automodControls = {
    spam: document.getElementById("automodSpam"),
    duplicates: document.getElementById("automodDuplicates"),
    mentions: document.getElementById("automodMentions")
  };

  const automodMessage = document.getElementById("automodMessage");
  const modLogsChannel = document.getElementById("modLogsChannel");
  const modLogsMessage = document.getElementById("modLogsMessage");
  const saveModLogsButton = document.getElementById("saveModLogs");
  let loadingModLogs = false;

  let loadingAutomod = false;

  // SIDEBAR NAVIGATION
  navLinks.forEach(link => {
    link.addEventListener("click", () => {
      navLinks.forEach(item => item.classList.remove("active"));
      link.classList.add("active");
    });
  });

  // ACTIVE SECTION WHILE SCROLLING
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const activeLink = document.querySelector(
            `.nav-link[href="#${entry.target.id}"]`
          );

          if (activeLink) {
            navLinks.forEach(link => link.classList.remove("active"));
            activeLink.classList.add("active");
          }
        }
      });
    }, { threshold: 0.25 });

    sections.forEach(section => observer.observe(section));
  }

  // DISCORD ACCOUNT
  async function loadAccount() {
    if (!connectButton) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/me`, {
        credentials: "include",
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error("Not logged in");
      }

      const data = await response.json();

      if (!data.loggedIn || !data.user) {
        throw new Error("Not logged in");
      }

      const user = data.user;
      const username = user.username || user.global_name || "Discord User";

      connectButton.textContent = "Connected: " + username;
      connectButton.classList.add("connected");
      connectButton.title = "Logged in with Discord";

      const logoutButton = document.getElementById("logoutDiscord");
      if (logoutButton) logoutButton.hidden = false;

      // Add account profile picture if the button supports it.
      if (user.id && user.avatar) {
        connectButton.style.backgroundImage =
          `url(https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64)`;
        connectButton.style.backgroundRepeat = "no-repeat";
        connectButton.style.backgroundPosition = "12px center";
        connectButton.style.backgroundSize = "28px 28px";
        connectButton.style.paddingLeft = "48px";
      }
    } catch (error) {
      connectButton.textContent = "Connect Discord";
      connectButton.classList.remove("connected");
      connectButton.style.backgroundImage = "none";
      connectButton.style.paddingLeft = "";
      connectButton.title = "Connect your Discord account";

      const logoutButton = document.getElementById("logoutDiscord");
      if (logoutButton) logoutButton.hidden = true;
    }
  }

  if (connectButton) {
    connectButton.addEventListener("click", () => {
      window.location.href = `${API_BASE_URL}/auth/discord`;
    });
  }

  // DISPLAY SELECTED SERVER
  function displayGuild(guild) {
    if (!guild) return;

    serverName.textContent = guild.name;
    selectedGuildId = guild.id;
    loadAutomodSettings(guild);
    loadModLogSettings(guild);


    if (guild.botInstalled) {
      serverDescription.textContent = "TaniaOS is installed in this server ♡";
      serverStatus.textContent = "Bot Installed";
    } else {
      serverDescription.textContent = "TaniaOS isn't installed in this server yet.";
      serverStatus.textContent = "Not Installed";
    }
    serverIcon.replaceChildren();

    if (guild.icon) {
      const image = document.createElement("img");

      image.src =
        `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=128`;

      image.alt = guild.name + " server icon";
      image.width = 52;
      image.height = 52;
      image.style.width = "52px";
      image.style.height = "52px";
      image.style.borderRadius = "50%";
      image.style.objectFit = "cover";

      image.onerror = () => {
        serverIcon.textContent = "♡";
      };

      serverIcon.appendChild(image);
    } else {
      serverIcon.textContent = "♡";
    }
  }


  async function loadAutomodSettings(guild) {
    if (!automodMessage) return;

    const controls = Object.values(automodControls).filter(Boolean);

    if (!guild.botInstalled) {
      controls.forEach(control => {
        control.checked = false;
        control.disabled = true;
      });
      automodMessage.textContent = "Install TaniaOS in this server to manage AutoMod.";
      return;
    }

    controls.forEach(control => control.disabled = true);
    automodMessage.textContent = "Loading AutoMod settings...";
    loadingAutomod = true;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/guilds/${encodeURIComponent(guild.id)}/automod`,
        { credentials: "include", headers: { Accept: "application/json" } }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load settings.");
      if (selectedGuildId !== guild.id) return;

      automodControls.spam.checked = data.settings.spam;
      automodControls.duplicates.checked = data.settings.duplicates;
      automodControls.mentions.checked = data.settings.mentions;

      controls.forEach(control => control.disabled = false);
      automodMessage.textContent = "AutoMod settings loaded ♡";
    } catch (error) {
      if (selectedGuildId === guild.id) {
        automodMessage.textContent = error.message;
      }
    } finally {
      loadingAutomod = false;
    }
  }

  async function saveAutomodSettings() {
    if (loadingAutomod || !selectedGuildId) return;

    const guild = guilds.find(item => item.id === selectedGuildId);
    if (!guild || !guild.botInstalled) return;

    const controls = Object.values(automodControls).filter(Boolean);
    controls.forEach(control => control.disabled = true);
    automodMessage.textContent = "Saving AutoMod settings...";

    const settings = {
      spam: automodControls.spam.checked,
      duplicates: automodControls.duplicates.checked,
      mentions: automodControls.mentions.checked
    };

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/guilds/${encodeURIComponent(selectedGuildId)}/automod`,
        {
          method: "PUT",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify({ settings })
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save settings.");
      automodMessage.textContent = "Settings saved successfully ♡";
    } catch (error) {
      automodMessage.textContent = error.message;
      const currentGuild = guilds.find(item => item.id === selectedGuildId);
      if (currentGuild) loadAutomodSettings(currentGuild);
    } finally {
      controls.forEach(control => control.disabled = false);
    }
  }


  // LOAD MODERATION LOG SETTINGS
  async function loadModLogSettings(guild) {
    if (!modLogsChannel || !modLogsMessage || !saveModLogsButton) return;

    loadingModLogs = true;
    modLogsChannel.disabled = true;
    saveModLogsButton.disabled = true;
    modLogsMessage.textContent = "Loading moderation log settings...";

    if (!guild.botInstalled) {
      modLogsChannel.replaceChildren();
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Install TaniaOS first";
      modLogsChannel.appendChild(option);
      modLogsMessage.textContent = "Install TaniaOS in this server to manage moderation logs.";
      loadingModLogs = false;
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/guilds/${guild.id}/modlogs`,
        {
          credentials: "include",
          headers: { Accept: "application/json" }
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not load moderation log settings.");
      }

      modLogsChannel.replaceChildren();

      const offOption = document.createElement("option");
      offOption.value = "";
      offOption.textContent = "Off — don't send moderation logs";
      modLogsChannel.appendChild(offOption);

      data.channels.forEach(channel => {
        const option = document.createElement("option");
        option.value = channel.id;
        option.textContent = `#${channel.name}`;
        modLogsChannel.appendChild(option);
      });

      modLogsChannel.value = data.channelId || "";
      modLogsMessage.textContent = "Moderation log settings loaded ♡";
      modLogsChannel.disabled = false;
      saveModLogsButton.disabled = false;
    } catch (error) {
      modLogsMessage.textContent = error.message;
    } finally {
      loadingModLogs = false;
    }
  }

  // SAVE MODERATION LOG SETTINGS
  async function saveModLogSettings() {
    if (
      loadingModLogs ||
      !selectedGuildId ||
      !modLogsChannel ||
      !modLogsMessage ||
      !saveModLogsButton
    ) return;

    const guildId = selectedGuildId;
    modLogsChannel.disabled = true;
    saveModLogsButton.disabled = true;
    modLogsMessage.textContent = "Saving moderation log settings...";

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/guilds/${guildId}/modlogs`,
        {
          method: "PUT",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify({
            channelId: modLogsChannel.value || null
          })
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not save moderation log settings.");
      }

      modLogsMessage.textContent = data.channelId
        ? "Moderation logs saved successfully ♡"
        : "Moderation logs are now turned off ♡";
    } catch (error) {
      modLogsMessage.textContent = error.message;
      const guild = guilds.find(item => item.id === guildId);
      if (guild) loadModLogSettings(guild);
    } finally {
      modLogsChannel.disabled = false;
      saveModLogsButton.disabled = false;
    }
  }

  // LOAD DISCORD SERVERS
  async function loadGuilds() {
    try {
      serverStatus.textContent = "Loading...";

      const response = await fetch(`${API_BASE_URL}/api/guilds`, {
        credentials: "include",
        headers: { Accept: "application/json" }
      });

      const contentType = response.headers.get("content-type") || "";

      if (!response.ok || !contentType.includes("application/json")) {
        const errorBody = await response.text();
        throw new Error(
          `Guild request failed (${response.status}): ${errorBody || "Invalid response"}`
        );
      }

      guilds = await response.json();
      serverSelect.replaceChildren();

      if (!Array.isArray(guilds) || guilds.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No servers available";
        serverSelect.appendChild(option);

        serverName.textContent = "No manageable servers found";
        serverDescription.textContent =
          "You need Manage Server or Administrator permission.";
        serverStatus.textContent = "No servers";
        serverIcon.textContent = "♡";
        return;
      }

      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose a server";
      serverSelect.appendChild(placeholder);

      guilds.forEach(guild => {
        const option = document.createElement("option");
        option.value = guild.id;
        option.textContent = guild.name;
        serverSelect.appendChild(option);
      });

      serverSelect.value = guilds[0].id;
      displayGuild(guilds[0]);

    } catch (error) {
      console.error("TaniaOS dashboard error:", error);
      serverName.textContent = "Unable to load servers";
      serverDescription.textContent = error.message;
      serverStatus.textContent = "Error";
      serverIcon.textContent = "♡";
    }
  }

  // CHANGE SELECTED SERVER
  if (serverSelect) {
    serverSelect.addEventListener("change", () => {
      const selectedGuild = guilds.find(
        guild => guild.id === serverSelect.value
      );

      if (selectedGuild) displayGuild(selectedGuild);
    });
  }

  const logoutButton = document.getElementById("logoutDiscord");

  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      window.location.href = `${API_BASE_URL}/auth/logout`;
    });
  }

  if (saveModLogsButton) {
    saveModLogsButton.addEventListener("click", saveModLogSettings);
  }

  Object.values(automodControls).forEach(control => {
    if (control) control.addEventListener("change", saveAutomodSettings);
  });

  loadAccount();

  if (serverSelect) {
    loadGuilds();
  }
});
