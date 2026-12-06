// Версия кэша — увеличивайте при каждом обновлении файлов приложения,
// чтобы пользователи получили свежую версию.
const CACHE_VERSION = 'checklist-cache-v245-separate-connection-and-delivery';

// Основные файлы приложения ("оболочка"), которые должны быть доступны
// сразу после установки — без них приложение не откроется офлайн.
const APP_SHELL = [
  './',
  './index.html',
  './prototype/checklist/index.html',
  './account.html',
  './prototype/checklist-details.html',
  './employee-login.html',
  './examples.json',
  './oborudovanie.json',
  './zona_riska.xlsx',
  './prototype/center-checklist-plan.json',
  './prototype/center-plan.js',
  './prototype/developer-center-monitor.js',
  './prototype/developer-native-review.js',
  './prototype/tayra-notice-template.js',
  './prototype/center-plan-admin.html',
  './instruction.html',
  './manifest.json',
  './prototype/embedded/tt.js',
  './prototype/embedded/bi.js',
  './prototype/embedded/hydro.js',
  './prototype/embedded/complex.js',
  './prototype/checklist-runtime.js',
  './prototype/checklist-runtime-v187.js',
  './prototype/developer-tools-runtime.js',
  './prototype/standalone-patches.js',
  './prototype/checklist-risk-core.js',
  './prototype/checklist-risk-viewer.js',
  './prototype/checklist-risk-assistant.js',
  './prototype/checklist-risk-navigation.js',
  './prototype/offline-vault-crypto.js',
  './prototype/offline-vault-db.js',
  './prototype/offline-vault-session.js',
  './prototype/offline-vault.js',
  './prototype/offline-checklist-store.js',
  './prototype/offline-checklist-instances.js',
  './prototype/offline-sync-runner.js',
  './prototype/offline-sync-coordinator.js',
  './prototype/offline-cloud-mapper.js',
  './prototype/offline-checklist-runtime.js',
  './prototype/offline-checklist-schema.js',
  './prototype/checklist-status.js',
  './prototype/checklist-workflow-status.js',
  './prototype/checklist-detail-timeline.js',
  './prototype/checklist-equipment-details.js',
  './prototype/checklist-document-register.js',
  './prototype/checklist-document-export.js',
  './prototype/checklist-acts.js',
  './prototype/checklist-act-status.js',
  './prototype/checklist-act-ready.js',
  './prototype/checklist-system-act.js',
  './prototype/checklist-technical-report.js',
  './prototype/checklist-act-in-checklist.js',
  './prototype/checklist-act-excel-status.js',
  './prototype/checklist-runtime-v191.js',
  './prototype/checklist-photo-archive.js',
  './prototype/checklist-connection-status.js',
  './prototype/checklist-runtime-v190.js',
  './prototype/checklist-runtime-v189.js',
  './prototype/checklist-runtime-v190.js',
  './prototype/vendor/jszip.min.js',
  './prototype/notification-runtime.js',
  './prototype/supabase-cloud-delete.js',
  './prototype/supabase-auth.js',
  './prototype/supabase-cloud-sync.js',
  './prototype/supabase-cloud-photos.js',
  './prototype/supabase-cloud-backup.js',
  './prototype/supabase-cloud-restore.js',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './img/manufacturer_pcp.jpg',
  './examples/e_11hwbr_ok_mvurndpt.jpg',
  './examples/e_1bsfymh_nok_mw7ky4gj.jpg',
  './examples/e_1bsfymh_ok_mw7kuj7s.jpg',
  './examples/e_1ewky5i_nok_mwae4avk.jpg',
  './examples/e_1ewky5i_ok_mwae270j.jpg',
  './examples/e_1f6kjuh_ok_mw3cskr3.jpg',
  './examples/e_34genw_nok_mw3ctx4g.jpg',
  './examples/e_34genw_ok_mw3cweof.jpg',
  './examples/e_4f4g6q_ok_mw3c1xep.jpg',
  './examples/e_60lj59_nok_mw90im9y.jpg',
  './examples/e_60lj59_ok_mw3bue26.jpg',
  './examples/e_8xwyuc_nok_mw908eo0.jpg',
  './examples/e_8xwyuc_ok_mw3bvqck.jpg',
  './examples/e_97wkjb_nok_mw90eg5z.jpg',
  './examples/e_97wkjb_ok_mw3cr629.jpg',
  './examples/e_9hw68a_nok_mw904sar.jpg',
  './examples/e_9hw68a_ok_mw3cnf1c.jpg',
  './examples/e_bt562a_ok_mw3cyrza.jpg',
  './examples/e_ccb29u_nok_mw3c5tbl.jpg',
  './examples/e_l6lc2o_nok_mw912aau.jpg',
  './examples/e_l6lc2o_ok_mw913qz1.jpg',
  './examples/e_lgkxrn_ok_mw90d5j3.jpg',
  './examples/e_mlo8xh_ok_mwdlfvn9.jpg',
  './examples/e_1t0dv68_ok_mwejlrk5.jpg',
  './examples/e_m0k55l_nok_mw90bijk.jpg',
  './examples/e_m0k55l_ok_mw909xe1.jpg',
  './examples/e_mv5ci4_nok_mw3cke16.jpg',
  './examples/e_mv5ci4_ok_mw3cfvu3.jpg',
  './examples/e_n4ijxh_nok_mw919d1g.jpg',
  './examples/e_n4ijxh_ok_mw917yrw.jpg',
  './examples/e_nf4jw2_nok_mwagxj2x.jpg',
  './examples/e_nf4jw2_ok_mw3c8x03.jpg',
  './examples/e_og93o0_ok_mwaf68eq.jpg',
  './examples/e_tlpx9k_nok_mwaezl2a.jpg',
  './examples/e_tlpx9k_ok_mwaexu18.jpg',
  './examples/e_tnpuzo_nok_mw90wp2u.jpg',
  './examples/e_tnpuzo_ok_mw95gfk0.jpg',
  './examples/e_tvpiyj_nok_mw90mqmv.jpg',
  './examples/e_tvpiyj_ok_mwaf133a.jpg',
  './examples/e_u7p2dm_nok_mwadzp56.jpg',
  './examples/e_u7p2dm_ok_mwady3cq.jpg',
  './examples/e_v9njfe_nok_mw90r79x.jpg',
  './examples/e_v9njfe_ok_mw90szhq.jpg',
  './examples/e_wiqyko_nok_mw90gtnr.jpg',
  './examples/e_wiqyko_ok_mw3caqgz.jpg',
  './examples/e_wsqk9n_nok_mwagw3eh.jpg',
  './examples/e_xcprnl_nok_mw3d1zxm.jpg',
  './examples/e_xt23tv_nok_mw91c917.jpg',
  './examples/e_xt23tv_ok_mw7kw1nl.jpg',
  './examples/e_y6okqi_nok_mw3catkd.jpg',
  './examples/e_ygo6fh_nok_mw3ccza2.jpg',
  './examples/e_ygo6fh_ok_mwaguclv.jpg',
  './examples/e_wiqyko_ok_mwufzgjj.jpg',
  './examples/e_wiqyko_nok_mwufxppp.jpg',
  './examples/e_y6okqi_ok_mwufu16g.jpg',
  './examples/e_y6okqi_nok_mwufr4x7.jpg',
  './examples/e_60lj59_ok_mwuiyowe.jpg',
  './examples/e_60lj59_nok_mwuilz59.jpg',
  './examples/e_8xwyuc_ok_mwuned56.jpg',
  './examples/e_8xwyuc_nok_mwun4z79.jpg',
  './examples/e_ccb29u_ok_mwutx2k7.jpg',
  './examples/e_nf4jw2_ok_mwukoxgw.jpg',
  './examples/e_nf4jw2_nok_mwukqd6g.jpg',
  './examples/e_ygo6fh_ok_mwugbiu3.jpg',
  './examples/e_ygo6fh_nok_mwugda31.jpg',
  './examples/e_mv5ci4_ok_mwukxx0v.jpg',
  './examples/e_mv5ci4_nok_mwukwkk1.jpg',
  './examples/e_9hw68a_ok_mwuna6qa.jpg',
  './examples/e_9hw68a_nok_mwullqsw.jpg',
  './examples/e_97wkjb_ok_mwun8qms.jpg',
  './examples/e_97wkjb_nok_mwun3fim.jpg',
  './examples/e_34genw_nok_mwuptlmw.jpg',
  './examples/e_34genw_ok_mwupvbxg.jpg',
  './examples/e_bt562a_ok_mwuubefj.jpg',
  './examples/e_xcprnl_nok_mwugprm9.jpg',
  './examples/e_xcprnl_ok_mwugo7p4.jpg',
  './examples/e_1bsfymh_nok_mwuu9ps5.jpg',
  './examples/e_lgkxrn_ok_mwuuh65h.jpg',
  './examples/e_lgkxrn_nok_mwuukfrz.jpg',
  './examples/e_tvpiyj_nok_mwul7bm7.jpg',
  './examples/e_tvpiyj_ok_mwul9nqs.jpg',
  './examples/e_v9njfe_nok_mwuliqqy.jpg',
  './examples/e_v9njfe_ok_mwulgudh.jpg',
  './examples/e_tnpuzo_nok_mwuns82h.jpg',
  './examples/e_tnpuzo_ok_mwuntj3z.jpg',
  './examples/e_l6lc2o_nok_mwuup8p1.jpg',
  './examples/e_l6lc2o_ok_mwuulq89.jpg',
  './examples/e_u7p2dm_ok_mwunuw22.jpg',
  './examples/e_u7p2dm_nok_mwunweq9.jpg',
  './examples/e_tlpx9k_ok_mwul33v7.jpg',
  './examples/e_tlpx9k_nok_mwul4z8u.jpg',
  './examples/e_og93o0_ok_mwukjsgf.jpg',
  './examples/e_og93o0_nok_mwukn698.jpg',
  './examples/e_wsqk9n_nok_mwughc1z.jpg',
  './examples/e_wsqk9n_ok_mwugfozn.jpg',
  './examples/e_n54y73_ok_mwukrzpc.jpg',
  './examples/e_n54y73_nok_mwuktuz4.jpg',
  './examples/e_56mq2c_ok_mwujfkc0.jpg',
  './examples/e_56mq2c_nok_mwujjvq6.jpg',
  './examples/e_xmpdck_nok_mwug7o6b.jpg',
  './examples/e_xmpdck_ok_mwug3v7o.jpg',
  './examples/e_x2q5ym_nok_mwugjtxu.jpg',
  './examples/e_x2q5ym_ok_mwuglb7s.jpg',
  './examples/e_majquk_ok_mwuucqff.jpg',
  './examples/e_ml5qt5_ok_mwndhihk.jpg',
  './examples/e_ml5qt5_nok_mwufp2l5.jpg',
  './examples/e_2ugsyx_ok_mwup5t3n.jpg',
  './examples/e_2ugsyx_nok_mwup7k43.jpg',
  './examples/e_20hzw0_ok_mwupe7l0.jpg',
  './examples/e_20hzw0_nok_mwupgwhz.jpg',
  './examples/e_3eg0cv_ok_mwuq02b2.jpg',
  './examples/e_3eg0cv_nok_mwuq6nyb.jpg',
  './examples/e_4se0tq_ok_mwuu7j8a.jpg',
  './examples/e_4se0tq_nok_mwuqhq4h.jpg',
  './examples/e_3yf7qt_ok_mwupmc21.jpg',
  './examples/e_3yf7qt_nok_mwupo4rl.jpg',
  './examples/e_muiy8i_ok_mwuudzcp.jpg',
  './examples/e_muiy8i_nok_mwuufiru.jpg',
  './examples/e_winex8_ok_mwuuxjf8.jpg',
  './examples/e_winex8_nok_mwuuyu4o.jpg',
  './examples/e_x2mmb6_ok_mwuuu8u4.jpg',
  './examples/e_x2mmb6_nok_mwuus1x6.jpg',
  './examples/e_1r1z11y_ok_mwuu0a3k.jpg',
  './examples/e_1r1z11y_nok_mwuu1wwy.jpg',
  './img/manufacturer_nika.jpg'
];

