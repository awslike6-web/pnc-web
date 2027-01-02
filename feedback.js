// 수정 제안: 항목마다 둔 버튼 → 입력 창 → Worker(pnc-feedback) → 디스코드 의견 채널
(() => {
  const ENDPOINT = "https://pnc-feedback.awslike6.workers.dev/";
  const dialog = document.getElementById("feedbackDialog"), form = document.getElementById("feedbackForm");
  const status = document.getElementById("feedbackStatus"), send = document.getElementById("feedbackSend");
  const titleOf = el => el.querySelector("h3, summary > span")?.firstChild?.textContent.trim() || "";

  function addButton(parent, target) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "feedback-btn";
    button.dataset.feedback = target;
    button.textContent = "수정 제안";
    parent.append(button);
  }

  // 가이드 카드에는 여기서 붙이고, 이벤트 카드는 app.js가 그릴 때 함께 만든다
  document.querySelectorAll("#view-guide .fold").forEach(fold => {
    const name = titleOf(fold);
    fold.querySelectorAll(".guide-card, .reward-card").forEach(card => addButton(card, `${name} > ${titleOf(card)}`));
  });
  addButton(document.querySelector("#guide-prince .fold-body"), titleOf(document.getElementById("guide-prince")));

  function open(target) {
    form.target.value = (target || `${document.querySelector(".bottom-nav a.active")?.textContent || "홈"} 화면`).slice(0, 100);
    document.getElementById("feedbackTarget").textContent = form.target.value;
    form.nickname.value = localStorage.getItem("pnc_nickname") || "";
    status.textContent = "";
    dialog.showModal();
    form.message.focus();
  }

  async function submit() {
    send.disabled = true;
    status.textContent = "보내는 중입니다.";
    try {
      const nickname = form.nickname.value.trim();
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: form.target.value, message: form.message.value, nickname }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await res.json();
      status.textContent = result.message;
      if (result.ok) {
        form.message.value = "";
        localStorage.setItem("pnc_nickname", nickname);
      }
    } catch {
      status.textContent = "보내지 못했습니다. 연결을 확인한 뒤 다시 눌러 주세요.";
    }
    send.disabled = false;
  }

  document.addEventListener("click", e => {
    const button = e.target.closest("[data-feedback]");
    if (button) open(button.dataset.feedback);
  });
  document.getElementById("feedbackClose").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", e => { e.preventDefault(); submit(); });
})();
