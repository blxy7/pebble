// >>> PEBBLE START (the updater replaces everything down to PEBBLE END)
// ==========================================================================
// Pebble user.js: theme switches + RAM saving + less clutter
// Firefox reads this file every time it starts and applies these values.
// Settings in this file are re-applied on every start, so change them here,
// not in about:config. To undo one: delete its line, restart, then reset it
// in about:config.
// ==========================================================================

// ---------- Required: let Firefox load the chrome folder ----------
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);

// ---------- Pebble options ----------
// NOT in here on purpose. Anything in user.js gets forced back every time
// Firefox starts, so your about:config choices would keep resetting.
// The updater adds the pebble.* options once (tools/pebble-defaults.js)
// and your own picks go in my-settings.js.

// ---------- Look ----------
user_pref("browser.tabs.inTitlebar", 1);          // tabs sit in the title bar (no extra bar on top)
user_pref("browser.compactmode.show", true);      // adds "Compact" to Customise > Density
user_pref("browser.toolbars.bookmarks.visibility", "newtab"); // bookmarks bar only on new tab
user_pref("browser.urlbar.trimHttps", true);      // show "example.com" not "https://example.com"
user_pref("widget.gtk.rounded-bottom-corners.enabled", true); // Linux only: round window corners

// ---------- RAM: tab unloading ----------
// Firefox unloads (puts to sleep) background tabs when memory gets low.
// It's on by default on Windows and macOS; this makes sure it's on everywhere.
// Unloaded tabs keep their spot and reload when you click them.
user_pref("browser.tabs.unloadOnLowMemory", true);
// Start unloading sooner: when free memory drops under ~1 GB instead of
// Firefox's much lower default. Tradeoff: more tabs reload when you go back.
user_pref("browser.low_commit_space_threshold_mb", 1024);   // Windows + Linux
user_pref("browser.low_commit_space_threshold_percent", 10); // Linux only
// A tab has to sit unused this long (ms) before it can be unloaded. 5 min.
user_pref("browser.tabs.min_inactive_duration_before_unload", 300000);
// Shows "Unload Tab" when you right-click a tab (default on in new versions)
user_pref("browser.tabs.unloadTabInContextMenu", true);
// After a restart, only load tabs when you click them (default, kept on purpose)
user_pref("browser.sessionstore.restore_on_demand", true);
user_pref("browser.sessionstore.restore_pinned_tabs_on_demand", true);

// ---------- RAM: smaller caches ----------
// Back/forward cache keeps whole old pages in RAM so Back is instant.
// Firefox picks up to 8 by default; 2 is a good middle ground.
user_pref("browser.sessionhistory.max_total_viewers", 2);
// Don't keep a spare content process pre-started in the background.
// Saves ~50-100 MB; new tabs open a tiny bit slower.
user_pref("dom.ipc.processPrelaunch.enabled", false);
// NOT changed on purpose: dom.ipc.processCount and fission (site isolation).
// Lowering those saves RAM but weakens the wall between websites, which is
// a real security feature. Not worth it.

// ---------- Less clutter on the new tab page (also less RAM) ----------
user_pref("browser.newtabpage.activity-stream.showSponsored", false);
user_pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);
user_pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);
user_pref("browser.newtabpage.activity-stream.showWeather", false);
user_pref("browser.newtabpage.activity-stream.feeds.topsites", true); // keep your shortcuts

// ---------- Less background stuff ----------
user_pref("datareporting.healthreport.uploadEnabled", false); // stop sending usage data
user_pref("app.shield.optoutstudies.enabled", false);         // no Mozilla experiments
user_pref("browser.aboutwelcome.enabled", false);             // skip the welcome tour
user_pref("extensions.htmlaboutaddons.recommendations.enabled", false);

// ---------- Optional: turn off the AI chatbot sidebar ----------
// Remove the two slashes at the start of the next line if you don't use it.
// user_pref("browser.ml.chat.enabled", false);
// <<< PEBBLE END
