export const endings = [
  [
    "The signal",
    "She taps twice against the wood, then holds her finger there. You settle beside it. She knows it’s you.",
  ],
  [
    "Warmth",
    "You drink your mother’s blood until the hunger passes. “Emil?” she calls. You wait for someone to answer.",
  ],
  [
    "The morning train",
    "A whistle rises from the station. For the first time in seven years, you watch the train leave without you.",
  ],
];

// Remember each route independently so two open tabs can never overwrite one another.
export function endingProgress($) {
  const seen = new Set();
  const key = (i) => "emil.ending." + i;
  function draw() {
    const count = seen.size,
      total = endings.length;
    const status =
      count === 0
        ? "Three endings to discover"
        : count === total
          ? "All three endings discovered"
          : count + " of " + total + " endings discovered";
    for (const id of ["homeProgress", "pauseProgress", "endProgress"]) {
      const root = $(id);
      const label = document.createElement("div");
      label.className = "progressLabel fine";
      const marks = document.createElement("span");
      marks.className = "progressMarks";
      marks.setAttribute("aria-hidden", "true");
      const list = document.createElement("ol");
      for (const [i, [title]] of endings.entries()) {
        const mark = document.createElement("i"),
          entry = document.createElement("li");
        if (seen.has(i)) {
          mark.className = "found";
          entry.className = "found";
        }
        marks.append(mark);
        entry.textContent = seen.has(i) ? title : "Undiscovered";
        list.append(entry);
      }
      label.append(marks, status);
      root.replaceChildren(label);
      if (id !== "homeProgress" && count > 0) root.append(list);
      if (id === "endProgress" && count > 0 && count < total) {
        const invitation = document.createElement("div");
        invitation.className = "invitation";
        invitation.textContent =
          count === 1
            ? "Two alternate endings remain. Replay the final choice to find them."
            : "One alternate ending remains. Try a different final choice.";
        root.append(invitation);
      }
    }
  }
  function load() {
    try {
      endings.forEach((_, i) => {
        if (localStorage.getItem(key(i)) === "1") seen.add(i);
      });
    } catch {}
    draw();
  }
  load();
  window.addEventListener("storage", (e) => {
    if (e.key?.startsWith("emil.ending.")) load();
  });
  return {
    unlock(i) {
      seen.add(i);
      try {
        localStorage.setItem(key(i), "1");
      } catch {}
      draw();
    },
  };
}
