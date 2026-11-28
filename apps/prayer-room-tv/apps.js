(function () {
  "use strict";

  if (!document.documentElement.classList.contains("samsung-tv")) return;
  var platform = window.tizen;
  var applications = platform && platform.application;
  if (!applications) return;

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
  };
  var tiles = document.querySelectorAll("[data-app-service]");
  var note = document.getElementById("apps-launch-note");
  note.textContent = "Open a TV app or its website. Press Home for Samsung Apps.";

  function openWebsite(url) {
    try {
      applications.launchAppControl(new platform.ApplicationControl(action, url), null, null, function () {
        note.textContent = "This link couldn’t open. Use the Samsung Home screen to find the app.";
      });
    } catch (_) {
      note.textContent = "This link couldn’t open. Use the Samsung Home screen to find the app.";
    }
  }

  function refreshApps() {
    try {
      applications.getAppsInfo(function (apps) {
        Array.prototype.forEach.call(tiles, function (tile) {
          var key = tile.dataset.appService;
          var match = apps.find(function (app) {
            return app.show !== false && !/-dummy$/i.test(app.id) && brandNames[key].test(app.name);
          });
          installed[key] = match && match.id;
          tile.querySelector("small").textContent = match ? "Installed" : "Website";
        });
      });
    } catch (_) {
      // Browser links remain available if the system cannot list apps.
    }
  }

  Array.prototype.forEach.call(tiles, function (tile) {
    tile.addEventListener("click", function (event) {
      event.preventDefault();
      var id = installed[tile.dataset.appService];
      if (!id) {
        openWebsite(tile.href);
        return;
      }
      try {
        applications.launch(id, null, function () { openWebsite(tile.href); });
      } catch (_) {
        openWebsite(tile.href);
      }
    });
  });
  document.getElementById("nav-apps").addEventListener("click", refreshApps);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && document.body.dataset.view === "apps") refreshApps();
  });
})();
