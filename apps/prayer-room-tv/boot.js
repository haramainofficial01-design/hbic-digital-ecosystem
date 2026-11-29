(function () {
  "use strict";

  var startup = document.getElementById("startup");
  var overlayStatus = startup.querySelector(".startup-loading");
  var room = document.querySelector(".room");
  var ready = false;

  startup.hidden = false;
  room.inert = true;
  window.requestAnimationFrame(function () { startup.classList.add("is-starting"); });
  document.addEventListener("baytos-ready", function () { ready = true; }, { once: true });
  document.addEventListener("DOMContentLoaded", function () {
    if (ready) {
      room.inert = false;
      overlayStatus.hidden = true;
      startup.classList.add("is-ready");
      var finish = function () { startup.hidden = true; };
      startup.addEventListener("transitionend", finish, { once: true });
      // Reduced motion and interrupted transitions do not emit transitionend.
      window.setTimeout(finish, 240);
      return;
    }

    overlayStatus.hidden = true;
    document.getElementById("startup-error").hidden = false;
    var retry = document.getElementById("startup-retry");
    retry.onclick = function () { window.location.reload(); };
    retry.focus();
  }, { once: true });
})();
