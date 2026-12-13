const form = document.querySelector("#carbon-form");
const steps = [...form.querySelectorAll(".question-step")];
const route = document.querySelector("#route-fields");
const addLeg = document.querySelector("#add-leg");
const back = document.querySelector("#previous-question");
const next = document.querySelector("#continue-question");
const help = document.querySelector("#calculator-help");
const statusText = document.querySelector("#calculator-status");
const result = document.querySelector("#calculator-result");
const storageKey = "ardazonology-footprint-answers-v1";
const format = new Intl.NumberFormat("en");
const numberFields = new Set([...form.querySelectorAll('input[type="number"]')].map(input => input.name));
let question = steps[0];

function routeLegs() {
  return [...route.querySelectorAll(".route-leg")];
}

function addTransfer(mode = "", minutes = "") {
  const leg = routeLegs()[0].cloneNode(true);
  leg.querySelector("select").value = mode;
  leg.querySelector("input").value = minutes;
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove-leg";
  remove.textContent = "Remove transfer";
  remove.addEventListener("click", () => {
    leg.remove();
    addLeg.disabled = false;
    addLeg.focus();
    save();
  });
  leg.append(remove);
  addLeg.before(leg);
  addLeg.disabled = routeLegs().length >= 4;
  return leg;
}

function answers() {
  const fields = Object.fromEntries(steps.filter(step => step.dataset.step !== "route").map(step => {
    const name = step.dataset.step;
    return [name, form.elements[name].value];
  }));
  const legs = routeLegs().map(leg => ({
    mode: leg.querySelector("select").value,
    minutes: leg.querySelector("input").value,
  }));
  return { fields, legs, step: question.dataset.step };
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(answers()));
  } catch {
    // The form still retains its answers while this page stays open.
  }
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved) return;
    for (const [name, value] of Object.entries(saved.fields ?? {})) {
      const control = form.elements.namedItem(name);
      if (control && typeof value === "string") control.value = value;
    }
    const [first, ...transfers] = Array.isArray(saved.legs) ? saved.legs : [];
    if (first) {
      routeLegs()[0].querySelector("select").value = first.mode;
      routeLegs()[0].querySelector("input").value = first.minutes;
      transfers.slice(0, 3).forEach(leg => addTransfer(leg.mode, leg.minutes));
    }
    question = steps.find(step => step.dataset.step === saved.step) ?? steps[0];
  } catch {
    // An invalid or unavailable saved draft can be ignored.
  }
}

function applicableSteps() {
  return steps.filter(step => step.dataset.step !== "route" || form.elements.daysPerWeek.value !== "0");
}

function show(step, focus = true) {
  const visibleSteps = applicableSteps();
  question = visibleSteps.includes(step) ? step : steps[0];
  const index = visibleSteps.indexOf(question);
  steps.forEach(section => { section.hidden = section !== question; });
  form.hidden = false;
  result.hidden = true;
  back.disabled = index === 0;
  next.textContent = index === visibleSteps.length - 1 ? "See my result" : "Next";
  const progress = document.querySelector("#question-progress-bar");
  progress.max = visibleSteps.length;
  progress.value = index + 1;
  document.querySelector("#question-count").textContent =
    question.dataset.topic + " · Question " + (index + 1) + " of " + visibleSteps.length;
  statusText.textContent = "";
  if (focus) question.querySelector("h2").focus();
  save();
}

function firstInvalid(step) {
  return [...step.querySelectorAll("input, select")].find(control => !control.validity.valid);
}

addLeg.addEventListener("click", () => {
  addTransfer().querySelector("select").focus();
  save();
});
form.addEventListener("input", save);
back.addEventListener("click", () => {
  const visibleSteps = applicableSteps();
  show(visibleSteps[visibleSteps.indexOf(question) - 1]);
});
document.querySelector("#edit-answers").addEventListener("click", () => show(question));
document.querySelector("#restart-questionnaire").addEventListener("click", () => {
  form.reset();
  routeLegs().slice(1).forEach(leg => leg.remove());
  addLeg.disabled = false;
  help.hidden = true;
  show(steps[0]);
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const invalid = firstInvalid(question);
  if (invalid) {
    invalid.reportValidity();
    return;
  }

  const visibleSteps = applicableSteps();
  const following = visibleSteps[visibleSteps.indexOf(question) + 1];
  if (following) {
    show(following);
    return;
  }
  const unfinished = visibleSteps.find(step => firstInvalid(step));
  if (unfinished) {
    show(unfinished);
    firstInvalid(unfinished).reportValidity();
    return;
  }

  next.disabled = true;
  back.disabled = true;
  help.hidden = true;
  statusText.textContent = "Calculating…";
  const { fields, legs } = answers();
  const data = Object.fromEntries(Object.entries(fields).map(([name, value]) => [
    name, numberFields.has(name) || name === "foodWastePercent" ? Number(value) : value,
  ]));
  data.legs = data.daysPerWeek === 0 ? [] : legs.map(leg => ({
    mode: leg.mode, minutes: Number(leg.minutes),
  }));

  try {
    const response = await fetch("/api/carbon-footprint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error("The Python calculator did not respond.");
    }
    const estimate = await response.json();
    if (!response.ok) {
      statusText.textContent = estimate.error || "Check your answers and try again.";
      return;
    }
    document.querySelector("#annual-kg").textContent = format.format(estimate.annualKg);
    for (const field of result.querySelectorAll("[data-category]")) {
      const value = estimate.categories[field.dataset.category];
      field.textContent = value === null ? "Not estimated" : format.format(value) + " kg CO₂e";
    }
    form.hidden = true;
    result.hidden = false;
    document.querySelector("#result-heading").focus();
  } catch {
    help.hidden = false;
    statusText.textContent = "The calculator is unavailable. Start or restart the local Python server and try again.";
  } finally {
    next.disabled = false;
    back.disabled = false;
  }
});

if (location.protocol === "file:") {
  help.hidden = false;
} else {
  restore();
  show(question, false);
}
