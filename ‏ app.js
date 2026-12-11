const records = [];

const voltageInput = document.getElementById("voltageInput");
const polesSelect = document.getElementById("polesSelect");
const efficiencyInput = document.getElementById("efficiencyInput");
const motionSelect = document.getElementById("motionSelect");
const calcBtn = document.getElementById("calcBtn");
const clearBtn = document.getElementById("clearBtn");

const bumpInValue = document.getElementById("bumpInValue");
const polesOutValue = document.getElementById("polesOutValue");
const polesContainer = document.getElementById("polesContainer");
const historyTableBody = document.getElementById("historyTableBody");

const flowMotion = document.getElementById("flowMotion");
const flowIn = document.getElementById("flowIn");
const flowOut = document.getElementById("flowOut");
const flowEach = document.getElementById("flowEach");

function calculateAndRender() {
  const bumpIn = Math.max(0, parseFloat(voltageInput.value) || 0);
  const polesCount = Math.max(1, parseInt(polesSelect.value, 10) || 4);
  const efficiency = Math.min(1, Math.max(0, parseFloat(efficiencyInput.value) || 0.85));
  const motion = motionSelect.value;

  const totalOut = +(bumpIn * efficiency).toFixed(2);
  const eachPole = +(totalOut / polesCount).toFixed(2);
  const now = new Date().toTimeString().slice(0, 8);

  bumpInValue.textContent = `${bumpIn.toFixed(2)} V`;
  polesOutValue.textContent = `${totalOut.toFixed(2)} V`;

  flowMotion.textContent = motion;
  flowIn.textContent = `${bumpIn.toFixed(2)} V`;
  flowOut.textContent = `${totalOut.toFixed(2)} V`;
  flowEach.textContent = `${eachPole.toFixed(2)} V`;

  polesContainer.innerHTML = "";
  for (let i = 1; i <= polesCount; i++) {
    const card = document.createElement("div");
    card.className = "pole-card";
    card.innerHTML = `
      <div class="pole-name">عمود نور #${i}</div>
      <div class="pole-volt">${eachPole.toFixed(2)} V</div>
      <div class="pole-note">${eachPole > 0 ? "واصلة طاقة" : "0.00 V"}</div>
    `;
    polesContainer.appendChild(card);
  }

  const details = Array.from(
    { length: polesCount },
    (_, idx) => `عمود${idx + 1}: ${eachPole.toFixed(2)}V`
  ).join(" | ");

  records.unshift({
    time: now,
    motion,
    bumpIn,
    totalOut,
    details
  });

  historyTableBody.innerHTML = records
    .map(
      (item) => `
      <tr>
        <td>${item.time}</td>
        <td>${item.motion}</td>
        <td>${item.bumpIn.toFixed(2)} V</td>
        <td>${item.totalOut.toFixed(2)} V</td>
        <td>${item.details}</td>
      </tr>
    `
    )
    .join("");
}

function clearHistory() {
  records.length = 0;
  historyTableBody.innerHTML = "";
}

calcBtn.addEventListener("click", calculateAndRender);
clearBtn.addEventListener("click", clearHistory);

calculateAndRender();
