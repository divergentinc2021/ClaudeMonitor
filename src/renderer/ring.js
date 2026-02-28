const CIRCUMFERENCE = 2 * Math.PI * 52; // r=52 from SVG

function getColorForPercentage(pct) {
  if (pct >= 90) return 'var(--red)';
  if (pct >= 75) return 'var(--orange)';
  if (pct >= 50) return 'var(--yellow)';
  return 'var(--green)';
}

function getColorName(pct) {
  if (pct >= 90) return 'red';
  if (pct >= 75) return 'orange';
  if (pct >= 50) return 'yellow';
  return 'green';
}

function updateRing(usage) {
  const pct = usage.claudeCode.percentage;
  const offset = CIRCUMFERENCE - (pct / 100) * CIRCUMFERENCE;

  const ringFill = document.getElementById('ringFill');
  ringFill.style.strokeDashoffset = offset;
  ringFill.style.stroke = getColorForPercentage(pct);

  document.getElementById('ringCount').textContent = usage.claudeCode.used;
  document.getElementById('ringLabel').textContent = `/ ${usage.claudeCode.limit}`;

  const remaining = usage.claudeCode.limit - usage.claudeCode.used;
  document.getElementById('ringRemaining').textContent = `${remaining} remaining`;
}
