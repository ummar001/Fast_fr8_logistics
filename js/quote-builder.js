/* WhatsApp quote builder (2026-12).
   Builds a filled-in WhatsApp message from 5 quick fields and fires a GA4
   quote_builder_submit event. No libraries. Markup: form[data-quote-builder]. */
(function () {
  "use strict";

  var WA_NUMBER = "447564029283";

  function val(form, name) {
    var el = form.elements[name];
    if (!el) return "";
    return String(el.value || "").trim();
  }

  function init(form) {
    var errorEl = form.querySelector(".quote-builder__error");
    var doneEl = form.querySelector(".quote-builder__done");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (errorEl) errorEl.hidden = true;
      if (doneEl) doneEl.hidden = true;

      if (!form.checkValidity()) {
        if (errorEl) {
          errorEl.textContent = "Please add the pickup location and choose how urgent it is.";
          errorEl.hidden = false;
        }
        form.reportValidity();
        return;
      }

      var pickup = val(form, "pickup");
      var dropoff = val(form, "dropoff");
      var vehicle = val(form, "vehicle");
      var rolls = val(form, "rolls");
      var urgency = val(form, "urgency");

      var urgencyText = { now: "Now", today: "Today", planned: "Planned (date to agree)" }[urgency] || urgency;
      var rollsText = { yes: "Yes", no: "No", not_sure: "Not sure" }[rolls] || "Not sure";

      var lines = [
        "Hi Fast FR8, I'd like a quote.",
        "",
        "Pickup: " + pickup,
        "Drop-off: " + (dropoff || "Not given"),
        "Vehicle: " + (vehicle || "Not given"),
        "Does it roll/steer? " + rollsText,
        "When: " + urgencyText,
        "",
        "I'll send photos next."
      ];
      var url = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));

      if (typeof window.gtag === "function") {
        window.gtag("event", "quote_builder_submit", {
          area: form.getAttribute("data-area") || "none",
          page_type: form.getAttribute("data-page-type") || "unknown",
          urgency: urgency,
          event_category: "Contact",
          event_label: "Quote Builder"
        });
      }

      var win = window.open(url, "_blank");
      if (win) {
        try { win.opener = null; } catch (err) { /* ignore */ }
      } else {
        window.location.href = url;
      }

      if (doneEl) {
        doneEl.textContent = "WhatsApp should now be open with your details filled in. Press send, then send us a few photos of the vehicle.";
        doneEl.hidden = false;
      }
    });
  }

  function start() {
    var forms = document.querySelectorAll("form[data-quote-builder]");
    for (var i = 0; i < forms.length; i++) init(forms[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
