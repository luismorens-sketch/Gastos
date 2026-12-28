/**
 * iOS deja la app en segundo plano durante días sin recargarla. Al volver a ella se busca
 * una versión nueva, y si ya está descargada se recarga en ese momento y no a media faena.
 */
export function vigilarVersiones() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let pendiente = false;
  if (sw.controller) sw.addEventListener('controllerchange', () => (pendiente = true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (pendiente) location.reload();
    else sw.getRegistration().then((r) => r?.update()).catch(() => {});
  });
}
