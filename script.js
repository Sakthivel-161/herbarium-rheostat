const dial = document.getElementById("rheostat-dial");
const valueLabel = document.getElementById("rheostat-value");
const specimenStatus = document.querySelector(".specimen__status");

function getStatusMessage(value) {
  if (value < 30) {
    return "Low intensity — cool, shaded herbarium preservation.";
  }
  if (value <= 70) {
    return "Balanced environment — ready for specimens.";
  }
  return "High intensity — warm, bright drying conditions.";
}

function updateRheostat() {
  const value = Number(dial.value);
  valueLabel.textContent = value;
  specimenStatus.textContent = getStatusMessage(value);
}

dial.addEventListener("input", updateRheostat);
updateRheostat();