// Библиотеки с внешних CDN, нужные для экспорта в Excel.
// Кэшируются здесь же при установке — если в момент установки есть интернет,
// то Excel-экспорт будет работать и офлайн.
const CDN_LIBS = [
  'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',
  'https://esm.sh/@supabase/supabase-js@2.118.0'
];

// Only explicitly listed same-origin application assets may enter Cache Storage.
// In particular, API endpoints and user-specific responses must stay network-only.
const APP_SHELL_PATHS = new Set(
  APP_SHELL.map((path) => new URL(path, self.location.href).pathname)
);
// The browser navigates to this clean route, while install precaches its index.html.
APP_SHELL_PATHS.add(new URL('./prototype/checklist/', self.location.href).pathname);
APP_SHELL_PATHS.add(new URL('./prototype/checklist', self.location.href).pathname);

// Критический минимум: без этих двух URL приложение нельзя открыть офлайн.
const RISK_OFFLINE_FILES = ['./zona_riska.xlsx', './oborudovanie.json', './examples.json', './prototype/center-checklist-plan.json'];
// The cabinet, local vault and checklist details must be present in the
// installed offline build, rather than silently becoming optional.
const CABINET_OFFLINE_FILES = [
  './account.html',
  './prototype/center-plan.js',
  './prototype/developer-center-monitor.js',
  './prototype/developer-native-review.js',
  './employee-login.html',
  './prototype/checklist-details.html',
  './prototype/supabase-auth.js',
  './prototype/checklist-status.js',
  './prototype/checklist-workflow-status.js',
  './prototype/checklist-equipment-details.js',
  './prototype/checklist-acts.js',
  './prototype/checklist-act-status.js',
  './prototype/offline-vault.js',
  './prototype/offline-vault-crypto.js',
  './prototype/offline-vault-db.js',
  './prototype/offline-vault-session.js',
  './prototype/offline-checklist-store.js',
  './prototype/offline-checklist-instances.js',
  './prototype/offline-checklist-schema.js',
  './prototype/offline-cloud-mapper.js',
  './prototype/offline-sync-coordinator.js',
  './prototype/offline-sync-runner.js',
  './prototype/supabase-cloud-sync.js',
  './prototype/supabase-cloud-photos.js',
  './prototype/supabase-cloud-backup.js',
  './prototype/supabase-cloud-restore.js',
  './prototype/checklist-document-register.js',
  './prototype/offline-checklist-runtime.js',
  './prototype/supabase-cloud-delete.js'
];
const REQUIRED_APP_SHELL = [...new Set([
  './', './index.html', './prototype/checklist/index.html',
  './prototype/checklist-runtime-v191.js',
  './prototype/embedded/tt.js', './prototype/embedded/bi.js',
  './prototype/embedded/hydro.js', './prototype/embedded/complex.js',
  './prototype/developer-tools-runtime.js', './prototype/tayra-notice-template.js',
  './prototype/standalone-patches.js', './prototype/checklist-act-ready.js',
  './prototype/checklist-system-act.js', './prototype/checklist-technical-report.js', './prototype/checklist-photo-archive.js',
  './prototype/checklist-connection-status.js', './prototype/checklist-risk-core.js',
  './prototype/checklist-risk-assistant.js',
  './prototype/checklist-risk-navigation.js',
  './prototype/checklist-act-in-checklist.js', './prototype/checklist-act-excel-status.js',
  './prototype/vendor/jszip.min.js', './prototype/notification-runtime.js',
  ...CABINET_OFFLINE_FILES, ...RISK_OFFLINE_FILES
])];
// Остальные ресурсы загружаются независимо: один отсутствующий файл не отменяет
// установку всего Service Worker. Ошибки сохраняются в диагностическом отчёте.
// Every required file must also be eligible for offline fetch interception.
REQUIRED_APP_SHELL.forEach((path) => APP_SHELL_PATHS.add(new URL(path, self.location.href).pathname));
const OPTIONAL_APP_SHELL = APP_SHELL.filter((path) => !REQUIRED_APP_SHELL.includes(path));

