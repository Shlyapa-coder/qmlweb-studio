const LOCAL_ENGINE = "/vendor/qt.js";
const CDN_ENGINE = "https://cdn.jsdelivr.net/npm/qmlweb@0.2.0/lib/qt.js";

function clampViewportValue(value, fallback) {
  const number = Number.parseInt(value, 10);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(2000, Math.max(100, number));
}

export function createPreviewDocument(qmlSource, viewport = {}) {
  const viewportWidth = clampViewportValue(viewport.width, 560);
  const viewportHeight = clampViewportValue(viewport.height, 360);
  const encodedSource = JSON.stringify(qmlSource).replace(/</g, "\\u003c");

  return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; }
    html, body { width: 100%; height: 100%; margin: 0; overflow: auto; }
    body {
      display: grid;
      place-items: center;
      min-width: 100%;
      min-height: 100%;
      background:
        linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
        linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
        linear-gradient(-45deg, transparent 75%, #e5e7eb 75%);
      background-size: 24px 24px;
      background-position: 0 0, 0 12px, 12px -12px, -12px 0;
    }
    #qml-root { position: relative; width: ${viewportWidth}px; height: ${viewportHeight}px; }
    #loading {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      font: 500 14px system-ui, sans-serif;
      color: #475569;
      background: rgba(248, 250, 252, 0.92);
      z-index: 10;
    }
  </style>
</head>
<body>
  <div id="loading">Загрузка QmlWeb…</div>
  <div id="qml-root"></div>
  <script>
    const qmlSource = ${encodedSource};
    const send = (type, payload = {}) => parent.postMessage({ source: "qmlweb-preview", type, ...payload }, "*");

    function formatValue(value) {
      if (value instanceof Error) return value.stack || value.message;
      if (typeof value === "object") {
        try { return JSON.stringify(value); } catch (_) { return String(value); }
      }
      return String(value);
    }

    function sendLog(level, args) {
      send("log", { level, message: args.map(formatValue).join(" ") });
    }

    window.addEventListener("error", event => {
      send("error", { message: formatValue(event.error || event.message) });
    });

    window.addEventListener("unhandledrejection", event => {
      send("error", { message: formatValue(event.reason) });
    });

    for (const level of ["log", "warn", "error"]) {
      const original = console[level].bind(console);
      console[level] = (...args) => {
        original(...args);
        sendLog(level, args);
      };
    }

    function loadScript(src) {
      return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = () => resolve(src);
        script.onerror = () => reject(new Error("Не удалось загрузить " + src));
        document.head.appendChild(script);
      });
    }

    async function loadEngine() {
      try {
        return await loadScript(${JSON.stringify(LOCAL_ENGINE)});
      } catch (_) {
        return await loadScript(${JSON.stringify(CDN_ENGINE)});
      }
    }

    async function run() {
      try {
        const engineSource = await loadEngine();
        if (!window.QmlWeb || !window.QmlWeb.QMLEngine) {
          throw new Error("QmlWeb.QMLEngine не найден");
        }

        const root = document.getElementById("qml-root");
        const engine = new QmlWeb.QMLEngine(root);
        engine.loadQML(qmlSource, undefined, "Main.qml");
        engine.start();

        const loading = document.getElementById("loading");
        if (loading) loading.remove();
        send("ready", {
          engineSource,
          viewport: {
            width: ${viewportWidth},
            height: ${viewportHeight}
          }
        });
      } catch (error) {
        const loading = document.getElementById("loading");
        if (loading) loading.textContent = "Ошибка запуска";
        send("error", { message: formatValue(error) });
      }
    }

    run();
  <\/script>
</body>
</html>`;
}
