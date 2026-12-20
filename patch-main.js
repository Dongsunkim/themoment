import "./style-enhance.css";
import { Share } from "@apps-in-toss/web-framework";

const $ = (id) => document.getElementById(id);
const screens = {
  home: $("homeScreen"),
  game: $("gameScreen"),
  result: $("resultScreen"),
};

const stats = {
  best: Number(localStorage.getItem("chalna_best") || 0),
  plays: Number(localStorage.getItem("chalna_plays") || 0),
};

const TOTAL_ROUNDS = 20;
const ROUND_TIME_LIMIT = 10;
const SCORE_BANDS = [
  [0.05, 100],
  [0.10, 90],
  [0.15, 80],
  [0.20, 70],
  [0.25, 60],
  [0.30, 50],
  [0.40, 30],
  [0.50, 10],
];

let round = 0;
let totalScore = 0;
let combo = 0;
let rafId = 0;
let pointer = 0;
let direction = 1;
let speed = 0;
let running = false;
let target = { start: 0, width: 0 };
let roundScores = [];
let accuracies = [];
let frameTime = 0;
let remainingTime = ROUND_TIME_LIMIT;
let timerInterval = 0;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function showScreen(name) {
  Object.values(screens).forEach((screen) => screen.classList.add("hidden"));
  screens[name].classList.remove("hidden");
  document.body.classList.toggle("playing", name === "game");
}

function updateHome() {
  $("bestTop").textContent = stats.best.toLocaleString();
  $("bestHome").textContent = stats.best.toLocaleString();
  $("playsHome").textContent = stats.plays.toLocaleString();
  const modeLabel = document.querySelector(".stats-row .stat:last-child strong");
  if (modeLabel) modeLabel.textContent = `${TOTAL_ROUNDS} ROUND`;
}

function updateRoundDots() {
  const dots = $("roundDots");
  dots.innerHTML = Array.from({ length: TOTAL_ROUNDS }, (_, index) => {
    const state = index < round ? "done" : index === round ? "active" : "";
    return `<i class="${state}" aria-label="라운드 ${index + 1}"></i>`;
  }).join("");
}

function addScoreGuide() {
  if ($("scoreGuide")) return;
  const guide = document.createElement("p");
  guide.id = "scoreGuide";
  guide.className = "round-hint";
  guide.textContent = "움직이는 흰색 바늘이 목표 구간의 중앙선과 겹치는 순간 탭하세요. 중앙에 가까울수록 높은 점수!";
  $("gameScreen").querySelector(".game-center").appendChild(guide);
}

function ensureTimerDisplay() {
  if ($("gameTimer")) return;
  const timer = document.createElement("div");
  timer.id = "gameTimer";
  timer.className = "time-limit";
  timer.innerHTML = '<span class="time-icon">⏱</span><span class="time-copy">라운드 제한</span><strong id="timeRemaining">10</strong><span class="time-unit">초</span>';
  $("gameScreen").querySelector(".game-head").appendChild(timer);
}

function updateTimerDisplay() {
  const value = $("timeRemaining");
  const timer = $("gameTimer");
  if (value) value.textContent = String(remainingTime);
  if (timer) timer.classList.toggle("urgent", remainingTime <= 3);
}

function startGame() {
  cancelAnimationFrame(rafId);
  clearInterval(timerInterval);
  ensureTimerDisplay();
  remainingTime = ROUND_TIME_LIMIT;
  updateTimerDisplay();
  round = 0;
  totalScore = 0;
  combo = 0;
  roundScores = [];
  accuracies = [];
  showScreen("game");
  addScoreGuide();
  nextRound();
}

function nextRound() {
  if (round >= TOTAL_ROUNDS) {
    finishGame();
    return;
  }

  round += 1;
  $("roundNo").textContent = String(round).padStart(2, "0");
  $("scoreNow").textContent = totalScore.toLocaleString();
  $("combo").textContent = `COMBO ×${Math.max(1, combo)}`;
  $("roundScore").textContent = "—";
  $("instruction").textContent = "흰색 바늘이 중앙선에 겹치는 순간 탭!";
  updateTimerDisplay();
  $("gameTrack").classList.remove("perfect-hit");
  updateRoundDots();

  // 20단계에 걸쳐 목표 폭과 속도를 조금씩만 조정합니다.
  const width = 18 - (round - 1) * 0.42;
  const start = 8 + Math.random() * (84 - width);
  target = { start, width };
  $("targetZone").style.left = `${start}%`;
  $("targetZone").style.width = `${width}%`;

  pointer = Math.random() * 18;
  direction = 1;
  speed = 0.00045 + (round - 1) * 0.000035;
  frameTime = 0;
  running = true;
  clearInterval(timerInterval);
  remainingTime = ROUND_TIME_LIMIT;
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    remainingTime = Math.max(0, remainingTime - 1);
    updateTimerDisplay();
    if (remainingTime <= 0) {
      clearInterval(timerInterval);
      running = false;
      cancelAnimationFrame(rafId);
      combo = 0;
      totalScore += 0;
      roundScores.push(0);
      accuracies.push(0);
      $("scoreNow").textContent = totalScore.toLocaleString();
      $("roundScore").textContent = "0";
      $("combo").textContent = "COMBO ×1";
      $("instruction").textContent = "시간 초과! 이번 라운드는 0점";
      $("tapBtn").textContent = round === TOTAL_ROUNDS ? "최종 결과 보기" : "다음 라운드";
      $("tapBtn").disabled = false;
      $("tapBtn").style.opacity = "1";
    }
  }, 1000);

  $("tapBtn").disabled = false;
  $("tapBtn").textContent = "지금 탭!";
  $("tapBtn").style.opacity = "1";
  rafId = requestAnimationFrame(animate);
}

