(function () {
  "use strict";

  var root = document.documentElement;
  var storageKey = "prayer-room-preferences";
  var glassKey = "prayer-room-reduced-glass";
  var defaultHousehold = "Shafiq Family";
  var maxHouseholdLength = 48;
  var controls = {
    language: {
      label: "Reading emphasis",
      choices: [["bilingual", "Bilingual"], ["english", "English first"], ["arabic", "Arabic first"]],
    },
    arabicSize: {
      label: "Arabic text size",
      choices: [["standard", "Standard"], ["large", "Large"], ["extra-large", "Extra large"]],
    },
    analogClock: {
      label: "Analog clock",
      choices: [[true, "On"], [false, "Off"]],
    },
    motion: {
      label: "Motion",
      choices: [["system", "System"], ["reduced", "Reduced"]],
    },
    ambientDelay: {
      label: "Enter ambient mode after",
      choices: [[120, "2 minutes"], [300, "5 minutes"], [600, "10 minutes"], [0, "Never"]],
    },
    autoplay: {
      label: "Auto-play next surah",
      choices: [[false, "Off"], [true, "On"]],
    },
    repeat: {
      label: "Repeat",
      choices: [["off", "Off"], ["one", "One surah"], ["all", "Collection"]],
    },
  };

  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {
      // Controls remain usable when storage is unavailable.
    }
  }

  function choiceIndex(key, value) {
    return controls[key].choices.findIndex(function (choice) {
      return choice[0] === value;
    });
  }

  function reflect(key, value) {
    var attribute = key.replace(/[A-Z]/g, function (letter) {
      return "-" + letter.toLowerCase();
    });
    root.setAttribute("data-preference-" + attribute, String(value));
  }

  function notify(key, value) {
    reflect(key, value);
    document.dispatchEvent(new CustomEvent("prayer-room-preferences", {
      detail: { key: key, value: value },
    }));
  }

  function householdName(value) {
    if (typeof value !== "string") return "";
    var name = value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
      .replace(/\s+/g, " ").trim();
    return Array.from(name).slice(0, maxHouseholdLength).join("").trim();
  }

  var saved = {};
  try {
    saved = JSON.parse(readStorage(storageKey)) || {};
  } catch (_) {
    // A malformed record falls back to the current defaults.
  }
  var values = {};
  Object.keys(controls).forEach(function (key) {
    values[key] = choiceIndex(key, saved[key]) < 0 ? controls[key].choices[0][0] : saved[key];
    reflect(key, values[key]);
  });
  values.glass = readStorage(glassKey) === "yes" ? "reduced" : "standard";
  reflect("glass", values.glass);
  values.householdName = householdName(saved.householdName) || defaultHousehold;
  reflect("householdName", values.householdName);

  function set(key, value) {
    if (key === "glass") {
      if ((value !== "standard" && value !== "reduced") || values.glass === value) return;
      var reduced = value === "reduced";
      var contrast = document.getElementById("contrast");
      values.glass = value;
      writeStorage(glassKey, reduced ? "yes" : "no");
      root.classList.toggle("solid", reduced);
      if (contrast) contrast.setAttribute("aria-pressed", String(reduced));
      notify(key, value);
      return;
    }
    if (key === "householdName") {
      value = householdName(value);
      if (!value) return;
    } else if (!Object.prototype.hasOwnProperty.call(controls, key) ||
        choiceIndex(key, value) < 0) return;
    if (values[key] === value) return;
    values[key] = value;
    writeStorage(storageKey, JSON.stringify(values));
    notify(key, value);
  }

  window.PrayerRoomPreferences = {
    get: function (key) {
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : undefined;
    },
    set: set,
  };

  function element(tag, className, text) {
    var item = document.createElement(tag);
    if (className) item.className = className;
    if (text) item.textContent = text;
    return item;
  }

  function section(title) {
    var group = element("section", "preference-group");
    var heading = element("h3", "preference-heading", title);
    group.id = "preferences-" + title.toLowerCase().replace(/ /g, "-");
    heading.id = group.id + "-title";
    group.setAttribute("aria-labelledby", heading.id);
    group.appendChild(heading);
    return group;
  }

  function row(group, label, control, supplemental) {
    var item = element("div", "preference-row");
    var copy = element("div", "preference-copy");
    copy.appendChild(element("span", "preference-label", label));
    if (supplemental) copy.appendChild(supplemental);
    item.appendChild(copy);
    item.appendChild(control);
    group.appendChild(item);
    return item;
  }

  function detail(text) {
    return element("span", "preference-detail", text);
  }

  function buttonValue(button, label, value, next) {
    button.textContent = value;
    button.setAttribute("aria-label", button.hasAttribute("aria-pressed") ? label : label + ", " + value);
    if (next !== undefined) {
      var chevron = element("span", "preference-chevron");
      chevron.setAttribute("aria-hidden", "true");
      button.appendChild(chevron);
      button.title = next;
    }
  }

  function preferenceButton(key) {
    var definition = controls[key];
    var button = element("button", "quiet preference-control");
    button.type = "button";
    var toggle = typeof definition.choices[0][0] === "boolean";

    function render() {
      var index = choiceIndex(key, values[key]);
      var next = definition.choices[(index + 1) % definition.choices.length][1];
      if (toggle) {
        button.classList.add("preference-toggle");
        button.setAttribute("aria-pressed", String(values[key]));
      }
      buttonValue(button, definition.label, definition.choices[index][1], toggle ? undefined : next);
    }

    button.addEventListener("click", function () {
      var index = choiceIndex(key, values[key]);
      set(key, definition.choices[(index + 1) % definition.choices.length][0]);
    });
    document.addEventListener("prayer-room-preferences", function (event) {
      if (event.detail.key === key) render();
    });
    render();
    return button;
  }

  function mount() {
    var dialog = document.getElementById("options");
    var adhan = document.getElementById("arm-adhan");
    var adhanStatus = document.getElementById("adhan-status");
    var fullscreen = document.getElementById("fullscreen");
    var ambient = document.getElementById("ambient");
    var glass = document.getElementById("contrast");
    var heading = dialog.querySelector(".drawer-heading");
    var layout = element("div", "preferences-layout");
    var rail = element("nav", "preferences-rail");
    var pages = element("div", "preferences-pages");
    rail.setAttribute("aria-label", "Settings categories");
    var general = section("General");
    var prayer = section("Prayer Times");
    var reciters = section("Reciters");
    var playback = section("Playback");
    var display = section("Appearance");
    var apps = section("Apps");
    var accessibility = section("Accessibility");
    var about = section("About");

    var householdEdit = element("button", "quiet preference-control", "Edit");
    householdEdit.type = "button";
    householdEdit.setAttribute("aria-label", "Edit household name");
    householdEdit.setAttribute("aria-controls", "household-name-form");
    householdEdit.setAttribute("aria-expanded", "false");
    var currentHousehold = detail(values.householdName);
    currentHousehold.dir = "auto";
    row(general, "Household name", householdEdit, currentHousehold);

    var householdForm = element("form", "household-form");
    householdForm.id = "household-name-form";
    householdForm.hidden = true;
    var nameInput = element("input", "household-input");
    nameInput.type = "text";
    nameInput.dir = "auto";
    nameInput.required = true;
    nameInput.maxLength = maxHouseholdLength;
    nameInput.autocomplete = "off";
    nameInput.setAttribute("aria-label", "Household name");
    var saveName = element("button", "quiet preference-control", "Save");
    saveName.type = "submit";
    householdForm.append(nameInput, saveName);
    general.appendChild(householdForm);

    function closeHouseholdForm() {
      householdForm.hidden = true;
      householdEdit.setAttribute("aria-expanded", "false");
      householdEdit.focus();
    }

    householdEdit.addEventListener("click", function () {
      if (!householdForm.hidden) {
        closeHouseholdForm();
        return;
      }
      nameInput.value = values.householdName;
      householdForm.hidden = false;
      householdEdit.setAttribute("aria-expanded", "true");
      nameInput.focus();
      nameInput.select();
    });
    nameInput.addEventListener("input", function () { nameInput.setCustomValidity(""); });
    nameInput.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation();
    });
    householdForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!householdName(nameInput.value)) {
        nameInput.setCustomValidity("Enter a household name.");
        nameInput.reportValidity();
        return;
      }
      set("householdName", nameInput.value);
      closeHouseholdForm();
    });

    var language = preferenceButton("language");
    language.id = "settings-language";
    row(general, controls.language.label, language);
    if (!fullscreen.hidden) row(general, "Fullscreen display", fullscreen);
    row(accessibility, controls.arabicSize.label, preferenceButton("arabicSize"));
    row(accessibility, controls.motion.label, preferenceButton("motion"));
    row(display, "Glass transparency", glass);
    row(display, controls.analogClock.label, preferenceButton("analogClock"));
    function syncGlass() {
      buttonValue(glass, "Reduce transparency", values.glass === "reduced" ? "Reduced" : "Standard");
    }
    glass.addEventListener("click", function () {
      values.glass = glass.getAttribute("aria-pressed") === "true" ? "reduced" : "standard";
      notify("glass", values.glass);
    });
    document.addEventListener("prayer-room-preferences", function (event) {
      if (event.detail.key === "glass") syncGlass();
    });
    syncGlass();

    row(display, controls.ambientDelay.label, preferenceButton("ambientDelay"));
    ambient.textContent = "Enter";
    ambient.setAttribute("aria-label", "Enter ambient mode");
    row(display, "Ambient display", ambient);

    var reciter = element("button", "quiet preference-control");
    reciter.id = "settings-reciter";
    reciter.type = "button";
    buttonValue(reciter, "Default reciter", "Choose reciter", "Open reciters");
    reciter.addEventListener("click", function () {
      document.dispatchEvent(new CustomEvent("prayer-room-open-reciters", { detail: { trigger: reciter } }));
    });
    document.addEventListener("prayer-room-reciter", function (event) {
      if (event.detail && event.detail.title) {
        buttonValue(reciter, "Default reciter", event.detail.title, "Open reciters");
      }
    });
    document.dispatchEvent(new Event("prayer-room-artist-ready"));
    row(reciters, "Default reciter", reciter);
    row(playback, controls.autoplay.label, preferenceButton("autoplay"));
    row(playback, controls.repeat.label, preferenceButton("repeat"));

    var prayerLink = element("a", "quiet preference-control", "HBIC");
    prayerLink.href = "https://hbic.ca/prayer-times";
    prayerLink.target = "_blank";
    prayerLink.rel = "noopener noreferrer";
    prayerLink.setAttribute("aria-label", "HBIC prayer timetable");
    row(prayer, "Calgary prayer times", prayerLink, detail("Masjid Bilal"));
    adhanStatus.className = "preference-detail";
    row(prayer, "Madinah adhan", adhan, adhanStatus);

    [adhan, fullscreen, ambient, glass].forEach(function (button) {
      button.classList.remove("contrast-toggle");
      button.classList.add("preference-control");
    });
    var editApps = element("button", "quiet preference-control");
    editApps.type = "button";
    buttonValue(editApps, "Edit apps", "Edit", "Open app editor");
    editApps.addEventListener("click", function () {
      document.getElementById("close-settings").click();
      document.getElementById("nav-apps").click();
      var editor = document.getElementById("edit-apps");
      if (editor.getAttribute("aria-expanded") !== "true") editor.click();
    });
    row(apps, "Apps and shortcuts", editApps, detail("Pin favorites, change the order, or add a website."));
    var aboutLogo = element("img", "about-baytos-logo");
    aboutLogo.src = "brand/baytos-logo.svg";
    aboutLogo.alt = "BaytOS";
    aboutLogo.loading = "lazy";
    about.appendChild(aboutLogo);

    var version = document.querySelector('meta[name="baytos-version"]');
    if (version && version.content.trim()) {
      row(about, "Version", element("span", "preference-value", version.content.trim()));
    }
    var aboutHousehold = element("span", "preference-value", values.householdName);
    aboutHousehold.dir = "auto";
    row(about, "Household", aboutHousehold);
    row(about, "Location", element("span", "preference-value", "Calgary, Alberta"));
    var platform = root.classList.contains("samsung-tv") ? "Samsung Tizen" : "Web browser";
    row(about, "Platform", element("span", "preference-value", platform));

    var credits = element("a", "quiet preference-control", "View");
    credits.href = "Sources%20and%20credits.txt";
    credits.target = "_blank";
    credits.rel = "noopener";
    credits.setAttribute("aria-label", "View BaytOS credits");
    row(about, "Credits", credits);

    document.addEventListener("prayer-room-preferences", function (event) {
      if (event.detail.key !== "householdName") return;
      currentHousehold.textContent = event.detail.value;
      aboutHousehold.textContent = event.detail.value;
    });

    var active;
    var categories = [general, prayer, reciters, playback, display, apps, accessibility, about]
      .map(function (page) {
        var title = page.firstElementChild.textContent;
        var tab = element("button", "preference-tab", title);
        tab.type = "button";
        tab.id = page.id.replace("preferences-", "settings-");
        tab.setAttribute("aria-controls", page.id);
        var category = { button: tab, page: page };
        tab.addEventListener("click", function () { select(category); });
        rail.appendChild(tab);
        pages.appendChild(page);
        return category;
      });

    function select(category) {
      active = category;
      householdForm.hidden = true;
      householdEdit.setAttribute("aria-expanded", "false");
      nameInput.setCustomValidity("");
      categories.forEach(function (entry) {
        entry.page.hidden = entry !== category;
        if (entry === category) entry.button.setAttribute("aria-current", "true");
        else entry.button.removeAttribute("aria-current");
      });
    }

    dialog.addEventListener("keydown", function (event) {
      if (!householdForm.hidden && (event.key === "Escape" || event.keyCode === 10009)) {
        closeHouseholdForm();
      } else if (event.key === "ArrowRight" || event.keyCode === 39) {
        var focused = categories.find(function (entry) { return entry.button === document.activeElement; });
        if (!focused) return;
        select(focused);
        var control = active.page.querySelector("button:not([hidden]), a[href]");
        if (control) control.focus();
      } else if ((event.key === "ArrowLeft" || event.keyCode === 37) &&
          active.page.contains(document.activeElement)) {
        active.button.focus();
      } else {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    });

    layout.appendChild(rail);
    layout.appendChild(pages);
    dialog.textContent = "";
    dialog.appendChild(heading);
    dialog.appendChild(layout);
    dialog.classList.add("preferences");
    select(categories[0]);
  }

  if (document.readyState === "loading" || document.readyState === "interactive") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
