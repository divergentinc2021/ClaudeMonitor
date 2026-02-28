function updateClaudeCode(codeData) {
  const bar = document.getElementById('codeBar');
  bar.style.width = `${codeData.percentage}%`;
  bar.style.backgroundColor = getColorForPercentage(codeData.percentage);

  document.getElementById('codeCount').textContent =
    `${codeData.used} / ${codeData.limit}`;

  const resetText = codeData.used > 0
    ? `Resets in: ${codeData.resetFormatted}`
    : 'Window: idle';
  document.getElementById('codeReset').textContent = resetText;
}
