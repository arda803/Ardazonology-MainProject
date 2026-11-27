const tipText = document.querySelector("#eco-tip-text");
const newTipButton = document.querySelector("#new-tip-button");

const waveText = document.querySelector(".wave-rainbow");
if (waveText) {
  const text = waveText.textContent;
  waveText.setAttribute("aria-label", text);
  waveText.replaceChildren(
    ...Array.from(text, (character, index) => {
      const letter = document.createElement("span");
      letter.textContent = character === " " ? "\u00a0" : character;
      letter.setAttribute("aria-hidden", "true");
      letter.style.setProperty("--i", index);
      letter.style.setProperty("--hue", `${(index * 24) % 360}deg`);
      return letter;
    })
  );
}

async function loadEcoTip() {
  tipText.textContent = "Getting a tip...";
  newTipButton.disabled = true;

  try {
    const response = await fetch("/api/tip");
    if (!response.ok) throw new Error("Tip service is unavailable");
    const data = await response.json();
    tipText.textContent = data.tip;
  } catch {
    tipText.textContent = "Start the Python server to get an eco tip.";
  } finally {
    newTipButton.disabled = false;
  }
}

newTipButton.addEventListener("click", loadEcoTip);
loadEcoTip();
