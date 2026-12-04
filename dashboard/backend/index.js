
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { Pool } = require("pg");
const dns = require("node:dns");
dns.setDefaultResultOrder("ipv4first");
const path = require("path");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);
const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 3000;
const DASHBOARD_ORIGIN = "https" + ":" + "/" + "/" + "khl6e.github.io";

const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const SESSION_SECRET = process.env.SESSION_SECRET;

const REDIRECT_URI = "https" + ":" + "/" + "/" + "taniaos-dashboard.onrender.com" + "/auth/discord/callback";
const DASHBOARD_DIR = path.join(__dirname, "..");

if (!SESSION_SECRET) {
  throw new Error("SESSION_SECRET is missing from .env");
}

app.use(cors({ origin: DASHBOARD_ORIGIN, credentials: true }));
app.use(express.json());
const pgPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const sessionStore = new PgSession({
  pool: pgPool,
  tableName: "express_sessions",
  createTableIfMissing: false
});
app.use(session({
  name: "taniaos.sid",
  secret: SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// Check Discord configuration
function requireConfig(req, res, next) {
  if (!CLIENT_ID || !CLIENT_SECRET || !SESSION_SECRET) {
    return res.status(500).send("Discord login is not configured.");
  }

  next();
}

app.get("/debug-session", (req, res) => {
  res.json({
    sessionID: req.sessionID ? "present" : "missing",
    loggedIn: !!req.session.user,
    cookieReceived: !!req.headers.cookie
  });
});

// Require Discord login
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect("/");
  }

  next();
}

// HOME PAGE
app.get("/", (req, res) => {
  if (req.session.user) {
    return res.redirect("/dashboard");
  }

  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>TaniaOS Login</title>
      <style>
        body {
          margin: 0;
          min-height: 100vh;
          display: grid;
          place-items: center;
          background: #fffafd;
          font-family: Arial, sans-serif;
          color: #39313a;
        }
        .login-card {
          background: white;
          border: 1px solid #f0e7ec;
          border-radius: 20px;
          padding: 45px 35px;
          text-align: center;
          width: min(340px, 80%);
        }
        h1 { color: #d77fa3; }
        p { color: #99909a; line-height: 1.6; }
        a {
          display: inline-block;
          margin-top: 15px;
          padding: 13px 22px;
          border-radius: 10px;
          background: #e89ab9;
          color: white;
          text-decoration: none;
          font-weight: bold;
        }
      </style>
    </head>
    <body>
      <div class="login-card">
        <h1>TaniaOS ♡</h1>
        <p>Welcome! Sign in with Discord to manage your server.</p>
        <a href="/auth/discord">Login with Discord</a>
      </div>
    </body>
    </html>
  `);
});

// START DISCORD LOGIN
app.get("/auth/discord", requireConfig, (req, res) => {
  const state = crypto.randomBytes(24).toString("hex");

  req.session.oauthState = state;

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: "identify guilds",
    state
  });

  req.session.save(error => {
    if (error) {
      console.error(error);
      return res.status(500).send("Could not start Discord login.");
    }

    res.redirect(
      `https://discord.com/oauth2/authorize?${params.toString()}`
    );
  });
});

