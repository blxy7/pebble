// Default values for every Pebble option.
// The updater copies any of these that you don't already have into Firefox
// ONCE, so they show up in about:config. It never overwrites ones you've changed.
// Colours (ignored while Pebble Studio colours are switched on)
user_pref("pebble.accent", "blue");          // blue purple green orange pink red teal yellow slate system
user_pref("pebble.palette", "neutral");      // neutral warm cool rose oled
// Layout
user_pref("pebble.layout", "normal");        // normal oneline tabsbelow autohide
user_pref("pebble.tabs", "pill");            // pill underline boxed flat
user_pref("pebble.tabWidth", "normal");      // normal equal narrow
user_pref("pebble.centerTabs", false);       // centre tab titles
user_pref("pebble.urlbar", "full");          // full centered short
user_pref("pebble.centerUrl", false);        // centre the address when not typing
user_pref("pebble.hideTabsIfOne", false);    // hide the tab bar when there's one tab
user_pref("pebble.showStar", false);         // always show the bookmark star
// Shape and size
user_pref("pebble.radius", "medium");        // none small medium large pill
user_pref("pebble.density", "normal");       // compact normal roomy
user_pref("pebble.gap", "normal");           // none small normal large (space around the page)
user_pref("pebble.shadows", "soft");         // soft none strong
user_pref("pebble.font", "system");          // system inter rounded mono
// Window buttons
user_pref("pebble.windowButtons", "traffic");// traffic (macOS) dots (GNOME) native
user_pref("pebble.buttonsLeft", false);      // put them on the left
// Hide things
user_pref("pebble.hide.navButtons", false);    // back / forward / reload
user_pref("pebble.hide.disabledNav", false);   // back / forward only when greyed out
user_pref("pebble.hide.closeButtons", false);  // tab close buttons
user_pref("pebble.hide.newTab", false);        // + button
user_pref("pebble.hide.extensions", false);    // puzzle piece button
user_pref("pebble.hide.account", false);       // account button
user_pref("pebble.hide.sidebarButton", false);
user_pref("pebble.hide.tabsList", false);      // list-all-tabs button