function animate(timestamp) {
  if (!running) return;
  if (!frameTime) frameTime = timestamp;
  const elapsed = Math.min(40, timestamp - frameTime);
  frameTime = timestamp;

  pointer += direction * speed * elapsed * 100;
  if (pointer >= 100) {
    pointer = 100;
    direction = -1;
  } else if (pointer <= 0) {
    pointer = 0;
    direction = 1;
  }

  $("needle").style.left = `${pointer}%`;
  rafId = requestAnimationFrame(animate);
}

function calculateBaseScore(normalizedError) {
  for (const [limit, points] of SCORE_BANDS) {
    if (normalizedError <= limit) return points;
  }
  return 0;
}

function registerTap() {
  if (!running) return;
  running = false;
  clearInterval(timerInterval);
  cancelAnimationFrame(rafId);

  $("tapBtn").disabled = true;
  $("tapBtn").style.opacity = "0.55";

  const center = target.start + target.width / 2;
  const error = Math.abs(pointer - center);
  const normalizedError = error / (target.width / 2);
  const baseScore = calculateBaseScore(normalizedError);

  // 50점 이상을 성공으로 간주하고, 콤보 보너스는 라운드당 최대 20점입니다.
  combo = baseScore >= 50 ? combo + 1 : 0;
  const comboBonus = baseScore > 0 ? Math.min(20, Math.max(0, combo - 1) * 2) : 0;
  const earned = baseScore + comboBonus;
  const accuracy = clamp(100 - Math.round(normalizedError * 100), 0, 100);

  totalScore += earned;
  roundScores.push(earned);
  accuracies.push(accuracy);

  $("scoreNow").textContent = totalScore.toLocaleString();
  $("roundScore").textContent = earned ? `+${earned.toLocaleString()}` : "0";
  $("instruction").textContent =
    baseScore === 100 ? "PERFECT! 정확히 중앙을 맞혔어요!" :
    baseScore >= 80 ? "GREAT!" :
    baseScore >= 50 ? "GOOD" :
    baseScore > 0 ? "CLOSE" : "MISS";
  $("combo").textContent = `COMBO ×${Math.max(1, combo)}`;

  $("gameTrack").classList.toggle("perfect-hit", baseScore === 100);
  $("hitFlash").classList.remove("show");
  $("hitFlash").offsetWidth;
  $("hitFlash").classList.add("show");

  $("tapBtn").textContent = round === TOTAL_ROUNDS ? "최종 결과 보기" : "다음 라운드";
  $("tapBtn").disabled = false;
  $("tapBtn").style.opacity = "1";
}

function finishGame() {
  clearInterval(timerInterval);
  running = false;
  stats.plays += 1;
  const isNewBest = totalScore > stats.best;
  if (isNewBest) stats.best = totalScore;

  localStorage.setItem("chalna_best", String(stats.best));
  localStorage.setItem("chalna_plays", String(stats.plays));
  updateHome();
  showScreen("result");

  $("finalScore").textContent = totalScore.toLocaleString();
  $("bestResult").textContent = stats.best.toLocaleString();
  $("playsResult").textContent = stats.plays.toLocaleString();
  $("accuracy").textContent =
    `${Math.round(accuracies.reduce((sum, value) => sum + value, 0) / TOTAL_ROUNDS)}%`;
  $("recordBadge").classList.toggle("hidden", !isNewBest);

  const average = totalScore / TOTAL_ROUNDS;
  $("resultTitle").textContent =
    average >= 100 ? "찰나를 지배했어요!" :
    average >= 75 ? "대단한 타이밍 감각이에요!" :
    average >= 50 ? "좋은 도전이었어요!" : "다시 도전해 보세요!";
  $("resultMessage").textContent =
    `20라운드 도전 · 라운드 평균 ${Math.round(average)}점 · 기본 만점 2,000점 + 콤보 보너스 최대 400점`;
}

async function shareResult() {
  const message = `[찰나] 20라운드에서 ${totalScore.toLocaleString()}점을 기록했어요! 내 기록에 도전해 보세요.`;
  try {
    await Share.sendMessage({ message });
    return;
  } catch (error) {
    console.info("Toss share unavailable; using browser share fallback.", error);
  }

  try {
    if (navigator.share) {
      await navigator.share({ title: "찰나 - 순간을 잡아라", text: message });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(message);
      $("shareBtn").textContent = "기록 문구가 복사됐어요 ✓";
    } else {
      window.prompt("친구에게 공유해 보세요", message);
    }
  } catch (error) {
    if (error?.name !== "AbortError") console.warn("Share unavailable", error);
  }
}

$("startBtn").addEventListener("click", startGame);
$("tapBtn").addEventListener("click", () => {
  if (running) registerTap();
  else nextRound();
});
$("againBtn").addEventListener("click", startGame);
$("shareBtn").addEventListener("click", shareResult);
$("homeBtn").addEventListener("click", () => {
  showScreen("home");
  updateHome();
});

updateHome();
