(() => {
  const entry = new URL("./index.html#q/0", document.currentScript.src).href;
  document.querySelector("[data-refresh-demo]")?.addEventListener("click", () => {
    try {
      localStorage.removeItem("hsk-learning-mode-v1");
      localStorage.removeItem("ai-chinese-hsk-part1-01");
    } catch { /* The demo can restart when local storage is unavailable. */ }
    if (location.href === entry) location.reload();
    else location.replace(entry);
  });
})();
