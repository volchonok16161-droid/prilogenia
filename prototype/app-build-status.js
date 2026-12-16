// Shared, truthful build/network indicator for the checklist and cabinet.
export const APP_BUILD_VERSION = "2026.12.16.1";

export function describeBuildStatus({ online = true, serviceWorkerControlled = false } = {}) {
  return Object.freeze({
    version: APP_BUILD_VERSION,
    network: online ? "Онлайн" : "Офлайн",
    cache: serviceWorkerControlled ? "SW-кэш активен" : "SW не управляет страницей",
  });
}

export function mountAppBuildStatus(win = window, doc = document) {
  const id = "tmhAppBuildStatus";
  const paint = () => {
    let badge = doc.getElementById(id);
    if (!badge) {
      badge = doc.createElement("div");
      badge.id = id;
      badge.setAttribute("role", "status");
      badge.setAttribute("aria-live", "polite");
      badge.style.cssText = "position:fixed;right:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:2147482999;max-width:min(280px,calc(100vw - 24px));padding:6px 9px;border:1px solid rgba(255,255,255,.25);border-radius:10px;background:#17324f;color:#fff;box-shadow:0 3px 12px rgba(0,0,0,.2);font:600 11px/1.35 system-ui,sans-serif;pointer-events:none;text-align:right";
      doc.body.append(badge);
    }
    const state = describeBuildStatus({
      online: win.navigator?.onLine !== false,
      serviceWorkerControlled: Boolean(win.navigator?.serviceWorker?.controller),
    });
    badge.textContent = "Версия " + state.version + " · " + state.network + " · " + state.cache;
    badge.dataset.version = state.version;
    badge.dataset.network = win.navigator?.onLine === false ? "offline" : "online";
    badge.dataset.serviceWorker = state.cache === "SW-кэш активен" ? "controlled" : "uncontrolled";
    badge.title = "Версия загруженного интерфейса. Состояние сети не подтверждает успешную синхронизацию; статус отправки данных показывается отдельно.";
  };
  if (!doc.body) {
    doc.addEventListener("DOMContentLoaded", paint, { once: true });
  } else paint();
  win.addEventListener("online", paint);
  win.addEventListener("offline", paint);
  win.navigator?.serviceWorker?.addEventListener("controllerchange", paint);
  return paint;
}