// DISCORD CALLBACK
app.get("/auth/discord/callback", requireConfig, async (req, res) => {
  try {
    const { code, state } = req.query;

    if (
      !code ||
      !state ||
      !req.session.oauthState ||
      state !== req.session.oauthState
    ) {
      return res.status(400).send("Invalid login state. Please try again.");
    }

    delete req.session.oauthState;

    const tokenResponse = await fetch(
      "https://discord.com/api/oauth2/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT_URI
        })
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error("Discord token exchange failed:", tokenData);
      return res.status(401).send("Discord login failed.");
    }

    const userResponse = await fetch(
      "https://discord.com/api/users/@me",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`
        }
      }
    );

    const user = await userResponse.json();

    if (!userResponse.ok) {
      return res.status(401).send("Could not retrieve your Discord account.");
    }

    // Regenerate session after authentication
    req.session.regenerate(error => {
      if (error) {
        console.error(error);
        return res.status(500).send("Could not create your login session.");
      }

      req.session.user = {
        id: user.id,
        username: user.username,
        global_name: user.global_name,
        avatar: user.avatar
      };

      // Keep the token server-side for future guild features
      req.session.accessToken = tokenData.access_token;

      req.session.save(error => {
        if (error) {
          console.error(error);
          return res.status(500).send("Could not save your login session.");
        }

        res.redirect(DASHBOARD_ORIGIN + "/taniaos-website2/dashboard/");
      });
    });

  } catch (error) {
    console.error("Discord login error:", error);
    res.status(500).send("Something went wrong during Discord login.");
  }
});

// PROTECTED DASHBOARD
app.get("/dashboard", requireLogin, (req, res) => {
  res.sendFile(path.join(DASHBOARD_DIR, "index.html"));
});

// PROTECTED DASHBOARD CSS
app.get("/dashboard/style.css", requireLogin, (req, res) => {
  res.sendFile(path.join(DASHBOARD_DIR, "style.css"));
});

// PROTECTED DASHBOARD JAVASCRIPT
app.get("/dashboard/script.js", requireLogin, (req, res) => {
  res.sendFile(path.join(DASHBOARD_DIR, "script.js"));
});


// ACCOUNT INFORMATION
app.get("/api/me", requireLogin, (req, res) => {
  res.json({
    loggedIn: true,
    user: req.session.user
  });
});

// DISCORD SERVER LIST
app.get("/api/guilds", requireLogin, async (req, res) => {
  try {
    const response = await fetch(
      "https://discord.com/api/users/@me/guilds",
      {
        headers: {
          Authorization: `Bearer ${req.session.accessToken}`
        }
      }
    );

    const guilds = await response.json();

    if (!response.ok) {
      console.error("Discord guild API failed:", response.status, guilds);
      return res.status(response.status).json({
        error: "Could not load Discord servers."
      });
    }

    const manageableGuilds = guilds.filter(guild => {
      const permissions = BigInt(guild.permissions);

      return (
        (permissions & 0x8n) === 0x8n ||
        (permissions & 0x20n) === 0x20n
      );
    });

    const { data: botGuildRows, error: botGuildError } = await supabase
      .from("guild_settings")
      .select("guild_id")
      .eq("bot_installed", true);

    if (botGuildError) throw botGuildError;

    const botGuildIds = (botGuildRows || []).map(row => row.guild_id);

    console.log("TaniaOS bot server IDs:", botGuildIds);
    console.log(
      "Discord dashboard server IDs:",
      manageableGuilds.map(guild => guild.id)
    );

    res.json(manageableGuilds.map(guild => ({
      id: guild.id,
      name: guild.name,
      icon: guild.icon,
      owner: guild.owner,
      botInstalled: botGuildIds.includes(guild.id)
    })));

  } catch (error) {
    console.error("Guild list error:", error);

    res.status(500).json({
      error: "Something went wrong loading your servers."
    });
  }
});



// AUTHORIZE A SERVER FOR DASHBOARD AUTOMOD
async function requireManagedBotGuild(req, res, next) {
  try {
    const response = await fetch(
      "https://discord.com/api/users/@me/guilds",
      {
        headers: {
          Authorization: `Bearer ${req.session.accessToken}`
        }
      }
    );

    const responseText = await response.text();
    let guilds;

    try {
      guilds = JSON.parse(responseText);
    } catch {
      guilds = null;
    }

    if (!response.ok || !Array.isArray(guilds)) {
      console.error("[Discord permissions check]", {
        status: response.status,
        response: responseText.slice(0, 500)
      });

      return res.status(502).json({ error: "Could not verify Discord permissions." });
    }

    const guild = guilds.find(item => item.id === req.params.guildId);

    if (!guild) {
      return res.status(403).json({ error: "You do not have access to this server." });
    }

    const permissions = BigInt(guild.permissions);

    if (
      (permissions & 0x8n) !== 0x8n &&
      (permissions & 0x20n) !== 0x20n
    ) {
      return res.status(403).json({ error: "Manage Server permission is required." });
    }

    const { data: botGuild, error: botGuildError } = await supabase
      .from("guild_settings")
      .select("guild_id")
      .eq("guild_id", guild.id)
      .eq("bot_installed", true)
      .maybeSingle();

    if (botGuildError) throw botGuildError;

    if (!botGuild) {
      return res.status(409).json({ error: "TaniaOS is not installed in this server." });
    }

    req.automodGuildId = guild.id;
    next();
  } catch (error) {
    console.error("[Dashboard AutoMod authorization]", error);
    res.status(500).json({ error: "Could not verify this server." });
  }
}

// LOAD AUTOMOD SETTINGS
app.get(
  "/api/guilds/:guildId/automod",
  requireLogin,
  requireManagedBotGuild,
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from("guild_settings")
        .select("automod")
        .eq("guild_id", req.automodGuildId)
        .maybeSingle();

      if (error) throw error;

      const defaults = { spam: true, duplicates: true, mentions: true };
      res.json({
        settings: { ...defaults, ...(data?.automod || {}) }
      });
    } catch (error) {
      console.error("[Dashboard AutoMod load]", error);
      res.status(500).json({ error: "Could not load AutoMod settings." });
    }
  }
);

// SAVE AUTOMOD SETTINGS
app.put(
  "/api/guilds/:guildId/automod",
  requireLogin,
  requireManagedBotGuild,
  async (req, res) => {
    try {
      const allowed = ["spam", "duplicates", "mentions"];
      const settings = req.body?.settings;

      if (!settings || !allowed.every(key => typeof settings[key] === "boolean")) {
        return res.status(400).json({ error: "Invalid AutoMod settings." });
      }

      const cleanSettings = {
        spam: settings.spam,
        duplicates: settings.duplicates,
        mentions: settings.mentions
      };

      const { data: existing, error: readError } = await supabase
        .from("guild_settings")
        .select("guild_id")
        .eq("guild_id", req.automodGuildId)
        .maybeSingle();

      if (readError) throw readError;

      const { error } = existing
        ? await supabase
            .from("guild_settings")
            .update({ automod: cleanSettings, updated_at: new Date().toISOString() })
            .eq("guild_id", req.automodGuildId)
        : await supabase
            .from("guild_settings")
            .insert({ guild_id: req.automodGuildId, automod: cleanSettings });

      if (error) throw error;

      res.json({ success: true, settings: cleanSettings });
    } catch (error) {
      console.error("[Dashboard AutoMod save]", error);
      res.status(500).json({ error: "Could not save AutoMod settings." });
    }
  }
);

// MODERATION LOGS DASHBOARD
function getTaniaBotToken() {
  const token = process.env.DISCORD_TOKEN;

  if (!token) {
    throw new Error("TaniaOS bot token is missing from backend environment.");
  }

  return token;
}

async function getBotGuildChannels(guildId) {
  const token = getTaniaBotToken();

  const response = await fetch(
    `https://discord.com/api/guilds/${guildId}/channels`,
    {
      headers: {
        Authorization: `Bot ${token}`
      }
    }
  );

  const channels = await response.json();

  if (!response.ok || !Array.isArray(channels)) {
    throw new Error("Could not load channels from Discord.");
  }

  return channels;
}

