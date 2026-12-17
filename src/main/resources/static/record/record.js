import { formatElapsedTime } from "../common/utils.js";

let timerInterval;
let startTime, breakStartTime;
let totalBreakTime = 0;
let isOnBreak = false;
let workRecordId = null;

window.addEventListener("DOMContentLoaded", async () => {
  // サイドバー読み込み
  fetch("/common/sidebar.html")
    .then(res => res.text())
    .then(html => {
      document.getElementById("sidebar-container").innerHTML = html;
    });

  try {
    workRecordId = localStorage.getItem("recordId");
    const startTimeStr = localStorage.getItem("startTime");

    if (!workRecordId || !startTimeStr) {
      throw new Error("作業記録が見つかりません。最初からやり直してください。");
    }

    //ISO形式の文字列をDateに変換
    startTime = new Date(startTimeStr);

    if (isNaN(startTime.getTime())) {
      throw new Error("開始時刻の形式が不正です。");
    }

    console.log("取得された startTimeStr:", startTimeStr);
    console.log("Date変換結果:", startTime);

    updateElapsedTime();
    timerInterval = setInterval(updateElapsedTime, 1000);
  } catch (error) {
    alert("記録開始に失敗しました: " + error.message);
    window.location.href = "/index.html";
  }

  document.getElementById("break-button").addEventListener("click", toggleBreak);
  document.getElementById("end-button").addEventListener("click", endSession);
});

function updateElapsedTime() {
  const now = new Date();
  if (isOnBreak) {
    // 休憩中は作業時間を止め、これまでの休憩の合計に今回の休憩分を足して表示する
    document.getElementById("break-time").textContent =
      formatElapsedTime(totalBreakTime + (now - breakStartTime));
    return;
  }
  const elapsedMs = now - startTime - totalBreakTime;
  document.getElementById("elapsed-time").textContent = formatElapsedTime(elapsedMs);
}

function toggleBreak() {
  const now = new Date();

  if (!isOnBreak) {
    isOnBreak = true;
    breakStartTime = now;
  } else {
    isOnBreak = false;
    totalBreakTime += now - breakStartTime;
    breakStartTime = null;
  }
  renderStatus();
}

// 作業中／休憩中の表示を切り替える
function renderStatus() {
  document.body.classList.toggle("on-break", isOnBreak);
  document.getElementById("status-text").textContent = isOnBreak ? "休憩中" : "作業中";
  document.getElementById("break-button").textContent = isOnBreak ? "休憩終了" : "休憩開始";
  document.getElementById("break-info").hidden = !isOnBreak;
  document.getElementById("break-time").textContent = formatElapsedTime(totalBreakTime);
}

async function endSession() {
  const now = new Date();
  const memo = document.getElementById("memo").value;

  if (isOnBreak && breakStartTime) {
    totalBreakTime += now - breakStartTime;
    isOnBreak = false;
    breakStartTime = null;
  }

  // 休憩時間を除いた作業時間
  const totalMs = now - startTime - totalBreakTime;

  localStorage.setItem("memo", memo);
  localStorage.setItem("totalMs", totalMs.toString());
  localStorage.setItem("breakMs", totalBreakTime.toString());

  await new Promise(resolve => setTimeout(resolve, 50));
  window.location.href = "/complete/complete.html";
}