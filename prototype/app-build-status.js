// Shared, truthful build/network indicator for the checklist and cabinet.
export const APP_BUILD_VERSION = "v317";

export function describeBuildStatus({ online = true } = {}) {
  return Object.freeze({
    version: APP_BUILD_VERSION,
    network: online ? "Сеть доступна" : "Офлайн",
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
      badge.style.cssText = "position:fixed;right:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:2147482999;max-width:min(220px,calc(100vw - 24px));padding:7px 10px;border:1px solid rgba(255,255,255,.25);border-radius:999px;background:#17324f;color:#fff;box-shadow:0 3px 12px rgba(0,0,0,.2);font:600 12px/1.35 system-ui,sans-serif;pointer-events:none;text-align:center";
      doc.body.append(badge);
    }
    const state = describeBuildStatus({ online: win.navigator?.onLine !== false });
    badge.textContent = state.network + " · Версия " + state.version;
    badge.dataset.version = state.version;
    badge.dataset.network = win.navigator?.onLine === false ? "offline" : "online";
    badge.dataset.serviceWorker = "not-displayed";
    badge.title = "Версия интерфейса и сигнал браузера о подключении к сети. Доступность сервера проверяется отдельно.";
  };
  if (!doc.body) {
    doc.addEventListener("DOMContentLoaded", paint, { once: true });
  } else paint();
  win.addEventListener("online", paint);
  win.addEventListener("offline", paint);
  win.navigator?.serviceWorker?.addEventListener("controllerchange", paint);
  return paint;
}
