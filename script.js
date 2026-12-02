const tipText = document.querySelector("#eco-tip-text");
const newTipButton = document.querySelector("#new-tip-button");

const ecoTips = [
  "Take a reusable water bottle with you to avoid single-use plastic.",
  "Turn off lights when you leave a room to save electricity.",
  "Try walking, cycling, or taking public transport for a short trip.",
  "Use a reusable bag when you go shopping.",
  "Save water by turning off the tap while brushing your teeth.",
  "Compost your food scraps to reduce waste and create nutrient-rich soil.",
  "Plant native plants in your garden to support local wildlife.",
  "Use energy-efficient light bulbs to reduce energy consumption.",
  "Buy second-hand items or donate items you no longer need.",
  "Support local farmers and buy seasonal produce to reduce your carbon footprint.",
  "Reduce meat consumption and try plant-based meals to lower your environmental impact.",
  "Use a clothesline or drying rack instead of a dryer to save energy.",
  "Educate yourself and others about environmental issues and sustainable practices.",
  "Participate in local clean-up events to help keep your community clean.",
  "Advocate for policies that protect the environment and promote sustainability.",
  "Use natural cleaning products instead of harsh chemicals to reduce pollution.",
  "Install a rain barrel to collect rainwater for your garden.",
  "Use a programmable thermostat to optimize heating and cooling in your home.",
  "Choose products with minimal packaging to reduce waste.",
  "Support renewable energy sources by choosing green energy providers."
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

if (tipText && newTipButton) {
  newTipButton.addEventListener("click", showEcoTip);
  showEcoTip();
}

document.querySelectorAll(".theme-toggle").forEach((themeButton) => {
  const savedTheme = localStorage.getItem("theme");
  document.body.classList.toggle("dark-mode", savedTheme === "dark");
  themeButton.textContent = savedTheme === "dark" ? "Light mode" : "Dark mode";

  themeButton.addEventListener("click", () => {
    const isDarkMode = document.body.classList.toggle("dark-mode");
    localStorage.setItem("theme", isDarkMode ? "dark" : "light");
    document.querySelectorAll(".theme-toggle").forEach((button) => {
      button.textContent = isDarkMode ? "Light mode" : "Dark mode";
    });
  });
});

const topButton = document.querySelector(".back-to-top");
if (topButton) {
  const updateTopButton = () => {
    topButton.hidden = window.scrollY < 300;
  };
  window.addEventListener("scroll", updateTopButton);
  updateTopButton();
  topButton.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
