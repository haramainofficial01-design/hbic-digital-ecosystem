(function () {
  "use strict";
  function el(id) {
    return document.getElementById(id);
  }
  var screen = el("view-listen"),
    player = el("player"),
    audio = el("recitation");
  if (!screen || !el("stage-arabic") || !el("record-duration")) return;
  var editions = {
    "Al-Fatihah": {
      arabic: "سورة الفاتحة",
      art: "window-mushaf",
      position: "52% 51%",
      number: "1",
    },
    "Ar-Rahman": {
      arabic: "سورة الرحمن",
      art: "prayer-window",
      position: "50% 51%",
      number: "55",
    },
    "Al-Kahf": {
      arabic: "سورة الكهف",
      art: "mushaf-sunlight",
      position: "57% 54%",
      number: "18",
    },
    "Al-Baqarah": {
      arabic: "سورة البقرة",
      art: "mihrab",
      position: "53% 44%",
      number: "2",
    },
    "Ya-Sin": {
      arabic: "سورة يس",
      art: "mushaf-gold",
      position: "49% 55%",
      number: "36",
    },
    "Al-Mulk": {
      arabic: "سورة الملك",
      art: "madinah-blue",
      position: "49% 59%",
      number: "67",
    },
  };
  var devotions = {
    morning: {
      art: "prayer-window",
      position: "54% 53%",
    },
    evening: {
      art: "blue-hour-minarets",
      position: "55% 54%",
    },
    ruqyah: {
      art: "window-mushaf",
      position: "55% 48%",
    },
  };
  function setArt(node, entry) {
    node.style.setProperty(
      "--record-photo",
      'url("' + (entry.photo || "art/" + entry.art + ".webp") + '")',
    );
    node.style.setProperty("--record-position", entry.position);
  }
  var activeScene = 0;
  var scenes = screen.querySelectorAll(".artist-scene i");
  var portrait = el("artist-portrait");
  var sceneArt;
  function showArtist(artist) {
    if (sceneArt !== artist.art) {
      var next = 1 - activeScene;
      setArt(scenes[next], artist.group === "madinah"
        ? { photo: "madinah.webp", position: "50% 83%" }
        : artist.group === "makkah" && !document.documentElement.classList.contains("samsung-tv") &&
          matchMedia("(min-width: 2400px)").matches
          ? { photo: "art/shuraim-makkah-4k.webp", position: artist.position }
          : artist);
      scenes[next].classList.add("is-visible");
      scenes[activeScene].classList.remove("is-visible");
      activeScene = next;
      sceneArt = artist.art;
    }

    portrait.dataset.reciter = artist.id;
    portrait.hidden = !artist.portrait;
    if (artist.portrait) {
      portrait.style.setProperty("--imam-portrait", 'url("' + artist.portrait + '")');
    } else {
      portrait.style.removeProperty("--imam-portrait");
    }
    el("stage-arabic").textContent = artist.arabic;
    el("stage-english").textContent = artist.title;
    var detail = el("stage-detail");
    if (detail) detail.textContent = "";
  }
  Array.prototype.forEach.call(
    el("library").querySelectorAll(".tile"),
    function (button) {
      var english = button.querySelector(".english"),
        entry = editions[english.textContent];
      if (!entry) return;
      var jacket = document.createElement("span");
      jacket.className = "listen-sleeve";
      setArt(jacket, entry);
      jacket.appendChild(button.querySelector(".arabic"));
      var number = button.querySelector(".surah-number");
      if (!number) {
        number = document.createElement("span");
        number.className = "surah-number";
        number.textContent = "Surah " + entry.number;
      }
      var caption = document.createElement("span");
      caption.className = "library-caption";
      caption.appendChild(english);
      caption.appendChild(number);
      button.appendChild(jacket);
      button.appendChild(caption);
    },
  );
  Object.keys(devotions).forEach(function (key) {
    setArt(el(key), devotions[key]);
  });
  document.addEventListener("prayer-room-reciter", function (event) {
    showArtist(event.detail);
  });
  document.dispatchEvent(new Event("prayer-room-artist-ready"));

  var sleeve = player.querySelector(".record-sleeve");
  var lastTrackName = "";
  function setTrackArtwork(track) {
    var title = track.name;
    if (!title || title === lastTrackName) return;
    var edition = editions[title];
    var number = (edition && edition.number) || track.number;
    if (!number && track.path && /^\d{3}\.mp3$/.test(track.path)) {
      number = Number(track.path.slice(0, 3));
    }
    if (edition) {
      setArt(player, edition);
      sleeve.removeAttribute("data-generic-cover");
    } else {
      player.style.removeProperty("--record-photo");
      player.style.removeProperty("--record-position");
      sleeve.setAttribute("data-generic-cover", "");
    }
    if (number) player.dataset.edition = number;
    else delete player.dataset.edition;
    el("record-arabic").textContent = (edition && edition.arabic) || track.arabic || "";
    el("record-number").textContent = number ? "Surah " + number : "";
    lastTrackName = title;
  }
  document.addEventListener("prayer-room-track", function (event) {
    setTrackArtwork(event.detail);
  });
  new MutationObserver(function () {
    var name = el("track-title").textContent;
    if (editions[name]) setTrackArtwork({name: name});
  }).observe(el("track-title"), {
    childList: true,
    characterData: true,
    subtree: true,
  });
  function durationText(value) {
    if (!isFinite(value) || value <= 0) return "—";
    return (
      Math.floor(value / 60) + ":" + ("0" + Math.floor(value % 60)).slice(-2)
    );
  }
  function syncDuration() {
    el("record-duration").textContent = durationText(audio.duration);
    var ready = isFinite(audio.duration) && audio.duration > 0;
    el("seek-back").disabled = !ready;
    el("seek-forward").disabled = !ready;
  }
  function move(seconds) {
    if (isFinite(audio.duration) && audio.duration > 0)
      audio.currentTime = Math.max(
        0,
        Math.min(audio.duration, audio.currentTime + seconds),
      );
  }
  el("seek-back").onclick = function () {
    move(-15);
  };
  el("seek-forward").onclick = function () {
    move(15);
  };
  audio.addEventListener("durationchange", syncDuration);
  audio.addEventListener("emptied", syncDuration);
  syncDuration();
})();
