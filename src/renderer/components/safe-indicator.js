function updateSafeIndicator(safeToStart, codeData) {
  const badge = document.getElementById('safeBadge');
  const remaining = codeData.limit - codeData.used;
  const pctRemaining = codeData.limit > 0
    ? Math.round((remaining / codeData.limit) * 100)
    : 100;

  // Remove all state classes
  badge.classList.remove(
    'safe-indicator__badge--safe',
    'safe-indicator__badge--warning',
    'safe-indicator__badge--danger'
  );

  if (pctRemaining >= 50) {
    badge.textContent = `YES - ${pctRemaining}% remaining`;
    badge.classList.add('safe-indicator__badge--safe');
  } else if (pctRemaining >= 30) {
    badge.textContent = `CAUTION - ${pctRemaining}% remaining`;
    badge.classList.add('safe-indicator__badge--warning');
  } else {
    badge.textContent = `NO - Only ${pctRemaining}% remaining`;
    badge.classList.add('safe-indicator__badge--danger');
  }
}
