const DEFAULT_STUDY_TIME = 25 * 60;
const DEFAULT_BREAK_TIME = 5 * 60;
const MAX_CUSTOM_MINUTES = 24 * 60;
const RING_CIRCUMFERENCE = 2 * Math.PI * 126;

let studyTime = DEFAULT_STUDY_TIME;
let breakTime = DEFAULT_BREAK_TIME;
let timeLeft = studyTime;
let isRunning = false;
let endTime = null;
let animationFrame = null;
let mode = "study";
let toastTimeout = null;

const display = document.getElementById("timeDisplay");
const progress = document.getElementById("progress");
const alarm = document.getElementById("alarm");
const sessions = document.getElementById("sessions");
const themeBtn = document.getElementById("themeToggle");
const status = document.getElementById("timerStatus");
const statusText = document.getElementById("statusText");
const modeLabel = document.getElementById("modeLabel");
const startButton = document.getElementById("start");
const pauseButton = document.getElementById("pause");
const customMinutes = document.getElementById("customMinutes");
const customMessage = document.getElementById("customMessage");
const completionToast = document.getElementById("completionToast");
const toastMessage = document.getElementById("toastMessage");

sessions.textContent = localStorage.getItem("sessions") || "0";
progress.style.strokeDasharray = String(RING_CIRCUMFERENCE);

function getModeDuration() {
  return mode === "study" ? studyTime : breakTime;
}

function updateDisplay(remaining = timeLeft) {
  const seconds = Math.max(0, Math.ceil(remaining));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  display.textContent = `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  display.setAttribute("aria-label", `${minutes} minutes ${remainder} seconds remaining`);
}

function updateProgress(remaining = timeLeft) {
  const total = getModeDuration();
  const elapsedFraction = total > 0 ? 1 - Math.max(0, remaining) / total : 1;
  progress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * elapsedFraction);
}

function setStatus(state) {
  const labels = {
    ready: "Ready",
    running: "Running",
    paused: "Paused"
  };
  status.dataset.state = state;
  statusText.textContent = labels[state];
  startButton.disabled = state === "running";
  pauseButton.disabled = state !== "running";
}

function renderTimer(remaining = timeLeft) {
  updateDisplay(remaining);
  updateProgress(remaining);
}

function stopAnimation() {
  if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }
}

function showCompletion(message) {
  toastMessage.textContent = message;
  completionToast.classList.add("visible");
  completionToast.setAttribute("aria-hidden", "false");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    completionToast.classList.remove("visible");
    completionToast.setAttribute("aria-hidden", "true");
  }, 4200);
}

function playAlarm() {
  alarm.currentTime = 0;
  const playback = alarm.play();
  if (playback) playback.catch(() => {});
}

function finishTimer() {
  stopAnimation();
  isRunning = false;
  endTime = null;
  timeLeft = 0;
  renderTimer();
  setStatus("ready");
  playAlarm();

  if (mode === "study") {
    const completed = Number(sessions.textContent) + 1;
    sessions.textContent = String(completed);
    localStorage.setItem("sessions", String(completed));
    showCompletion("Beautiful work. Your study session is complete!");
    switchMode("break");
  } else {
    showCompletion("Break time is over. Ready to focus again?");
    switchMode("study");
  }
}

function tick() {
  if (!isRunning || endTime === null) return;

  const remaining = Math.max(0, (endTime - Date.now()) / 1000);
  timeLeft = remaining;
  renderTimer(remaining);

  if (remaining <= 0) {
    finishTimer();
    return;
  }
  animationFrame = requestAnimationFrame(tick);
}

function startTimer() {
  if (isRunning) return;
  isRunning = true;
  endTime = Date.now() + timeLeft * 1000;
  setStatus("running");
  tick();
}

function pauseTimer() {
  if (!isRunning || endTime === null) return;
  timeLeft = Math.max(0, (endTime - Date.now()) / 1000);
  isRunning = false;
  endTime = null;
  stopAnimation();
  renderTimer();
  setStatus("paused");
}

function resetTimer() {
  isRunning = false;
  endTime = null;
  stopAnimation();
  timeLeft = getModeDuration();
  renderTimer();
  setStatus("ready");
}

function switchMode(nextMode) {
  isRunning = false;
  endTime = null;
  stopAnimation();
  mode = nextMode;
  timeLeft = getModeDuration();

  const studySelected = mode === "study";
  document.getElementById("studyBtn").classList.toggle("active", studySelected);
  document.getElementById("breakBtn").classList.toggle("active", !studySelected);
  document.getElementById("studyBtn").setAttribute("aria-pressed", String(studySelected));
  document.getElementById("breakBtn").setAttribute("aria-pressed", String(!studySelected));
  modeLabel.textContent = studySelected ? "STUDY SESSION" : "BREAK TIME";
  document.querySelector(".timer-caption").textContent = studySelected ? "Stay in your flow" : "Take a moment to recharge";
  customMessage.textContent = "Set a custom duration for the selected mode.";
  customMessage.className = "form-message";
  customMinutes.removeAttribute("aria-invalid");
  renderTimer();
  setStatus("ready");
}

function setCustomDuration(event) {
  event.preventDefault();
  const minutes = Number(customMinutes.value);

  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_CUSTOM_MINUTES) {
    customMessage.textContent = `Enter a whole number from 1 to ${MAX_CUSTOM_MINUTES} minutes.`;
    customMessage.className = "form-message error";
    customMinutes.setAttribute("aria-invalid", "true");
    customMinutes.focus();
    return;
  }

  isRunning = false;
  endTime = null;
  stopAnimation();
  timeLeft = minutes * 60;
  if (mode === "study") studyTime = timeLeft;
  else breakTime = timeLeft;

  renderTimer();
  setStatus("ready");
  customMessage.textContent = `${minutes} minute${minutes === 1 ? "" : "s"} set for your ${mode} timer.`;
  customMessage.className = "form-message success";
  customMinutes.removeAttribute("aria-invalid");
}

function toggleTheme() {
  const isDark = document.body.classList.toggle("dark");
  localStorage.setItem("theme", isDark ? "dark" : "light");
  updateThemeButton(isDark);
}

function updateThemeButton(isDark) {
  themeBtn.setAttribute("aria-pressed", String(isDark));
  themeBtn.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  themeBtn.querySelector("span").textContent = isDark ? "Light theme" : "Dark theme";
}

function updateTimerWhenVisible() {
  if (isRunning) {
    stopAnimation();
    tick();
  }
}

const savedTheme = localStorage.getItem("theme") === "dark";
document.body.classList.toggle("dark", savedTheme);
updateThemeButton(savedTheme);

startButton.addEventListener("click", startTimer);
pauseButton.addEventListener("click", pauseTimer);
document.getElementById("reset").addEventListener("click", resetTimer);
document.getElementById("studyBtn").addEventListener("click", () => switchMode("study"));
document.getElementById("breakBtn").addEventListener("click", () => switchMode("break"));
document.getElementById("customForm").addEventListener("submit", setCustomDuration);
customMinutes.addEventListener("input", () => {
  customMinutes.removeAttribute("aria-invalid");
  customMessage.textContent = "Set a custom duration for the selected mode.";
  customMessage.className = "form-message";
});
themeBtn.addEventListener("click", toggleTheme);
document.addEventListener("visibilitychange", updateTimerWhenVisible);

renderTimer();
setStatus("ready");
