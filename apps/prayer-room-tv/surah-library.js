(function () {
  "use strict";

  var pageSize = 8;

  function searchKey(text) {
    return text.toLowerCase().normalize("NFKD")
      .replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, "")
      .replace(/[٠-٩۰-۹]/g, function (digit) {
        return String(digit.charCodeAt(0) & 15);
      })
      .trim()
      .replace(/^(?:surah|sura|سورة|سوره)(?:\s+|$)/, "")
      .replace(/[^a-z0-9\u0621-\u064a]/g, "");
  }

  var searchNames = window.PrayerRoomSurahs.map(function (surah) {
    var names = [surah.name, surah.arabicName, surah.translatedName];
    if (surah.number === 36) names.push("Ya Seen");
    return names.map(searchKey);
  });

  window.createPrayerRoomSurahLibrary = function (options) {
    var drawer = document.createElement("section");
    drawer.className = "drawer surah-library";
    drawer.id = "surah-library";
    drawer.hidden = true;
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-labelledby", "surah-library-title");
    drawer.innerHTML = [
      '<header class="surah-library-heading">',
        '<div><h2 id="surah-library-title">Qur’an Library</h2><p id="surah-library-reciter"></p></div>',
        '<div class="surah-library-actions">',
          '<button class="quiet surah-library-search" type="button" aria-controls="surah-library-search-form" aria-expanded="false">',
            '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m14.5 14.5 4 4"/></svg>Search',
          '</button>',
          '<button class="quiet" type="button" data-close>Done</button>',
        '</div>',
      '</header>',
      '<form id="surah-library-search-form" role="search" aria-label="Find a surah" hidden>',
        '<input id="surah-library-query" type="text" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64" aria-label="Surah name or number" placeholder="Name or surah number" dir="auto">',
        '<button class="quiet" type="button" data-clear hidden>Clear</button>',
      '</form>',
      '<div class="surah-library-results" role="group" aria-label="Surahs"></div>',
      '<p class="surah-library-empty" role="status" hidden></p>',
      '<footer class="surah-library-pages" aria-label="Surah pages">',
        '<span class="surah-library-count" role="status" aria-live="polite"></span>',
        '<div class="surah-library-actions">',
          '<button class="quiet surah-library-arrow" type="button" aria-label="Previous page" data-prev><svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg></button>',
          '<button class="quiet surah-library-arrow" type="button" aria-label="Next page" data-next><svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m10 6 6 6-6 6"/></svg></button>',
        '</div>',
      '</footer>',
    ].join("");
    document.querySelector(".room").appendChild(drawer);

    var search = drawer.querySelector(".surah-library-search");
    var close = drawer.querySelector("[data-close]");
    var form = drawer.querySelector("form");
    var query = form.querySelector("input");
    var clear = form.querySelector("[data-clear]");
    var results = drawer.querySelector(".surah-library-results");
    var empty = drawer.querySelector(".surah-library-empty");
    var count = drawer.querySelector(".surah-library-count");
    var prev = drawer.querySelector("[data-prev]");
    var next = drawer.querySelector("[data-next]");
    var reciter = drawer.querySelector("#surah-library-reciter");
    var pages = drawer.querySelector(".surah-library-pages");
    var available = [];
    var page = 0;

    function render() {
      var term = searchKey(query.value);
      var numeric = /^\d+$/.test(term);
      var number = numeric ? Number(term) : 0;
      var matches = term ? available.filter(function (surah) {
        if (numeric) return surah.number === number;
        return searchNames[surah.number - 1].some(function (name) {
          return name.indexOf(term) !== -1;
        });
      }) : available;
      var start = page * pageSize;
      var batch = matches.slice(start, start + pageSize);
      var fragment = document.createDocumentFragment();
      batch.forEach(function (surah) {
        var row = document.createElement("button");
        row.type = "button";
        row.className = "surah-library-row";
        row.innerHTML = '<span class="surah-library-number"></span><span class="surah-library-name"></span><span class="surah-library-arabic" lang="ar" dir="rtl"></span>';
        row.children[0].textContent = String(surah.number).padStart(2, "0");
        row.children[1].textContent = surah.name;
        row.children[2].textContent = surah.arabicName;
        row.setAttribute("aria-label", "Play surah " + surah.number + ", " + surah.name);
        row.onclick = function () {
          options.play(surah, row);
        };
        fragment.appendChild(row);
      });
      results.textContent = "";
      results.appendChild(fragment);
      empty.hidden = batch.length !== 0;
      empty.textContent = !available.length ? "No recordings available for this reciter." : "No matching surahs for this reciter.";
      count.textContent = batch.length ? (start + 1) + "–" + (start + batch.length) + " of " + matches.length : "0 surahs";
      pages.hidden = !batch.length;
      prev.disabled = page === 0;
      next.disabled = start + pageSize >= matches.length;
      clear.hidden = query.value.length === 0;
    }

    function changePage(delta, button) {
      if (button.disabled) return;
      page += delta;
      render();
      if (button.disabled) (delta > 0 ? prev : next).focus();
    }

    function focusResult() {
      (results.firstElementChild || search).focus();
    }

    search.onclick = function () {
      form.hidden = false;
      search.setAttribute("aria-expanded", "true");
      query.focus();
    };
    close.onclick = function () {
      options.closeDialog(drawer);
    };
    clear.onclick = function () {
      query.value = "";
      page = 0;
      render();
      query.focus();
    };
    form.onsubmit = function (event) {
      event.preventDefault();
      focusResult();
    };
    query.oninput = function () {
      page = 0;
      render();
    };
    query.addEventListener("keydown", function (event) {
      var key = event.keyCode;
      if (key === 65376 || key === 65385 || key === 10009 || key === 27) {
        event.stopPropagation();
        if (key === 65376) focusResult();
        else search.focus();
        return;
      }
      if (key >= 37 && key <= 40) {
        event.stopPropagation();
        if (!window.tizen && key === 40) {
          event.preventDefault();
          focusResult();
        }
        if (!window.tizen && key === 38) {
          event.preventDefault();
          search.focus();
        }
      }
    });
    prev.onclick = function () {
      changePage(-1, prev);
    };
    next.onclick = function () {
      changePage(1, next);
    };

    function refresh() {
      var artist = options.getArtist();
      reciter.textContent = artist.title;
      available = window.prayerRoomSurahsFor(artist.id);
      query.value = "";
      form.hidden = true;
      search.setAttribute("aria-expanded", "false");
      page = 0;
      render();
    }

    return {
      drawer: drawer,
      open: function (trigger) {
        refresh();
        options.showDialog(drawer, trigger, search, trigger);
      },
      refresh: refresh,
    };
  };
})();
