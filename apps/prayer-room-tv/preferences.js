(function () {
  "use strict";

  var root = document.documentElement;
  var storageKey = "prayer-room-preferences";
  var glassKey = "prayer-room-reduced-glass";
  var controls = {
    language: {
      label: "Reading emphasis",
      choices: [["bilingual", "Bilingual"], ["english", "English first"], ["arabic", "Arabic first"]],
    },
    arabicSize: {
      label: "Arabic text size",
      choices: [["standard", "Standard"], ["large", "Large"], ["extra-large", "Extra large"]],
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
    if (!Object.prototype.hasOwnProperty.call(controls, key) ||
        choiceIndex(key, value) < 0 || values[key] === value) return;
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
    heading.id = "preferences-" + title.toLowerCase();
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
      if (toggle) button.setAttribute("aria-pressed", String(values[key]));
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
    var left = element("div", "preferences-column");
    var right = element("div", "preferences-column");
    var display = section("Display");
    var idle = section("Ambient");
    var audio = section("Audio");
    var prayer = section("Prayer");

    var language = preferenceButton("language");
    language.id = "settings-language";
    row(display, controls.language.label, language);
    row(display, controls.arabicSize.label, preferenceButton("arabicSize"));
    row(display, controls.motion.label, preferenceButton("motion"));
    row(display, "Glass transparency", glass);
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

    row(idle, controls.ambientDelay.label, preferenceButton("ambientDelay"));
    ambient.textContent = "Enter";
    ambient.setAttribute("aria-label", "Enter ambient mode");
    row(idle, "Ambient display", ambient);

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
    row(audio, "Default reciter", reciter);
    row(audio, controls.autoplay.label, preferenceButton("autoplay"));
    row(audio, controls.repeat.label, preferenceButton("repeat"));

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
    var footer = element("div", "preferences-footer");
    footer.appendChild(fullscreen);
    if (fullscreen.hidden) footer.hidden = true;

    left.appendChild(display);
    left.appendChild(idle);
    right.appendChild(audio);
    right.appendChild(prayer);
    layout.appendChild(left);
    layout.appendChild(right);
    dialog.textContent = "";
    dialog.appendChild(heading);
    dialog.appendChild(layout);
    dialog.appendChild(footer);
    dialog.classList.add("preferences");
  }

  if (document.readyState === "loading" || document.readyState === "interactive") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