// LOAD MODERATION LOG SETTINGS AND CHANNELS
app.get(
  "/api/guilds/:guildId/modlogs",
  requireLogin,
  requireManagedBotGuild,
  async (req, res) => {
    try {
      const [channels, settingsResult] = await Promise.all([
        getBotGuildChannels(req.automodGuildId),
        supabase
          .from("guild_settings")
          .select("modlog_channel_id")
          .eq("guild_id", req.automodGuildId)
          .maybeSingle()
      ]);

      if (settingsResult.error) throw settingsResult.error;

      res.json({
        channelId: settingsResult.data?.modlog_channel_id || null,
        channels: channels
          .filter(channel => channel.type === 0 || channel.type === 5)
          .map(channel => ({
            id: channel.id,
            name: channel.name,
            type: channel.type
          }))
      });
    } catch (error) {
      console.error("[Dashboard Mod Logs load]", error.message);
      res.status(500).json({
        error: "Could not load moderation log channels."
      });
    }
  }
);

// SAVE MODERATION LOG CHANNEL
app.put(
  "/api/guilds/:guildId/modlogs",
  requireLogin,
  requireManagedBotGuild,
  async (req, res) => {
    try {
      const channelId = req.body?.channelId;

      if (
        channelId !== null &&
        (typeof channelId !== "string" || !/^\d{17,20}$/.test(channelId))
      ) {
        return res.status(400).json({
          error: "Please select a valid channel."
        });
      }

      if (channelId !== null) {
        const channels = await getBotGuildChannels(req.automodGuildId);
        const selectedChannel = channels.find(
          channel =>
            channel.id === channelId &&
            (channel.type === 0 || channel.type === 5)
        );

        if (!selectedChannel) {
          return res.status(400).json({
            error: "That channel does not belong to this server or is not a text channel."
          });
        }
      }

      const { data: existing, error: readError } = await supabase
        .from("guild_settings")
        .select("guild_id")
        .eq("guild_id", req.automodGuildId)
        .maybeSingle();

      if (readError) throw readError;

      const { error } = existing
        ? await supabase
            .from("guild_settings")
            .update({
              modlog_channel_id: channelId,
              updated_at: new Date().toISOString()
            })
            .eq("guild_id", req.automodGuildId)
        : await supabase
            .from("guild_settings")
            .insert({
              guild_id: req.automodGuildId,
              modlog_channel_id: channelId
            });

      if (error) throw error;

      res.json({ success: true, channelId });
    } catch (error) {
      console.error("[Dashboard Mod Logs save]", error.message);
      res.status(500).json({
        error: "Could not save moderation log settings."
      });
    }
  }
);

// LOG OUT
app.get("/auth/logout", (req, res) => {
  req.session.destroy(error => {
    if (error) {
      return res.status(500).send("Could not log out.");
    }

    res.clearCookie("taniaos.sid");
    res.redirect("/");
  });
});

// START SERVER
app.listen(PORT, () => {
  console.log("--------------------------------");
  console.log("TaniaOS Dashboard Backend");
  console.log("--------------------------------");
  console.log(`Running at http://localhost:${PORT}`);
  console.log("Discord OAuth2 is ready ♡");
});
