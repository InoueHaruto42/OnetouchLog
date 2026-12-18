// complete.js
import { completeWorkRecord, deleteWorkRecord } from "../common/api.js";
import { formatElapsedTime } from "../common/utils.js";

window.addEventListener("DOMContentLoaded", () => {
  // サイドバー読み込み
  fetch("/common/sidebar.html")
    .then(res => res.text())
    .then(html => {
      document.getElementById("sidebar-container").innerHTML = html;
    })
    .catch(err => console.error("サイドバー読み込み失敗:", err));

  // タスク一覧取得と name→id マップ作成
  const nameToIdMap = new Map();
  fetch("/record/tasks")
    .then(res => res.json())
    .then(taskList => {
      taskList.forEach(task => {
        if (task.name === "未設定") return;
        nameToIdMap.set(task.name, task.id);
      });
    })
    .catch(err => {
      console.error("タスクリストの取得に失敗:", err);
    });

  // 開始・終了時刻の表示
  const startTimeStr = localStorage.getItem("startTime");
  const totalMs = localStorage.getItem("totalMs");
  const start = startTimeStr ? new Date(startTimeStr) : null;
  const end = new Date();

  if (start) {
    document.getElementById("start-time").textContent = start.toTimeString().slice(0, 5);
  }
  document.getElementById("end-time").textContent = end.toTimeString().slice(0, 5);

  if (totalMs) {
    document.getElementById("duration").textContent = formatElapsedTime(Number(totalMs));
  }

  // 保存済みメモがあれば復元
  const savedMemo = localStorage.getItem("memo");
  if (savedMemo) {
    document.getElementById("memo").value = savedMemo;
  }

  // 必須項目（完了するときは全部入力が必要）
  const requiredFields = [
    { id: "taskName", label: "タスク名", message: "タスク名が入力されていません" },
    { id: "memo", label: "メモ", message: "メモが入力されていません" },
    { id: "evaluation", label: "評価", message: "評価が選択されていません" }
  ];
  const formMessage = document.getElementById("form-message");

  function setFieldError(field, message) {
    const input = document.getElementById(field.id);
    input.classList.toggle("is-invalid", Boolean(message));
    document.getElementById(`${field.id}-error`).textContent = message;
  }

  // 入力し直したら、その項目のエラーを消す
  requiredFields.forEach(field => {
    const input = document.getElementById(field.id);
    const eventName = input.tagName === "SELECT" ? "change" : "input";
    input.addEventListener(eventName, () => {
      if (input.value.trim() !== "") setFieldError(field, "");
    });
  });

  // 未入力の項目を調べ、各項目の下と送信ボタンの上に理由を表示する
  function validateRequiredFields() {
    const missing = requiredFields.filter(field => document.getElementById(field.id).value.trim() === "");
    requiredFields.forEach(field => setFieldError(field, missing.includes(field) ? field.message : ""));

    if (missing.length > 0) {
      formMessage.textContent = `未入力の項目があります：${missing.map(f => f.label).join("、")}`;
      document.getElementById(missing[0].id).focus();
      return false;
    }
    formMessage.textContent = "";
    return true;
  }

  // フォーム送信処理
  const form = document.getElementById("complete-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!validateRequiredFields()) {
      return;
    }

    const recordId = Number(localStorage.getItem("recordId"));
    if (!recordId) {
      formMessage.textContent = "開始した作業記録が見つからないため保存できません。ホームから作業を開始し直してください。";
      return;
    }

    const resolvedTaskName = document.getElementById("taskName").value.trim();
    const memoValue = document.getElementById("memo").value.trim();
    const evaluationRaw = document.getElementById("evaluation").value;

    const payload = {
      id: recordId,
      endTime: end.toISOString(),
      duration: Math.floor(Number(localStorage.getItem("totalMs")) / 1000),
      breakDuration: Math.floor(Number(localStorage.getItem("breakMs")) / 1000),
      memo: memoValue,
      taskName: resolvedTaskName
    };

    // 評価（空でなければNumber型で追加）
    if (evaluationRaw !== "") {
      payload.evaluation = Number(evaluationRaw);
    }

    // taskId または taskName をセット
    if (nameToIdMap.has(resolvedTaskName)) {
      payload.taskId = nameToIdMap.get(resolvedTaskName);
    } else {
      payload.taskName = resolvedTaskName;
    }

    console.log("送信ペイロード:", payload);

    try {
      await completeWorkRecord(payload);
      alert("作業記録を保存しました！");
      localStorage.clear();
      window.location.href = "/index.html";
    } catch (err) {
      console.error("保存エラー:", err);
      formMessage.textContent = `保存できませんでした。\n${err.message}`;
    }
  });

  // 保存せずに削除
  document.getElementById("discard-button").addEventListener("click", async () => {
    if (!confirm("この作業記録を保存せずに削除します。よろしいですか？")) {
      return;
    }

    const recordId = Number(localStorage.getItem("recordId"));
    try {
      // 開始時に作られた記録が残らないようにサーバー側からも消す
      if (recordId) {
        await deleteWorkRecord(recordId);
      }
      localStorage.clear();
      window.location.href = "/index.html";
    } catch (err) {
      console.error("削除エラー:", err);
      alert("削除に失敗しました：" + err.message);
    }
  });
});
