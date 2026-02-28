function updateClaudeAi(aiData) {
  const bar = document.getElementById('aiBar');
  bar.style.width = `${aiData.percentage}%`;
  bar.style.backgroundColor = getColorForPercentage(aiData.percentage);

  document.getElementById('aiCount').textContent =
    `${aiData.used} / ${aiData.limit}`;

  const resetText = aiData.used > 0
    ? `Resets in: ${aiData.resetFormatted}`
    : 'Window: idle';
  document.getElementById('aiReset').textContent = resetText;
}
