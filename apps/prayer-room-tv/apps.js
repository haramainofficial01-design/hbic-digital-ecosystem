(function () {
  "use strict";

  var screen = document.getElementById("view-apps");
  var content = document.getElementById("apps-content");
  var editor = document.getElementById("apps-customizer");
  var editButton = document.getElementById("edit-apps");
  var appOrder = document.getElementById("app-order");
  var customOrder = document.getElementById("custom-app-order");
  var customForm = document.getElementById("custom-app-form");
  var customInput = document.getElementById("custom-app-label");
  var urlInput = document.getElementById("custom-app-url");
  var formStatus = document.getElementById("custom-app-status");
  var featured = screen.querySelector(".app-dock-featured");
  var more = screen.querySelector(".app-dock-more");
  var note = document.getElementById("apps-launch-note");

  var platform = document.documentElement.classList.contains("samsung-tv") && window.tizen;
  var applications = platform && platform.application;
  var action = "http://tizen.org/appcontrol/operation/view";
  var installed = {};
  var brandNames = {
    youtube: /^youtube$/i,
    primevideo: /^(amazon )?prime video$/i,
    netflix: /^netflix$/i,
    disneyplus: /^disney[+＋]$/i,
    appletv: /^apple tv[+＋]?$/i,
    spotify: /^spotify( – music and podcasts)?$/i,
    plex: /^plex($|\s*[:-])/i,
    twitch: /^twitch($|:\s*)/i,
    youtubekids: /^youtube kids$/i,
  };
  var tiles = {};
  var defaultKeys = [];
  Array.prototype.forEach.call(screen.querySelectorAll("[data-app-service]"), function (tile) {
    var key = tile.dataset.appService;
    tiles[key] = tile;
    defaultKeys.push(key);
  });

  var storageKey = "prayer-room-apps";
  var saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch (_) {
    // The built-in order remains usable without storage.
  }
  function knownKeys(values) {
    return Array.isArray(values) ? values.filter(function (key, index) {
      return defaultKeys.includes(key) && values.indexOf(key) === index;
    }) : [];
  }
  function safeURL(value) {
    try {
      var url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
    } catch (_) {
      return "";
    }
  }
  var ordered = knownKeys(saved.ordered);
  var favorites = knownKeys(saved.favorites);
  var recent = knownKeys(saved.recent).slice(0, 4);
  var custom = Array.isArray(saved.custom) ? saved.custom.filter(function (item) {
    return item && typeof item.label === "string" && safeURL(item.href);
  }) : [];
  defaultKeys.forEach(function (key) {
    if (!ordered.includes(key)) ordered.push(key);
  });
  function remember() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ordered: ordered, favorites: favorites, recent: recent, custom: custom }));
    } catch (_) {
      // Layout choices still apply to this session.
    }
  }
  function shownOrder() {
    return ordered.filter(function (key) { return favorites.includes(key); })
      .concat(ordered.filter(function (key) { return !favorites.includes(key); }));
  }
  function renderDock() {
    shownOrder().forEach(function (key, index) {
      (index < 4 ? featured : more).appendChild(tiles[key]);
    });
  }
  function shortcut(label, href) {
    var item = document.createElement("a");
    var name = document.createElement("strong");
    item.className = "app-link app-shortcut";
    item.href = href;
    name.textContent = label;
    item.appendChild(name);
    return item;
  }
  function renderShortcuts() {
    var customLinks = document.getElementById("custom-app-links");
    customLinks.replaceChildren();
    custom.forEach(function (entry) {
      customLinks.appendChild(shortcut(entry.label, entry.href));
    });
    document.getElementById("custom-app-shelf").hidden = !custom.length;
  }
  function renderRecent() {
    var recentLinks = document.getElementById("recent-app-links");
    recentLinks.replaceChildren();
    recent.forEach(function (key) {
      var tile = tiles[key];
      var link = shortcut(tile.querySelector("strong").textContent, tile.href);
      link.dataset.appService = key;
      recentLinks.appendChild(link);
    });
    document.getElementById("recent-app-shelf").hidden = !recent.length;
  }
  function recordRecent(key) {
    if (!tiles[key] || recent[0] === key) return;
    recent = [key].concat(recent.filter(function (entry) { return entry !== key; })).slice(0, 4);
    remember();
    renderRecent();
  }

  function button(label, symbol, onClick) {
    var control = document.createElement("button");
    control.type = "button";
    control.className = "quiet app-edit-control";
    control.setAttribute("aria-label", label);
    var paths = {
      favorite: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9Z",
      earlier: "M12 20V4m-6 6 6-6 6 6",
      later: "M12 4v16m-6-6 6 6 6-6",
    };
    if (paths[symbol]) {
      var namespace = "http://www.w3.org/2000/svg";
      var icon = document.createElementNS(namespace, "svg");
      var path = document.createElementNS(namespace, "path");
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("viewBox", "0 0 24 24");
      path.setAttribute("d", paths[symbol]);
      icon.appendChild(path);
      control.appendChild(icon);
    } else control.textContent = symbol;
    control.onclick = onClick;
    return control;
  }
  function moveApp(key, delta) {
    var group = shownOrder().filter(function (item) {
      return favorites.includes(key) === favorites.includes(item);
    });
    var other = group[group.indexOf(key) + delta];
    if (!other) return;
    var old = ordered.indexOf(key);
    var next = ordered.indexOf(other);
    ordered[old] = other;
    ordered[next] = key;
    remember();
    renderDock();
    renderEditor(key, delta);
  }
  function renderEditor(focusKey, direction) {
    appOrder.replaceChildren();
    var nextFocus;
    shownOrder().forEach(function (key, index, sequence) {
      var item = document.createElement("div");
      var name = document.createElement("strong");
      var title = tiles[key].querySelector("strong").textContent;
      var favorite = favorites.includes(key);
      item.className = "app-edit-row";
      name.textContent = title;
      var pin = button((favorite ? "Unfavorite " : "Favorite ") + title, "favorite", function () {
        favorites = favorite ? favorites.filter(function (entry) { return entry !== key; }) : favorites.concat(key);
        remember();
        renderDock();
        renderEditor(key, 0);
      });
      pin.setAttribute("aria-pressed", String(favorite));
      var earlier = button("Move " + title + " earlier", "earlier", function () { moveApp(key, -1); });
      var later = button("Move " + title + " later", "later", function () { moveApp(key, 1); });
      earlier.disabled = index === 0 || favorites.includes(sequence[index - 1]) !== favorite;
      later.disabled = index === sequence.length - 1 || favorites.includes(sequence[index + 1]) !== favorite;
      item.append(name, pin, earlier, later);
      appOrder.appendChild(item);
      if (key === focusKey) {
        var target = direction < 0 ? earlier : direction > 0 ? later : pin;
        nextFocus = target.disabled ? pin : target;
      }
    });
    if (nextFocus) nextFocus.focus();
    customOrder.replaceChildren();
    custom.forEach(function (entry, index) {
      var item = document.createElement("div");
      var name = document.createElement("strong");
      item.className = "app-edit-row app-custom-row";
      name.textContent = entry.label;
      var remove = button("Remove " + entry.label, "Remove", function () {
        custom.splice(index, 1);
        remember();
        renderShortcuts();
        renderEditor();
        customInput.focus();
      });
      item.append(name, remove);
      customOrder.appendChild(item);
    });
  }
  function edit(open) {
    editor.hidden = !open;
    content.hidden = open;
    editButton.setAttribute("aria-expanded", String(open));
    editButton.textContent = open ? "Done" : "Edit apps";
    if (open) {
      renderEditor();
      appOrder.querySelector("button").focus();
    } else {
      editButton.focus();
    }
  }
  editButton.onclick = function () { edit(editor.hidden); };
  document.addEventListener("keydown", function (event) {
    if (screen.hidden || editor.hidden || (event.keyCode !== 27 && event.keyCode !== 10009)) return;
    event.preventDefault();
    event.stopPropagation();
    edit(false);
  }, true);
  [customInput, urlInput].forEach(function (input) {
    input.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation();
    });
  });
  customForm.onsubmit = function (event) {
    event.preventDefault();
    var label = customInput.value.trim();
    var href = safeURL(urlInput.value.trim());
    if (!label || !href) {
      formStatus.textContent = "Enter a name and an address beginning with https://.";
      return;
    }
    if (custom.some(function (entry) { return entry.href === href; })) {
      formStatus.textContent = "This website is already in My shortcuts.";
      return;
    }
    custom.push({ label: label, href: href });
    remember();
    renderShortcuts();
    renderEditor();
    customForm.reset();
    formStatus.textContent = label + " added.";
    customInput.focus();
  };

  function openWebsite(tile, key) {
    var message = key === "youtubekids"
      ? "YouTube Kids couldn’t open. In YouTube, choose your child’s profile."
      : "This website couldn’t open. Check your connection and try again.";
    function showError() { note.textContent = message; }
    try {
      applications.launchAppControl(new platform.ApplicationControl(action, tile.href), null,
        function () { recordRecent(key); }, showError);
    } catch (_) {
      showError();
    }
  }
  function refreshApps() {
    if (!applications) return;
    try {
      applications.getAppsInfo(function (apps) {
        defaultKeys.forEach(function (key) {
          var match = apps.find(function (app) {
            return app.show !== false && !/-dummy$/i.test(app.id) && brandNames[key].test(app.name);
          });
          installed[key] = match && match.id;
          tiles[key].querySelector("small").textContent = match ? "Installed" : "Website";
        });
      });
    } catch (_) {
      // Website links remain available if the system cannot list apps.
    }
  }
  screen.addEventListener("click", function (event) {
    var tile = event.target.closest("a[href]");
    if (!tile) return;
    note.textContent = "";
    var key = tile.dataset.appService;
    if (!applications) {
      recordRecent(key);
      return;
    }
    event.preventDefault();
    var id = installed[key];
    if (!id) {
      openWebsite(tile, key);
      return;
    }
    try {
      applications.launch(id, function () { recordRecent(key); }, function () { openWebsite(tile, key); });
    } catch (_) {
      openWebsite(tile, key);
    }
  });

  renderDock();
  renderShortcuts();
  renderRecent();
  var appsTab = document.getElementById("nav-apps");
  function prepareArtwork() {
    defaultKeys.forEach(function (key) {
      tiles[key].querySelector(".app-mark").loading = "eager";
    });
    appsTab.removeEventListener("focus", prepareArtwork);
    appsTab.removeEventListener("pointerenter", prepareArtwork);
  }
  appsTab.addEventListener("focus", prepareArtwork);
  appsTab.addEventListener("pointerenter", prepareArtwork);
  appsTab.addEventListener("click", refreshApps);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && document.body.dataset.view === "apps") refreshApps();
  });
})();
