const statusText = document.querySelector('.response-status');
const buttons = [...document.querySelectorAll('[data-response]')];
function render(status) {
  const messages = { pending: 'Aucune réponse enregistrée pour le moment.', confirmed: 'Votre réponse de démonstration : présent(e) avec joie.', declined: 'Votre réponse de démonstration : ne pourra pas venir.' };
  statusText.textContent = messages[status] || messages.pending;
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.response === status)));
}
fetch('/api/demo-response').then(response => { if (!response.ok) throw Error(); return response.json(); }).then(data => render(data.status)).catch(() => { statusText.textContent = 'Impossible de charger la réponse. Vérifiez que le serveur local est démarré.'; });
buttons.forEach(button => button.addEventListener('click', async () => {
  buttons.forEach(item => item.disabled = true);
  statusText.textContent = 'Enregistrement…';
  try {
    const response = await fetch('/api/demo-response', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: button.dataset.response }) });
    if (!response.ok) throw Error();
    render((await response.json()).status);
  } catch { statusText.textContent = 'La réponse n’a pas pu être enregistrée. Veuillez réessayer.'; }
  finally { buttons.forEach(item => item.disabled = false); }
}));
function updateCountdown() {
  const remaining = Math.max(0, Date.parse('2027-06-12T15:00:00+02:00') - Date.now());
  const seconds = Math.floor(remaining / 1000);
  const units = { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
  Object.entries(units).forEach(([unit, value]) => { document.querySelector(`[data-unit="${unit}"]`).textContent = String(value).padStart(2, '0'); });
}
updateCountdown();
setInterval(updateCountdown, 1000);
