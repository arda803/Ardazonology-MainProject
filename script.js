const tipText = document.querySelector("#eco-tip-text");
const newTipButton = document.querySelector("#new-tip-button");

const ecoTips = [
  "Take a reusable water bottle with you to avoid single-use plastic.",
  "Turn off lights when you leave a room to save electricity.",
  "Try walking, cycling, or taking public transport for a short trip.",
  "Use a reusable bag when you go shopping.",
  "Save water by turning off the tap while brushing your teeth.",
];
let currentTipIndex = -1;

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

function showEcoTip() {
  let nextTipIndex = Math.floor(Math.random() * ecoTips.length);
  if (ecoTips.length > 1 && nextTipIndex === currentTipIndex) {
    nextTipIndex = (nextTipIndex + 1) % ecoTips.length;
  }

  currentTipIndex = nextTipIndex;
  tipText.textContent = ecoTips[currentTipIndex];
}

newTipButton.addEventListener("click", showEcoTip);
showEcoTip();
