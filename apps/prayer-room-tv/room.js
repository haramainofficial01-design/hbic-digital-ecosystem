(function () {
  "use strict";

  var byId = function (id) {
    return document.getElementById(id);
  };
  var zone = "America/Edmonton";
  var endpoint = "https://hbic.ca/api/display";
  var adhanSource =
    "https://hbic.ca/audio/adhan_madinah_marwan_qassas_short.mp3";
  var reciters = window.PrayerRoomReciters.map(function (entry) {
    var madinah = entry[3] === "madinah";
    var other = entry[3] === "other";
    return {
      id: entry[0],
      title: entry[1],
      arabic: entry[2],
      group: entry[3],
      audioRoot: "https://cdn.mp3quran.net/audio/" + entry[4],
      surahs: entry[5].split(","),
      portrait: entry[6] ? "art/reciters/" + entry[6] : "",
      art: madinah ? "madinah-blue" : other ? "mushaf-gold" : "shuraim-makkah",
      position: madinah ? "50% 63%" : other ? "63% 53%" : "61% 53%",
      homeCover: madinah ? "madinah.webp" : other ? "mushaf-stand.webp" : "art/shuraim-makkah.webp",
    };
  });
  var savedReciter = store("prayer-room-reciter");
  var artist = reciters.find(function (reciter) { return reciter.id === savedReciter; }) || reciters[0];

  var allSurahs = window.PrayerRoomSurahs;
  var tracks = [18, 2, 36, 67, 1, 55].map(function (number) { return allSurahs[number - 1]; });
  var preferences = window.PrayerRoomPreferences;
  function showHousehold() {
    var name = preferences.get("householdName") || "Shafiq Family";
    byId("household-name").textContent = name;
    document.title = "BaytOS · " + name;
  }
  showHousehold();
  document.addEventListener("prayer-room-preferences", function (event) {
    if (event.detail.key === "householdName") showHousehold();
  });

  var broadcaster = "https://aloula.sba.sa/en/live/";
  var broadcastSource = "https://cdn-globecast.akamaized.net/live/eds/";
  var videos = {
    makkah: {
      title: "Makkah · المسجد الحرام",
      poster: "art/kaaba-live-hd.webp",
      page: broadcaster + "quran",
      channel: "UCos52azQNBgW63_9uDJoPDA",
      stream: broadcastSource + "saudi_quran/hls_roku/index.m3u8",
      preferred: "saudi_quran-avc1_600000=2-mp4a_145600_ara=3.m3u8",
    },
    madinah: {
      title: "Madinah · المسجد النبوي",
      poster: "art/madinah-ambient-hd.webp",
      page: broadcaster + "sunna",
      channel: "UCROKYPep-UuODNwyipe6JMw",
      stream: broadcastSource + "saudi_sunnah/hls_roku/index.m3u8",
      preferred: "saudi_sunnah-avc1_600000=2-mp4a_145600_ara=3.m3u8",
    },
    morning: { title: "Morning adhkar", id: "fD4uDIoCn3M" },
    evening: { title: "Evening adhkar", id: "rQnNno3Do60" },
    ruqyah: { title: "Ruqyah", id: "BVtCjMyJ320", external: true },
    series: { title: "Alfba’iyyat · Episode 5", id: "MUItSDvgKo0" },
  };
  var reminders = [
    "تقبّل الله منكم صالح الأعمال",
    "جعل الله أوقاتكم عامرةً بذكره",
    "اللهم أعنّا على ذكرك وشكرك وحسن عبادتك",
    "سبحان الله والحمد لله والله أكبر",
    "رزقكم الله السكينة والطمأنينة",
  ];

  var prayerArabic = {
    fajr: "الفجر",
    dhuhr: "الظهر",
    asr: "العصر",
    maghrib: "المغرب",
    isha: "العشاء",
  };
  var sections = ["home", "listen", "apps"];
  var activeView = "home";
  var lastViewFocus = {};
  function setView(view) {
    if (view !== activeView) {
      document.body.dataset.routeMotion = sections.indexOf(view) > sections.indexOf(activeView)
        ? "forward" : "back";
    }
    activeView = view;
    document.body.dataset.view = view;
    sections.forEach(function (section) {
      byId("view-" + section).hidden = section !== view;
      var tab = byId("nav-" + section);
      if (section === view) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    var last = lastViewFocus[view];
    if (interactive(last)) last.focus();
    else byId("nav-" + view).focus();
  }
  document.addEventListener("focusin", function (event) {
    if (byId("view-" + activeView).contains(event.target)) lastViewFocus[activeView] = event.target;
  });
  sections.forEach(function (view) {
    byId("nav-" + view).onclick = function () {
      setView(view);
    };
  });
  byId("home-listen").onclick = function () {
    setView("listen");
  };
  var contrastButton = byId("contrast");
  function setContrast(reduced) {
    document.documentElement.classList.toggle("solid", reduced);
    contrastButton.setAttribute("aria-pressed", String(reduced));
  }
  setContrast(store("prayer-room-reduced-glass") === "yes");
  contrastButton.onclick = function () {
    var reduced = this.getAttribute("aria-pressed") !== "true";
    store("prayer-room-reduced-glass", reduced ? "yes" : "no");
    setContrast(reduced);
  };

  var snapshot,
    connected = false,
    refreshing = false,
    clockKey = "",
    scheduleKey = "";
  var miniPlayer = byId("mini-player");
  var miniToggle = byId("mini-toggle");
  var miniOpen = byId("mini-open");
  var playerToggle = byId("toggle-play");
  var recitation = byId("recitation"),
    adhan = byId("adhan");
  var reciterPicker = byId("reciter-picker");
  var settings = byId("options"),
    player = byId("player"),
    watch = byId("watch-player");
  var videoHost = byId("video-host"),
    broadcastButton = byId("broadcast-play");
  var streamPlayer,
    streamVideo,
    streamTimeout,
    watchRequest = 0,
    hlsPromise;
  var selectedTrack,
    pendingPosition = 0,
    lastSavedPosition = -1,
    lastPlaybackPosition = 0,
    trackBufferingTimer;
  var trackRequest = 0;
  var trackArtist = artist;
  var trackButtons = {};
  var armed = false,
    lastEvent = "",
    lastTick = Date.now(),
    enableRequest = 0;
  var drawers = [];
  var focusSelector = 'button:not([tabindex="-1"]), a[href], input:not([type=hidden])';
  var queue = byId("queue");
  var gregorian, time, wallDate, publishedOffset, clockMinute, scheduleRetry;

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (_) {
      /* Private browser storage is optional. */
    }
    return null;
  }
  function write(id, value) {
    byId(id).textContent = value;
  }

  try {
    wallDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    gregorian = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    time = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch (_) {
    /* The API schedule remains usable without a local analog clock. */
  }

  for (var i = 0; i < 12; i++) {
    var mark = document.createElement("span");
    mark.className = i % 3 === 0 ? "tick major" : "tick";
    mark.style.transform = "rotate(" + i * 30 + "deg)";
    byId("analog").insertBefore(mark, byId("hour-hand"));
  }

  function offsetFromSchedule(s) {
    var date = s.scheduleDate || s.serviceDate;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    var offsets = s.prayers.map(function (prayer) {
      var match = /^(\d{1,2}):(\d{2}) (AM|PM)$/i.exec(prayer.adhan);
      if (!match) return null;
      var hour =
        (Number(match[1]) % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
      var wall =
        Date.parse(date + "T00:00:00Z") +
        (hour * 60 + Number(match[2])) * 60000;
      return wall - Date.parse(prayer.adhanDate);
    });
    // Alberta's published offset also works on TVs with older timezone data.
    return (offsets[0] === -21600000 || offsets[0] === -25200000) &&
      offsets.every(function (offset) {
        return offset === offsets[0];
      })
      ? offsets[0]
      : null;
  }

  var previousDial;
  function setDialHands(hour, minute, now) {
    var position = hour * 60 + minute;
    var epochMinute = Math.floor(now.getTime() / 60000);
    var consecutive = previousDial && epochMinute === previousDial.epoch + 1 &&
      (previousDial.position + 1) % 720 === position;
    // Keep the direction at 11:59. Resume and timezone corrections snap directly.
    var phase = consecutive ? previousDial.phase + 1 : position;
    byId("analog").classList.toggle("dial-advancing", Boolean(consecutive));
    byId("hour-hand").style.transform = "rotate(" + phase / 2 + "deg)";
    byId("minute-hand").style.transform = "rotate(" + phase * 6 + "deg)";
    previousDial = { position: position, phase: phase, epoch: epochMinute };
  }

  function clock(now) {
    var supplied =
      publishedOffset != null &&
      snapshot &&
      Date.parse(snapshot.expiresAt) > now;
    var minuteToken =
      Math.floor(now.getTime() / 60000) +
      ":" +
      (supplied ? publishedOffset : zone);
    if (minuteToken === clockMinute) return;
    clockMinute = minuteToken;
    var wall = supplied ? new Date(now.getTime() + publishedOffset) : null;
    if ((!wall || !wallDate) && !time) {
      write("clock-date", "Calgary clock unavailable");
      byId("analog").hidden = true;
      return;
    }
    var label = wall
      ? ("0" + wall.getUTCHours()).slice(-2) +
        ":" +
        ("0" + wall.getUTCMinutes()).slice(-2)
      : time.format(now);
    var dateLabel =
      wall && wallDate ? wallDate.format(wall) : gregorian.format(now);
    var key = dateLabel + " " + label,
      parts = label.match(/(\d{2}):(\d{2})/);
    if (!parts || clockKey === key) return;
    clockKey = key;
    byId("analog").hidden = false;
    var hour = Number(parts[1]) % 12,
      minute = Number(parts[2]);
    byId("analog").setAttribute("aria-label", "Calgary time " + label);
    setDialHands(hour, minute, now);
    write("clock-date", dateLabel);
    var clockLabel = (hour || 12) + ":" + parts[2];
    var period = Number(parts[1]) < 12 ? "AM" : "PM";
    write("wall-time", clockLabel + " " + period);
    write("ambient-time", clockLabel);
    write("ambient-period", period);
    write("ambient-date", dateLabel);
    if (document.body.classList.contains("ambient")) {
      var interval = Math.floor(now.getTime() / 900000);
      document.body.dataset.ambientScene = interval % 2 ? "makkah" : "madinah";
      document.body.dataset.ambientPosition = String(interval % 3);
    }
    var friday = /^Fri/i.test(dateLabel);
    var fridayPrompt = byId("friday-note");
    if (fridayPrompt) fridayPrompt.hidden = !friday;
    var interval = Math.floor(now.getTime() / 300000);
    var message = friday && interval % 5 === 0
      ? "تقبّل الله منكم صالح الأعمال"
      : reminders[interval % reminders.length];
    var reminder = byId("arabic-reminder");
    if (reminder.textContent !== message) {
      reminder.textContent = message;
      if (reminder.animate && preferences.get("motion") !== "reduced" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        reminder.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 420 });
      }
    }
  }

  var countdownTarget = 0;

  function eventsFor(s) {
    if (!s) return [];
    var entries = s.prayers.filter(function (p) {
      return p.key !== "sunrise";
    });
    if (s.tomorrowFajrDate) {
      var tomorrow =
        s.nextPrayerDate === s.tomorrowFajrDate ? s.nextPrayerTime : null;
      if (!tomorrow && publishedOffset != null) {
        var wall = new Date(Date.parse(s.tomorrowFajrDate) + publishedOffset);
        var hour = wall.getUTCHours();
        tomorrow =
          (hour % 12 || 12) +
          ":" +
          ("0" + wall.getUTCMinutes()).slice(-2) +
          (hour < 12 ? " AM" : " PM");
      }
      entries.push({
        key: "fajr",
        name: "Fajr",
        adhanDate: s.tomorrowFajrDate,
        adhan: tomorrow || "",
        iqamah: s.tomorrowFajrIqamah || "",
        iqamahDate: s.tomorrowFajrIqamahDate,
        tomorrow: true,
      });
    }
    return entries;
  }

  function renderSchedule(now) {
    var valid = snapshot && Date.parse(snapshot.expiresAt) > now;
    var events = valid ? eventsFor(snapshot) : [];
    var next = events.find(function (prayer) {
      return (
        Date.parse(prayer.adhanDate) > now ||
        Date.parse(prayer.iqamahDate) > now
      );
    });
    var waitingForIqamah = next && Date.parse(next.adhanDate) <= now;
    var recent = events
      .filter(function (prayer) {
        return Date.parse(prayer.adhanDate) <= now;
      })
      .pop();
    countdownTarget = next
      ? Date.parse(waitingForIqamah ? next.iqamahDate : next.adhanDate)
      : 0;
    var status = valid
      ? connected && !snapshot.stale
        ? ""
        : "Saved schedule · Auto adhan paused"
      : refreshing
        ? "Loading Calgary prayer times…"
        : "Prayer times unavailable";
    var key = [
      valid ? snapshot.scheduleRevision : "",
      countdownTarget,
      status,
    ].join("|");
    if (key === scheduleKey) return;
    scheduleKey = key;
    document.body.dataset.schedule = valid ? "available" : "unavailable";
    write("schedule-status", status);
    write("next-name", next ? next.name : "Prayer times");
    write("next-ar", next ? prayerArabic[next.key] || "" : "");
    write(
      "next-label",
      waitingForIqamah
        ? "Until iqamah"
        : next && next.tomorrow
          ? "Until tomorrow’s adhan"
          : "Until adhan",
    );
    write("next-time", (next && next.adhan) || "—");
    write("next-iqamah", (next && next.iqamah) || "—");
    var hijri = valid ? snapshot.hijriDate || "" : "";
    write("hijri-date", hijri);
    write("ambient-hijri", hijri);
    write("ambient-prayer", next ? next.name + " " + (waitingForIqamah ? "iqamah" : "adhan") + " · " +
      (waitingForIqamah ? next.iqamah : next.adhan) : status);
    var rows = byId("prayer-rows");
    rows.textContent = "";
    (valid ? snapshot.prayers : []).forEach(function (p) {
      var row = document.createElement("li");
      if (next && next.adhanDate === p.adhanDate) row.classList.add("next");
      if (recent && recent.adhanDate === p.adhanDate) {
        row.classList.add("current");
        row.setAttribute("aria-current", "time");
      }
      var name = document.createElement("span"),
        adhanTime = document.createElement("strong");
      var iqamahTime = document.createElement("small");
      name.className = "prayer-name";
      name.textContent = p.name;
      adhanTime.textContent = p.adhan || "—";
      adhanTime.setAttribute(
        "aria-label",
        (p.key === "sunrise" ? "Sunrise " : "Adhan ") + adhanTime.textContent,
      );
      if (p.iqamah) iqamahTime.textContent = "Iqamah " + p.iqamah;
      row.appendChild(name);
      row.appendChild(adhanTime);
      row.appendChild(iqamahTime);
      rows.appendChild(row);
    });
  }

  function validSnapshot(s, now) {
    return (
      s &&
      s.availability === "available" &&
      s.timezone === zone &&
      Array.isArray(s.prayers) &&
      s.prayers.length === 6 &&
      Date.parse(s.expiresAt) > now
    );
  }

  function refresh() {
    if (refreshing) return;
    clearTimeout(scheduleRetry);
    refreshing = true;
    var request = new XMLHttpRequest();
    request.open("GET", endpoint);
    request.timeout = 10000;
    request.onloadend = function () {
      refreshing = false;
      connected = false;
      if (request.status === 200) {
        try {
          var result = JSON.parse(request.responseText).snapshot;
          if (validSnapshot(result, Date.now())) {
            snapshot = result;
            publishedOffset = offsetFromSchedule(snapshot);
            clock(new Date());
            connected = true;
            store("prayer-room-schedule", JSON.stringify(snapshot));
          }
        } catch (_) {
          /* Keep only a still-valid schedule on a network failure. */
        }
      }
      tick();
      if (
        !connected &&
        !validSnapshot(snapshot, Date.now()) &&
        !document.hidden
      ) {
        scheduleRetry = setTimeout(function () {
          if (!document.hidden && navigator.onLine !== false) refresh();
        }, 60000);
      }
    };
    request.send();
  }

  function play(media, completed, failed) {
    try {
      var result = media.play();
      if (result && typeof result.then === "function")
        result.then(completed, failed);
      else completed();
    } catch (_) {
      failed();
    }
  }

  function markArmed(value, message) {
    armed = value;
    byId("arm-adhan").setAttribute("aria-pressed", String(armed));
    write("arm-adhan", armed ? "Turn off adhan" : "Enable & preview adhan");
    write("adhan-status", message);
  }

  function checkAdhan(now) {
    var previous = lastTick;
    lastTick = now;
    if (
      !armed ||
      document.hidden ||
      !connected ||
      !snapshot ||
      snapshot.stale ||
      Date.parse(snapshot.expiresAt) <= now ||
      now - previous > 15000 ||
      now < previous
    )
      return;
    var event = eventsFor(snapshot).filter(function (p) {
      var at = Date.parse(p.adhanDate);
      return at > previous && at <= now;
    })[0];
    if (
      !event ||
      lastEvent === event.adhanDate ||
      store("prayer-room-last-adhan") === event.adhanDate
    )
      return;
    lastEvent = event.adhanDate;
    store("prayer-room-last-adhan", lastEvent);
    if (!recitation.paused) {
      recitation.pause();
      setTrackStatus("Paused for adhan.");
    }
    if (!watch.hidden) {
      stopVideo();
      write(
        "watch-status",
        "Playback stopped for adhan. Select the channel again to resume.",
      );
    }
    if (adhan.readyState) adhan.currentTime = 0;
    play(
      adhan,
      function () {},
      function () {
        markArmed(false, "Playback was blocked. Enable sound again.");
      },
    );
  }

  function tick() {
    var now = Date.now();
    clock(new Date(now));
    renderSchedule(now);
    var remaining = Math.max(0, Math.ceil((countdownTarget - now) / 1000));
    var value = countdownTarget
      ? [
          Math.floor(remaining / 3600),
          Math.floor(remaining / 60) % 60,
          remaining % 60,
        ]
          .map(function (part) {
            return String(part).padStart(2, "0");
          })
          .join(":")
      : "—";
    if (byId("next-countdown").textContent !== value)
      write("next-countdown", value);
    if (document.body.classList.contains("ambient")) {
      var label = countdownTarget ? value : "";
      if (byId("ambient-countdown").textContent !== label) write("ambient-countdown", label);
    }
    checkAdhan(now);
  }

  function dialogState() {
    var drawer = drawers.length && drawers[drawers.length - 1].drawer;
    miniPlayer.inert = Boolean(drawer);
    byId("scrim").hidden = !drawer;
    byId("settings").setAttribute("aria-expanded", String(drawer === settings));
    document.querySelector(".top").inert = Boolean(drawer);
    sections.forEach(function (view) { byId("view-" + view).inert = Boolean(drawer); });
    audioState();
  }
  function interactive(element) {
    return element && element.getClientRects().length && !element.disabled;
  }
  function openDrawer(drawer, trigger, first, backup) {
    var last = drawers[drawers.length - 1];
    if (last && last.drawer === drawer) return;
    if (last) last.drawer.hidden = true;
    drawers.push({ drawer: drawer, trigger: trigger, backup: backup });
    drawer.hidden = false;
    dialogState();
    if (drawer === player) updateProgress();
    if (interactive(first)) first.focus();
  }
  function closeDrawer(drawer) {
    var last = drawers[drawers.length - 1];
    if (!last || last.drawer !== drawer) return;
    drawers.pop();
    drawer.hidden = true;
    if (drawer === player) rememberTrack();
    if (drawer === watch) stopVideo();
    var parent = drawers[drawers.length - 1];
    if (parent) parent.drawer.hidden = false;
    dialogState();
    var target = interactive(last.trigger) ? last.trigger : last.backup;
    if (interactive(target)) target.focus();
    else if (!parent) byId("nav-" + activeView).focus();
  }

  function stopVideo() {
    watchRequest++;
    clearTimeout(streamTimeout);
    if (streamPlayer) {
      streamPlayer.destroy();
      streamPlayer = null;
    }
    if (streamVideo) {
      streamVideo.pause();
      streamVideo.removeAttribute("src");
      streamVideo.load();
      streamVideo = null;
    }
    videoHost.textContent = "";
    videoHost.hidden = true;
    broadcastButton.hidden = true;
  }

  function loadHls() {
    if (!hlsPromise) {
      hlsPromise = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = "hls.light.min.js";
        script.onload = function () {
          resolve(window.Hls);
        };
        script.onerror = reject;
        document.head.appendChild(script);
      });
      hlsPromise.catch(function () {
        hlsPromise = null;
      });
    }
    return hlsPromise;
  }

  function startBroadcast(source) {
    write("watch-status", "Connecting to the in-app feed…");
    var request = watchRequest;
    if (document.activeElement === broadcastButton) byId("watch-alternate").focus();
    broadcastButton.hidden = true;
    var video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    if (source.poster) video.poster = document.documentElement.classList.contains("samsung-tv") ||
      !matchMedia("(min-width: 2400px)").matches ? source.poster : source.poster.replace("-hd.webp", ".webp");
    video.preload = "none";
    var nativeFallback = false;
    video.setAttribute("aria-label", source.title);
    streamVideo = video;
    videoHost.appendChild(video);
    videoHost.hidden = false;

    function error() {
      if (request !== watchRequest) return;
      stopVideo();
      write("watch-status", "The in-app feed is unavailable.");
      broadcastButton.hidden = false;
      broadcastButton.textContent = "Retry in-app feed";
      broadcastButton.onclick = function () { startBroadcast(source); };
    }
    function tryPlay() {
      if (request !== watchRequest) return;
      play(
        video,
        function () {},
        function () {
          if (request !== watchRequest) return;
          clearTimeout(streamTimeout);
          broadcastButton.hidden = false;
          write("watch-status", "Select Play in BaytOS to start.");
        },
      );
    }
    broadcastButton.textContent = "Play in BaytOS";
    broadcastButton.onclick = function () {
      if (video.paused) tryPlay();
      else video.pause();
    };
    video.addEventListener("error", function () {
      if (request !== watchRequest) return;
      if (nativeFallback) {
        nativeFallback = false;
        video.src = source.stream;
        tryPlay();
      } else error();
    });
    function updateQuality() {
      if (request !== watchRequest || video.paused) return;
      var quality = video.videoHeight > 0
        ? " · " + video.videoWidth + " × " + video.videoHeight
        : "";
      write("watch-status", "In-app feed" + quality);
    }
    video.addEventListener("resize", updateQuality);
    video.addEventListener("playing", function () {
      if (request !== watchRequest) return;
      clearTimeout(streamTimeout);
      broadcastButton.hidden = false;
      broadcastButton.textContent = "Pause";
      nativeFallback = false;
      updateQuality();
    });
    video.addEventListener("pause", function () {
      if (request === watchRequest) broadcastButton.textContent = "Play in BaytOS";
    });
    streamTimeout = setTimeout(error, 16000);
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      nativeFallback = true;
      video.src = new URL(source.preferred, source.stream).href;
      tryPlay();
      return;
    }
    loadHls()
      .then(function (Hls) {
        if (request !== watchRequest) return;
        if (!Hls || !Hls.isSupported()) {
          error();
          return;
        }
        streamPlayer = new Hls({
          enableWorker: false,
          maxBufferLength: 12,
          backBufferLength: 6,
          startLevel: 1,
        });
        streamPlayer.on(Hls.Events.MANIFEST_PARSED, tryPlay);
        streamPlayer.on(Hls.Events.ERROR, function (_, detail) {
          if (detail.fatal) error();
        });
        streamPlayer.loadSource(source.stream);
        streamPlayer.attachMedia(video);
      })
      .catch(error);
  }

  function openWatch(key, button) {
    var source = videos[key];
    watch.classList.toggle("watch-live", Boolean(source.stream));
    stopVideo();
    adhan.pause();
    recitation.pause();
    write("watch-channel-title", source.title);
    var youtube = source.id
      ? "https://www.youtube.com/watch?v=" + source.id
      : "https://www.youtube.com/channel/" + source.channel + "/live";
    byId("watch-primary").hidden = !source.page;
    if (source.page) byId("watch-primary").href = source.page;
    var youtubeLink = byId("watch-alternate");
    youtubeLink.href = youtube;
    youtubeLink.textContent = source.channel ? "Watch on YouTube in HD" : "Watch on YouTube";
    openDrawer(watch, button, source.channel ? youtubeLink : byId("close-watch"));
    if (source.stream) {
      startBroadcast(source);
    } else if (source.external || !/^https?:$/.test(location.protocol)) {
      write("watch-status", "Watch this recording on YouTube.");
    } else {
      var frame = document.createElement("iframe");
      frame.title = source.title;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allowFullscreen = true;
      frame.allow = "autoplay; fullscreen; encrypted-media";
      frame.src =
        "https://www.youtube-nocookie.com/embed/" +
        source.id +
        "?autoplay=1&playsinline=1";
      videoHost.appendChild(frame);
      videoHost.hidden = false;
      write("watch-status", "Ahmad Al Nufais · YouTube");
    }
  }
  ["watch-primary", "watch-alternate"].forEach(function (id) {
    var link = byId(id);
    link.addEventListener("click", function (event) {
      var platform = window.tizen;
      var applications = platform && platform.application;
      if (!applications) return;
      event.preventDefault();
      var action = "http://tizen.org/appcontrol/operation/view";
      function failed() { write("watch-status", "The channel couldn’t open on this TV."); }
      try {
        applications.launchAppControl(new platform.ApplicationControl(action, link.href), null, function () {
          stopVideo();
        }, failed);
      } catch (_) { failed(); }
    });
  });
  byId("close-watch").onclick = function () {
    closeDrawer(watch);
  };
  Object.keys(videos).forEach(function (key) {
    byId(key).onclick = function () {
      openWatch(key, this);
    };
  });

  // The original single-reciter release saved Nufais under the unqualified
  // keys. Continue to use those keys for his corresponding recordings only.
  function progressKey(reciter, key) {
    return "prayer-room-" + (reciter.id === "ahmad-nufais" ? "" : reciter.id + "-") + key;
  }

  function selectReciter(next, announce) {
    artist = next;
    var home = byId("home-listen");
    home.querySelector("strong").textContent = artist.title;
    home.querySelector(".channel-ar").textContent = artist.arabic;
    home.style.setProperty("--reciter-cover", 'url("' + artist.homeCover + '")');
    var available = tracks.filter(function (track) {
      return artist.surahs.includes(String(Number(track.path.slice(0, 3))));
    }).slice(0, 4);
    tracks.forEach(function (track) {
      trackButtons[track.path].hidden = !available.includes(track);
    });
    if (announce) {
      store("prayer-room-reciter", artist.id);
      byId("reciter-status").textContent = artist.title + " selected";
    }
    showResume();
    if (surahLibrary) surahLibrary.refresh();
    refreshFavorite();
    document.dispatchEvent(new CustomEvent("prayer-room-reciter", {detail: artist}));
  }
  // The listening screen shares the same selected artist without an extra
  // catalog request, including when browser storage is unavailable.
  document.addEventListener("prayer-room-artist-ready", function () {
    document.dispatchEvent(new CustomEvent("prayer-room-reciter", {detail: artist}));
  });
  var reciterPageSize = 8;
  var reciterGroup = artist.group;
  var reciterPage = 0;
  var reciterGroupButtons = reciterPicker.querySelectorAll("[data-reciter-group]");
  var reciterOptions = byId("reciter-options");
  var prevReciters = byId("reciter-prev");
  var nextReciters = byId("reciter-next");

  function renderReciters() {
    var entries = reciters.filter(function (entry) { return entry.group === reciterGroup; });
    var pages = Math.ceil(entries.length / reciterPageSize);
    var start = reciterPage * reciterPageSize;
    Array.prototype.forEach.call(reciterGroupButtons, function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.reciterGroup === reciterGroup));
    });
    reciterOptions.textContent = "";
    entries.slice(start, start + reciterPageSize).forEach(function (entry) {
      var button = document.createElement("button");
      var name = document.createElement("strong");
      var nameArabic = document.createElement("span");
      button.type = "button";
      button.className = "reciter-choice";
      button.setAttribute("aria-pressed", String(entry === artist));
      name.textContent = entry.title;
      nameArabic.textContent = entry.arabic;
      nameArabic.lang = "ar";
      nameArabic.dir = "rtl";
      if (entry.portrait) {
        var photo = document.createElement("img");
        photo.src = entry.portrait;
        photo.alt = "";
        photo.width = 52;
        photo.height = 52;
        photo.decoding = "async";
        photo.className = "reciter-avatar";
        button.classList.add("has-portrait");
        button.appendChild(photo);
      }
      button.append(name, nameArabic);
      button.onclick = function () {
        selectReciter(entry, true);
        closeDrawer(reciterPicker);
      };
      reciterOptions.appendChild(button);
    });
    byId("reciter-pages").hidden = pages <= 1;
    write("reciter-page", String(reciterPage + 1) + " / " + pages);
    prevReciters.disabled = reciterPage === 0;
    nextReciters.disabled = reciterPage >= pages - 1;
  }

  Array.prototype.forEach.call(reciterGroupButtons, function (button) {
    button.onclick = function () {
      reciterGroup = button.dataset.reciterGroup;
      reciterPage = 0;
      renderReciters();
    };
  });
  prevReciters.onclick = function () {
    reciterPage--;
    renderReciters();
    if (prevReciters.disabled) nextReciters.focus();
  };
  nextReciters.onclick = function () {
    reciterPage++;
    renderReciters();
    if (nextReciters.disabled) prevReciters.focus();
  };
  function openReciters(trigger) {
    reciterGroup = artist.group;
    reciterPage = Math.floor(reciters.filter(function (entry) { return entry.group === reciterGroup; }).indexOf(artist) / reciterPageSize);
    renderReciters();
    openDrawer(reciterPicker, trigger, reciterOptions.querySelector('[aria-pressed="true"]') || reciterOptions.firstElementChild);
  }
  byId("change-reciter").onclick = function () { openReciters(this); };
  document.addEventListener("prayer-room-open-reciters", function (event) {
    openReciters(event.detail.trigger);
  });
  byId("close-reciters").onclick = function () { closeDrawer(reciterPicker); };

  function trackByPath(path, reciter) {
    return window.prayerRoomSurahsFor(reciter.id).find(function (track) { return track.path === path; });
  }
  function showResume() {
    var item = trackByPath(store(progressKey(artist, "last-track")), artist);
    var first = tracks.find(function (track) { return !trackButtons[track.path].hidden; });
    first = first || window.prayerRoomSurahsFor(artist.id)[0];
    var heroPlay = byId("hero-play");
    heroPlay.disabled = !first;
    write("hero-play-label", item ? "Continue listening" : "Play");
    heroPlay.onclick = item || first ? function () { chooseTrack(item || first, this); } : null;
  }
  function rememberTrack() {
    var position = Math.floor(recitation.currentTime);
    if (!selectedTrack || !isFinite(position) || position < 3 || recitation.ended) return;
    if (position !== lastSavedPosition) {
      store(progressKey(trackArtist, "position-" + selectedTrack.path), position);
      store(progressKey(trackArtist, "last-track"), selectedTrack.path);
      lastSavedPosition = position;
      showResume();
    }
  }
  var favoriteButton = byId("favorite-reciter");
  function refreshFavorite() {
    var saved = store("prayer-room-favorite-reciter") === artist.id;
    favoriteButton.setAttribute("aria-pressed", String(saved));
    favoriteButton.setAttribute("aria-label", (saved ? "Remove " : "Favorite ") + artist.title);
  }
  favoriteButton.onclick = function () {
    var saved = this.getAttribute("aria-pressed") === "true";
    store("prayer-room-favorite-reciter", saved ? "" : artist.id);
    refreshFavorite();
  };

  var recent = [];
  try {
    var savedRecent = JSON.parse(store("prayer-room-recent"));
    if (Array.isArray(savedRecent)) recent = savedRecent.filter(function (item) {
      return item && typeof item.reciter === "string" && typeof item.path === "string";
    }).slice(0, 6);
  } catch (_) { /* A corrupt list can be rebuilt by playing a recording. */ }

  function renderRecent() {
    var list = byId("recent-tracks");
    list.textContent = "";
    recent.forEach(function (entry) {
      var reciter = reciters.find(function (item) { return item.id === entry.reciter; });
      var track = reciter && trackByPath(entry.path, reciter);
      if (!track) return;
      var button = document.createElement("button");
      var title = document.createElement("strong");
      var credit = document.createElement("span");
      button.className = "recent-track";
      button.type = "button";
      title.textContent = track.name;
      credit.textContent = reciter.title;
      button.append(title, credit);
      button.onclick = function () { chooseTrack(track, button, byId("all-surahs"), reciter); };
      list.appendChild(button);
    });
    byId("recent-shelf").hidden = !list.children.length;
  }
  function recordRecent() {
    var first = recent[0];
    if (first && first.reciter === trackArtist.id && first.path === selectedTrack.path) return;
    recent = recent.filter(function (item) {
      return item.reciter !== trackArtist.id || item.path !== selectedTrack.path;
    });
    recent.unshift({ reciter: trackArtist.id, path: selectedTrack.path });
    recent = recent.slice(0, 6);
    store("prayer-room-recent", JSON.stringify(recent));
    renderRecent();
  }
  function loadTrack(track, reciter, resume) {
    rememberTrack();
    trackArtist = reciter;
    selectedTrack = track;
    pendingPosition = resume ? Number(store(progressKey(reciter, "position-" + track.path))) || 0 : 0;
    lastSavedPosition = -1;
    lastPlaybackPosition = pendingPosition;
    write("track-title", track.name);
    write("track-arabic", track.arabic);
    document.querySelector(".record-by").textContent = trackArtist.title;
    document.querySelector(".record-reciter").textContent = trackArtist.arabic;
    write("mini-title", track.name);
    write("mini-arabic", track.arabic);
    write("ambient-recitation", track.name + " · " + reciter.title);
    miniPlayer.style.setProperty("--mini-cover", 'url("' + (reciter.portrait || reciter.homeCover) + '")');
    if (reciter.portrait) {
      player.dataset.portrait = reciter.id;
      player.style.setProperty("--player-portrait", 'url("' + reciter.portrait + '")');
    } else {
      delete player.dataset.portrait;
      player.style.removeProperty("--player-portrait");
    }
    player.dataset.palette = reciter.group;
    miniOpen.setAttribute("aria-label", "Open Now Playing, " + track.name + ", " + trackArtist.title);
    if (navigator.mediaSession && typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({ title: track.name, artist: trackArtist.title, album: "Qur’an recitation" });
    }
    recitation.src = trackArtist.audioRoot + track.path;
    document.dispatchEvent(new CustomEvent("prayer-room-track", { detail: track }));
    renderQueue();
    startTrack();
  }
  function chooseTrack(track, trigger, backup, reciter) {
    reciter = reciter || artist;
    openDrawer(player, trigger, playerToggle, backup);
    if (selectedTrack && track.path === selectedTrack.path && reciter === trackArtist && !recitation.ended) {
      if (recitation.paused || recitation.error) startTrack();
    } else loadTrack(track, reciter, true);
  }
  recitation.addEventListener("loadedmetadata", function () {
    if (!selectedTrack || !recitation.currentSrc.endsWith("/" + selectedTrack.path)) return;
    if (pendingPosition > 0 && pendingPosition < recitation.duration - 2)
      recitation.currentTime = pendingPosition;
    pendingPosition = 0;
  });

  function queueTracks() {
    return window.prayerRoomSurahsFor(trackArtist.id);
  }
  function adjacentTrack(offset, wrap) {
    if (!selectedTrack) return;
    var ordered = queueTracks();
    var index = ordered.findIndex(function (track) { return track.path === selectedTrack.path; }) + offset;
    if (wrap) index = (index + ordered.length) % ordered.length;
    return ordered[index];
  }
  function stepTrack(offset) {
    var next = adjacentTrack(offset, preferences.get("repeat") === "all");
    if (next) loadTrack(next, trackArtist, false);
  }
  function renderQueue() {
    if (!selectedTrack) return;
    var ordered = queueTracks();
    var index = ordered.findIndex(function (track) { return track.path === selectedTrack.path; });
    var upcoming = ordered.slice(index + 1, index + 13);
    var list = byId("queue-list");
    write("queue-reciter", trackArtist.title);
    list.textContent = "";
    upcoming.forEach(function (track) {
      var item = document.createElement("li");
      var button = document.createElement("button");
      var name = document.createElement("strong");
      var arabic = document.createElement("span");
      button.type = "button";
      name.textContent = track.name;
      arabic.textContent = track.arabic;
      arabic.lang = "ar";
      arabic.dir = "rtl";
      button.append(name, arabic);
      button.onclick = function () {
        closeDrawer(queue);
        loadTrack(track, trackArtist, false);
      };
      item.appendChild(button);
      list.appendChild(item);
    });
    byId("queue-end").hidden = Boolean(upcoming.length);
    byId("previous-track").disabled = !adjacentTrack(-1, preferences.get("repeat") === "all");
    byId("next-track").disabled = !adjacentTrack(1, preferences.get("repeat") === "all");
    byId("mini-next").disabled = byId("next-track").disabled;
  }
  byId("player-queue").onclick = function () {
    renderQueue();
    openDrawer(queue, this, byId("close-queue"));
  };
  byId("close-queue").onclick = function () { closeDrawer(queue); };
  byId("previous-track").onclick = function () { stepTrack(-1); };
  byId("next-track").onclick = function () { stepTrack(1); };

  var repeatModes = ["off", "one", "all"];
  var repeatButton = byId("player-repeat");
  function renderRepeat() {
    var mode = preferences.get("repeat");
    repeatButton.textContent = { off: "Repeat off", one: "Repeat surah", all: "Repeat all" }[mode];
    repeatButton.setAttribute("aria-pressed", String(mode !== "off"));
  }
  repeatButton.onclick = function () {
    var position = repeatModes.indexOf(preferences.get("repeat"));
    preferences.set("repeat", repeatModes[(position + 1) % repeatModes.length]);
  };
  document.addEventListener("prayer-room-preferences", function (event) {
    if (event.detail.key !== "repeat") return;
    renderRepeat();
    if (queue.hidden) renderQueue();
  });
  var sleepMinutes = 0;
  var sleepTimer;
  byId("sleep-timer").onclick = function () {
    var options = [0, 15, 30, 60];
    sleepMinutes = options[(options.indexOf(sleepMinutes) + 1) % options.length];
    clearTimeout(sleepTimer);
    write("sleep-timer", sleepMinutes ? "Sleep in " + sleepMinutes + " min" : "Sleep timer");
    if (sleepMinutes) {
      sleepTimer = setTimeout(function () {
        sleepMinutes = 0;
        write("sleep-timer", "Sleep timer");
        trackRequest++;
        recitation.pause();
        setTrackStatus("");
      }, sleepMinutes * 60000);
    }
  };
  var surahLibrary = window.createPrayerRoomSurahLibrary({
    showDialog: openDrawer, closeDialog: closeDrawer,
    getArtist: function () { return artist; },
    play: function (track) {
      closeDrawer(surahLibrary.drawer);
      chooseTrack(track, byId("all-surahs"));
    },
  });
  byId("all-surahs").onclick = function () { surahLibrary.open(this); };

  function audioState() {
    var paused = recitation.paused || Boolean(recitation.error);
    var label = paused ? "Play" : "Pause";
    var state = paused ? "play" : "pause";
    playerToggle.setAttribute("aria-label", label);
    playerToggle.dataset.state = state;
    miniToggle.setAttribute("aria-label", label + " recitation");
    miniToggle.dataset.state = state;
    miniPlayer.hidden = !selectedTrack || Boolean(drawers.length);
    byId("ambient-recitation").hidden = !selectedTrack || paused;
    document.body.classList.toggle("has-mini-player", !miniPlayer.hidden);
    if (navigator.mediaSession) {
      navigator.mediaSession.playbackState = selectedTrack && !recitation.ended ? (paused ? "paused" : "playing") : "none";
    }
  }
  var progress = byId("progress");
  function timestamp(seconds) {
    var rounded = Math.max(0, Math.floor(seconds));
    return Math.floor(rounded / 60) + ":" + ("0" + (rounded % 60)).slice(-2);
  }
  function updateProgress() {
    var duration = recitation.duration;
    var position = recitation.currentTime || 0;
    if (player.hidden) return;
    var seekable = isFinite(duration) && duration >= 1;
    progress.disabled = !seekable;
    progress.max = seekable ? Math.ceil(duration) : 1;
    progress.value = Math.floor(position);
    progress.style.setProperty("--played", (seekable ? Math.min(100, 100 * position / duration) : 0) + "%");
    var elapsed = timestamp(position);
    if (byId("elapsed").textContent !== elapsed) write("elapsed", elapsed);
    var remaining = seekable ? "−" + timestamp(duration - position) : "—";
    if (byId("remaining").textContent !== remaining) write("remaining", remaining);
  }
  progress.addEventListener("input", function () {
    if (!progress.disabled) recitation.currentTime = Math.min(Number(progress.value), recitation.duration);
  });
  recitation.addEventListener("timeupdate", function () {
    if (recitation.readyState && !recitation.error) {
      lastPlaybackPosition = recitation.currentTime;
      if (lastPlaybackPosition - Math.max(0, lastSavedPosition) >= 10) rememberTrack();
    }
    updateProgress();
  });
  recitation.addEventListener("durationchange", updateProgress);
  recitation.addEventListener("emptied", updateProgress);
  function setTrackStatus(message, short) {
    write("track-status", message);
    if (selectedTrack) write("mini-title", selectedTrack.name + (short ? " · " + short : ""));
  }
  function startTrack() {
    var request = ++trackRequest;
    clearTimeout(trackBufferingTimer);
    adhan.pause();
    if (recitation.error) {
      pendingPosition = lastPlaybackPosition;
      recitation.load();
    }
    setTrackStatus("Loading audio…", "Loading");
    play(
      recitation,
      function () {
        if (request !== trackRequest) return;
        setTrackStatus("");
        audioState();
      },
      function () {
        if (request !== trackRequest) return;
        if (!recitation.error) setTrackStatus("Audio didn’t start. Select Play to retry.", "Select Play to retry");
        audioState();
      },
    );
  }
  recitation.addEventListener("waiting", function () {
    clearTimeout(trackBufferingTimer);
    trackBufferingTimer = setTimeout(function () {
      if (selectedTrack && !recitation.paused && !recitation.error &&
          recitation.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
        setTrackStatus("Buffering audio…", "Buffering");
      }
    }, 1100);
  });
  recitation.addEventListener("pause", function () {
    clearTimeout(trackBufferingTimer);
    if (!recitation.error && byId("track-status").textContent !== "Paused for adhan.") setTrackStatus("");
    audioState();
    rememberTrack();
  });
  recitation.addEventListener("playing", function () {
    clearTimeout(trackBufferingTimer);
    setTrackStatus("");
    audioState();
    if (selectedTrack) recordRecent();
  });
  recitation.addEventListener("ended", function () {
    if (selectedTrack) store(progressKey(trackArtist, "position-" + selectedTrack.path), 0);
    store(progressKey(trackArtist, "last-track"), "");
    showResume();
    var repeat = preferences.get("repeat");
    var next = adjacentTrack(1, repeat === "all");
    if (repeat === "one") {
      recitation.currentTime = 0;
      startTrack();
      return;
    }
    if (next && (preferences.get("autoplay") || repeat === "all")) {
      loadTrack(next, trackArtist, false);
      return;
    }
    setTrackStatus("Finished");
    audioState();
  });
  recitation.addEventListener("error", function () {
    if (!selectedTrack) return;
    clearTimeout(trackBufferingTimer);
    setTrackStatus("Audio was interrupted. Select Play to retry.", "Select Play to retry");
    audioState();
  });
  function toggleAudio() {
    if (!selectedTrack) return;
    if (recitation.paused || recitation.error) startTrack();
    else {
      trackRequest++;
      recitation.pause();
    }
  }
  playerToggle.onclick = toggleAudio;
  miniToggle.onclick = toggleAudio;
  miniOpen.onclick = function () {
    openDrawer(player, this, playerToggle, byId("nav-" + activeView));
  };
  byId("mini-next").onclick = function () { stepTrack(1); };
  byId("mini-close").onclick = function () {
    rememberTrack();
    trackRequest++;
    selectedTrack = null;
    clearTimeout(trackBufferingTimer);
    recitation.pause();
    recitation.removeAttribute("src");
    recitation.load();
    audioState();
    byId("nav-" + activeView).focus();
  };
  if (navigator.mediaSession) {
    try {
      navigator.mediaSession.setActionHandler("play", function () { if (selectedTrack && (recitation.paused || recitation.error)) startTrack(); });
      navigator.mediaSession.setActionHandler("pause", function () { recitation.pause(); });
      navigator.mediaSession.setActionHandler("previoustrack", function () { stepTrack(-1); });
      navigator.mediaSession.setActionHandler("nexttrack", function () { stepTrack(1); });
    } catch (_) {
      // A device may expose metadata without supporting media controls.
    }
  }
  byId("restart").onclick = function () {
    pendingPosition = 0;
    if (selectedTrack) store(progressKey(trackArtist, "position-" + selectedTrack.path), 0);
    if (recitation.readyState) recitation.currentTime = 0;
    startTrack();
  };
  byId("close-player").onclick = function () {
    closeDrawer(player);
  };
  function openSettings(trigger) {
    var first = byId("settings-general");
    if (first) first.click();
    openDrawer(settings, trigger, first || byId("arm-adhan"));
  }
  byId("settings").onclick = function () { openSettings(this); };
  byId("close-settings").onclick = function () {
    closeDrawer(settings);
  };
  byId("arm-adhan").onclick = function () {
    var request = ++enableRequest;
    if (armed || !adhan.paused) {
      adhan.pause();
      markArmed(false, "Scheduled sound is off.");
      return;
    }
    if (!adhan.getAttribute("src")) adhan.src = adhanSource;
    if (adhan.readyState) adhan.currentTime = 0;
    recitation.pause();
    write("adhan-status", "Starting the preview…");
    play(
      adhan,
      function () {
        if (request === enableRequest)
          markArmed(true, "Adhan enabled while this screen is open.");
      },
      function () {
        if (request === enableRequest)
          markArmed(false, "Sound is blocked or unavailable on this device.");
      },
    );
  };
  ["app-quran", "home-quran", "app-listen", "app-adhkar", "home-adhkar", "app-settings"].forEach(function (id) {
    var shortcut = byId(id);
    if (!shortcut) return;
    shortcut.onclick = function () {
      if (id === "app-settings") {
        openSettings(shortcut);
      } else if (id.endsWith("-quran")) {
        surahLibrary.open(shortcut);
      } else {
        setView("listen");
        if (id.endsWith("-adhkar")) byId("morning").focus();
        else byId("hero-play").focus();
      }
    };
  });
  byId("fullscreen").onclick = function () {
    var root = document.documentElement;
    var enter = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!enter) return;
    var result = enter.call(root);
    if (result && result.catch) result.catch(function () {});
  };
  if (
    !document.documentElement.requestFullscreen &&
    !document.documentElement.webkitRequestFullscreen
  )
    byId("fullscreen").hidden = true;

  tracks.forEach(function (track) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "tile";
    var arabic = document.createElement("span"),
      name = document.createElement("span");
    arabic.lang = "ar";
    arabic.dir = "rtl";
    arabic.className = "arabic";
    arabic.textContent = track.arabic;
    name.className = "english";
    name.textContent = track.name;
    var number = document.createElement("small");
    number.className = "surah-number";
    number.textContent = "Surah " + Number(track.path.slice(0, 3));
    button.appendChild(number);
    button.appendChild(arabic);
    button.appendChild(name);
    trackButtons[track.path] = button;
    button.onclick = function () {
      chooseTrack(track, button);
    };
    byId("library").appendChild(button);
  });

  selectReciter(artist, false);
  renderRepeat();
  renderRecent();
  audioState();

  function moveFocus(key, area) {
    var candidates = area.querySelectorAll(focusSelector);
    var current = document.activeElement;
    var rect = current.getBoundingClientRect();
    var x = (rect.left + rect.right) / 2,
      y = (rect.top + rect.bottom) / 2;
    var choice,
      distance = Infinity;
    for (var index = 0; index < candidates.length; index++) {
      var target = candidates[index];
      if (
        target === current ||
        target.disabled ||
        !target.getClientRects().length
      )
        continue;
      var box = target.getBoundingClientRect();
      var dx = (box.left + box.right) / 2 - x,
        dy = (box.top + box.bottom) / 2 - y;
      var horizontal = key === 37 || key === 39;
      var ahead = (horizontal ? dx : dy) * (key === 37 || key === 38 ? -1 : 1);
      var across = Math.abs(horizontal ? dy : dx);
      if (ahead < 8) continue;
      var inBeam = horizontal
        ? box.bottom > rect.top && box.top < rect.bottom
        : box.right > rect.left && box.left < rect.right;
      var score = (inBeam ? 0 : 10000) + ahead + across * 2.5;
      if (score < distance) {
        distance = score;
        choice = target;
      }
    }
    if (choice) choice.focus();
  }

  document.addEventListener("keydown", function (event) {
    var key = event.keyCode;
    var currentDrawer = drawers[drawers.length - 1];
    var drawer = currentDrawer && currentDrawer.drawer;
    var focused = document.activeElement;
    if (focused === progress && (key === 37 || key === 39)) {
      event.preventDefault();
      if (!progress.disabled && focused === progress) recitation.currentTime = Math.max(0,
        Math.min(recitation.currentTime + (key === 37 ? -5 : 5), recitation.duration));
      return;
    }
    if ((key === 27 || key === 10009) && drawer) {
      event.preventDefault();
      closeDrawer(drawer);
    } else if ((key === 27 || key === 10009) && activeView !== "home") {
      event.preventDefault();
      setView("home");
    } else if (key === 9 && drawer) {
      var controls = Array.prototype.filter.call(
        drawer.querySelectorAll(focusSelector),
        function (button) {
          return button.getClientRects().length && !button.disabled;
        },
      );
      if (controls.length) {
        var at = controls.indexOf(document.activeElement);
        event.preventDefault();
        controls[
          at === -1 ? (event.shiftKey ? controls.length - 1 : 0) :
            (at + (event.shiftKey ? -1 : 1) + controls.length) % controls.length
        ].focus();
      }
    } else if (key >= 37 && key <= 40) {
      event.preventDefault();
      if (focused === document.body) {
        var first = drawer ? Array.prototype.find.call(drawer.querySelectorAll(focusSelector), interactive) : byId("nav-" + activeView);
        if (first) first.focus();
      }
      else moveFocus(key, drawer || document);
    }
  });

  try {
    var saved = JSON.parse(store("prayer-room-schedule"));
    if (validSnapshot(saved, Date.now())) {
      snapshot = saved;
      publishedOffset = offsetFromSchedule(snapshot);
    }
  } catch (_) {
    /* A corrupt cache gets replaced by the next successful request. */
  }
  refresh();
  tick();
  setInterval(function () {
    if (!document.hidden) tick();
  }, 1000);
  setInterval(function () {
    if (!document.hidden) refresh();
  }, 300000);
  document.dispatchEvent(new Event("baytos-ready"));
  window.addEventListener("offline", function () {
    connected = false;
    renderSchedule(Date.now());
  });
  window.addEventListener("online", refresh);
  window.addEventListener("pagehide", rememberTrack);
  document.addEventListener("visibilitychange", function () {
    lastTick = Date.now();
    if (!document.hidden) {
      refresh();
      tick();
    } else {
      rememberTrack();
      if (!watch.hidden) closeDrawer(watch);
    }
  });
})();
