// shows the current time in Sri Lanka in the hero badge
  function sriLankaTime() {
    const el = document.getElementById("lk-time");
    if (!el) return;
    const t = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Colombo",
    }).format(new Date());
    el.textContent = `It's ${t} in Sri Lanka right now`;
  }
  document.addEventListener("astro:page-load", sriLankaTime);
  setInterval(sriLankaTime, 30000);
  sriLankaTime();