// Refuse incomplete offline installs. Only inspect trusted, same-origin
// static code already on the required allow-list; never cache API responses.
// Literal import() and ES module imports are checked, including the root-based
// modules injected into the generated checklist document.
function offlineModuleDependencies(source, path) {
  const page = /\.html$/.test(path) || path === './';
  const baseTag = page && source.match(/<base\b[^>]*\bhref=["']([^"']+)["']/i);
  const base = new URL(path, self.location.href);
  const documentBase = baseTag ? new URL(baseTag[1], base) : base;
  const refs = [];
  const imports = /(?:^\s*import\s+(?:[^;\n]*?\s+from\s+)?|import\s*\(\s*|^\s*export\s+[^;\n]+?\s+from\s+)["']([./][^"'\s]+\.m?js(?:\?[^"']*)?)["']/gm;
  for (const match of source.matchAll(imports)) refs.push(match[1]);
  if (page) {
    for (const match of source.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.m?js(?:\?[^"']*)?)["']/gi)) refs.push(match[1]);
  }
  return [...new Set(refs.map((ref) => {
    const target = new URL(!page && ref.startsWith('./prototype/') ? '/' + ref.slice(2) : ref, documentBase);
    return target.origin === self.location.origin ? target.pathname : null;
  }).filter(Boolean))];
}
async function verifyOfflineModules(cache) {
  const required = new Map(REQUIRED_APP_SHELL.map((path) => [
    new URL(path, self.location.href).pathname, path
  ]));
  const failures = [];
  const edges = [];
  for (const path of REQUIRED_APP_SHELL) {
    if (!/\.m?js$|\.html$/.test(path) || path.includes('/vendor/')) continue;
    const response = await cache.match(path);
    if (!response || !response.ok) {
      failures.push(path + ': отсутствует локальная копия');
      continue;
    }
    const source = await response.text();
    if (/\.m?js$/.test(path) && /^\s*<(?:!doctype|html)\b/i.test(source)) {
      failures.push(path + ': сервер вернул HTML вместо JavaScript');
      continue;
    }
    for (const dependency of offlineModuleDependencies(source, path)) {
      edges.push([path, dependency]);
      const requiredPath = required.get(dependency);
      if (!requiredPath || !(await cache.match(requiredPath))) {
        failures.push(path + ' → ' + dependency + ': нет в обязательном офлайн-кэше');
      }
    }
  }
  if (failures.length) throw new Error('Проверка офлайн-зависимостей: ' + failures.join('; '));
  return { ready: true, checkedFiles: REQUIRED_APP_SHELL.length, moduleLinks: edges.length };
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const requiredResults = await Promise.allSettled(
      REQUIRED_APP_SHELL.map(async (path) => {
        try {
          const response = await fetch(path, { cache: 'no-cache' });
          if (!response.ok) throw new Error(path + ': HTTP ' + response.status);
          await cache.put(path, response);
        } catch (error) {
          // A working previous offline copy is better than a partial update.
          const previous = await caches.match(path);
          if (!previous || !previous.ok) throw error;
          await cache.put(path, previous);
        }
        return path;
      })
    );
    const requiredFailures = requiredResults
      .map((result, index) => result.status === 'rejected'
        ? { path: REQUIRED_APP_SHELL[index], error: String(result.reason) }
        : null)
      .filter(Boolean);
    if (requiredFailures.length) {
      // Не активируем новую версию, если главная страница не сохранена.
      throw new Error('Не удалось сохранить обязательные файлы: ' +
        requiredFailures.map((item) => item.path).join(', '));
    }

    const moduleGraph = await verifyOfflineModules(cache);

    const optionalResults = await Promise.allSettled(
      OPTIONAL_APP_SHELL.map(async (path) => {
        const response = await fetch(path, { cache: 'no-cache' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        await cache.put(path, response);
        return path;
      })
    );
    const failedOptional = optionalResults
      .map((result, index) => result.status === 'rejected'
        ? { path: OPTIONAL_APP_SHELL[index], error: String(result.reason) }
        : null)
      .filter(Boolean);

    const cdnResults = await Promise.allSettled(CDN_LIBS.map(async (url) => {
      try {
        const response = await fetch(url, { mode: 'cors', cache: 'no-cache' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        await cache.put(url, response);
      } catch (error) {
        const previous = await caches.match(url);
        if (!previous || !previous.ok) throw error;
        await cache.put(url, previous);
      }
    }));
    // ExcelJS is needed to read the risk XLSX, so this part is mandatory.
    // The Supabase ESM entry remains optional for already offline devices.
    const excelUrl = CDN_LIBS[0];
    if (!(await cache.match(excelUrl))) {
      throw new Error('Не удалось подготовить ExcelJS для офлайн-зоны риска');
    }
    const failedCdn = cdnResults
      .map((result, index) => result.status === 'rejected'
        ? { url: CDN_LIBS[index], error: String(result.reason) }
        : null)
      .filter(Boolean);

    const report = {
      version: CACHE_VERSION,
      checkedAt: new Date().toISOString(),
      requiredCached: REQUIRED_APP_SHELL,
      moduleGraph,
      cabinetOfflineReady: (await Promise.all(CABINET_OFFLINE_FILES.map(
        (path) => cache.match(path)))).every(Boolean),
      riskOfflineReady: (await Promise.all([...RISK_OFFLINE_FILES, CDN_LIBS[0]].map(
        (path) => cache.match(path)))).every(Boolean),
      optionalCached: (await Promise.all(OPTIONAL_APP_SHELL.map(async (path) =>
        (await cache.match(path)) ? path : null))).filter(Boolean),
      failedOptional,
      failedCdn
    };
    await cache.put('./__offline-cache-report.json', new Response(JSON.stringify(report), {
      headers: { 'Content-Type': 'application/json' }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const current = await caches.open(CACHE_VERSION);
    const indexReady = !!(await current.match('./index.html'));
    if (indexReady) {
      const keys = await caches.keys();
      await Promise.all(keys
        .filter((key) => key.startsWith('checklist-cache-') && key !== CACHE_VERSION)
        .map((key) => caches.delete(key)));
    }
    await self.clients.claim();
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const reportResponse = await current.match('./__offline-cache-report.json');
    let report = null;
    if (reportResponse) {
      try { report = await reportResponse.json(); } catch (e) {}
    }
    windows.forEach((client) => client.postMessage({
      type: 'offline-cache-status',
      ready: indexReady,
      report
    }));
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Только GET-запросы имеет смысл кэшировать.
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Supabase JS is an ESM graph: cache the package entry during install and
  // cache its versioned @supabase/* module imports as they are fetched online.
  // This allows the first (online) sign-in to warm the complete dependency graph.
  const isSupabaseEsm = url.origin === 'https://esm.sh' &&
    (url.pathname === '/@supabase/supabase-js@2.118.0' ||
     url.pathname.startsWith('/@supabase/'));
  const isCdnLib = CDN_LIBS.includes(req.url) || isSupabaseEsm;
  const isSameOrigin = url.origin === self.location.origin;

  if (!isSameOrigin && !isCdnLib) {
    // Прочие сторонние запросы (если появятся) не трогаем.
    return;
  }
  if (isSameOrigin && !APP_SHELL_PATHS.has(url.pathname)) {
    // Same-origin API, персональные данные и произвольные динамические ответы
    // никогда не сохраняем в Cache Storage. Кэшируем только app shell.
    return;
  }

  const isChecklistRoute = isSameOrigin &&
    (url.pathname === '/prototype/checklist/' || url.pathname === '/prototype/checklist');
  const cacheRequest = isChecklistRoute
    ? new Request(new URL('./prototype/checklist/index.html', self.location.href))
    : isSameOrigin
      ? new Request(url.origin + url.pathname)
      : req;

  // Navigation documents must prefer the deployed version when online.
  // Cache-first here leaves an old constructor preview running after deployment.
  // Offline users still receive the previously cached shell.
  if (isSameOrigin && req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(req, { cache: 'no-store' });
        if (response && response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put(cacheRequest, copy)).catch(() => {}));
          return response;
        }
        const cached = await caches.match(cacheRequest);
        return cached || response;
      } catch (error) {
        const cached = await caches.match(cacheRequest) ||
          (isChecklistRoute ? await caches.match('./prototype/checklist/index.html') : null) ||
          await caches.match('./index.html');
        if (cached) return cached;
        return new Response('Offline', { status: 503 });
      }
    })());
    return;
  }

  // Executable scripts need the latest deployed version on a connected device.
  // Cache-first for JS kept a broken Tayra notification module in old sessions,
  // even after a fix had been deployed. Fall back to the saved JS when offline.
  if (isSameOrigin && /\.(?:js|mjs)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await caches.match(cacheRequest);
      const network = fetch(req, { cache: 'no-store' }).then(async (response) => {
        if (!response || !response.ok) throw new Error('JavaScript update unavailable');
        const copy = response.clone();
        event.waitUntil(cache.put(cacheRequest, copy).catch(() => {}));
        return response;
      });
      // For active connections, avoid serving a cached broken module.
      // Offline fallback is retained, and the timeout is bounded.
      try {
        return await Promise.race([
          network,
          new Promise((_, reject) => setTimeout(() => reject(new Error('Script update timeout')), cached ? 4000 : 8000))
        ]);
      } catch {
        if (cached) return cached;
        return new Response('JavaScript temporarily unavailable', {
          status: 504, statusText: 'Offline'
        });
      }
    })());
    return;
  }

  // Справочники должны быстро открываться из локальной копии даже при
  // медленном интернете. Сеть проверяем ограниченное время, а обновление кэша
  // продолжается в фоне. Если сеть недоступна, используем последнюю копию.
  if (isSameOrigin && /\/(zona_riska\.xlsx|oborudovanie\.json|examples\.json|center-checklist-plan\.json)$/.test(url.pathname)) {
    const key = new Request(url.origin + url.pathname);
    const networkPromise = fetch(req, { cache: 'no-store' }).then(async (resp) => {
      if (resp && resp.ok) {
        const cache = await caches.open(CACHE_VERSION);
        await cache.put(key, resp.clone());
      }
      return resp;
    });
    // Продлеваем жизнь Service Worker до завершения фонового обновления.
    event.waitUntil(networkPromise.catch(() => {}));
    event.respondWith((async () => {
      const cached = await caches.match(key);
      const timeoutMs = cached ? 1200 : 4000;
      const outcome = await Promise.race([
        networkPromise.then((response) => ({ response })).catch((error) => ({ error })),
        new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), timeoutMs))
      ]);
      if (outcome.response && outcome.response.ok) return outcome.response;
      if (cached) return cached;
      // Do not return an empty XLSX/JSON body: callers would treat it as data.
      return new Response('Offline resource not available', {
        status: 504, statusText: 'Offline cache is not ready'
      });
    })());
    return;
  }

  event.respondWith(
    caches.match(cacheRequest).then((cached) => {
      if (cached) {
        // Кэш-прежде-всего: моментальный отклик офлайн.
        // Параллельно тихо обновляем кэш из сети, если она есть.
        // cache:'no-cache' — всегда проверять на сервере, а не брать копию из HTTP-кэша
        // (GitHub Pages разрешает кэшировать файлы на 10 минут).
        event.waitUntil(
          fetch(req, { cache: 'no-cache' })
            .then(async (resp) => {
              if (!(resp && resp.ok)) return;
              const cache = await caches.open(CACHE_VERSION);
              let changed = false;
              try {
                // Для главной страницы сравниваем свежую копию с сохранённой: если отличается — сообщаем странице.
                if (/(^|\/)(index\.html)?$/.test(url.pathname)) {
                  const old = await cache.match(cacheRequest);
                  if (old) changed = (await old.clone().text()) !== (await resp.clone().text());
                }
              } catch (e) {}
              if (isCdnLib) await cache.put(req, resp);
              else await cache.put(cacheRequest, resp);
              if (changed) {
                const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
                cs.forEach((c) => c.postMessage({ type: 'update-available' }));
              }
            })
            .catch(() => {})
        );
        return cached;
      }

      // Не в кэше — идём в сеть, и если получилось, сохраняем на будущее.
      return fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(isCdnLib ? req : cacheRequest, copy));
          }
          return resp;
        })
        .catch(async () => {
          // Сети нет и в кэше нет — для навигации отдаём главную страницу,
          // чтобы приложение хотя бы открылось.
          if (req.mode === 'navigate') {
            // Keep the unified checklist route on its own cached entry point.
            // Falling back to the legacy root page would silently reopen the old iframe app.
            if (url.pathname === '/prototype/checklist/' || url.pathname === '/prototype/checklist') {
              return (await caches.match('./prototype/checklist/index.html')) ||
                caches.match('./index.html');
            }
            return caches.match('./index.html');
          }
          return new Response('', { status: 504, statusText: 'Offline' });
        });
    })
  );
});
