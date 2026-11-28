const LOCAL_ENGINE = "/vendor/qt.js";
const CDN_ENGINE = "https://cdn.jsdelivr.net/npm/qmlweb@0.2.0/lib/qt.js";

function clampViewportValue(value, fallback) {
  const number = Number.parseInt(value, 10);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(2000, Math.max(100, number));
}

function normalizeProjectFiles(files) {
  const normalized = {};

  for (const [fileName, source] of Object.entries(files || {})) {
    if (typeof source !== "string") continue;

    const safeName = fileName
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");

    if (!safeName || safeName.includes("..")) continue;

    normalized[safeName] = source;
  }

  return normalized;
}

function createQmldir(files) {
  return Object.keys(files)
    .filter(fileName => {
      if (fileName.includes("/")) return false;
      if (fileName === "Main.qml") return false;

      return /^[A-Z][A-Za-z0-9_]*\.qml$/.test(fileName);
    })
    .map(fileName => {
      const componentName = fileName.slice(0, -4);
      return `${componentName} 1.0 ${fileName}`;
    })
    .join("\n");
}

export function createPreviewDocument(
  projectFiles,
  entryFile = "Main.qml",
  viewport = {},
  options = {}
) {
  const viewportWidth = clampViewportValue(viewport.width, 560);
  const viewportHeight = clampViewportValue(viewport.height, 360);
  const fitPreview = options.fit !== false;

  const files = normalizeProjectFiles(projectFiles);
  const generatedQmldir = createQmldir(files);

  if (!files.qmldir && generatedQmldir) {
    files.qmldir = generatedQmldir;
  }

  const encodedFiles = JSON.stringify(files).replace(/</g, "\\u003c");
  const encodedEntry = JSON.stringify(entryFile).replace(/</g, "\\u003c");

  return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />

  <style>
    * { box-sizing: border-box; }

    html, body {
      width: 100%;
      height: 100%;
      margin: 0;
      overflow: hidden;
    }

    body {
      background:
        linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
        linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
        linear-gradient(-45deg, transparent 75%, #e5e7eb 75%);
      background-size: 24px 24px;
      background-position: 0 0, 0 12px, 12px -12px, -12px 0;
    }

    #preview-shell {
      position: absolute;
      inset: 0;
      overflow: auto;
      padding: 24px;
    }

    #scale-box {
      position: relative;
      width: ${viewportWidth}px;
      height: ${viewportHeight}px;
      margin-right: auto;
      margin-left: auto;
    }

    #qml-root {
      position: relative;
      width: ${viewportWidth}px;
      height: ${viewportHeight}px;
      transform-origin: top left;
    }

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

  <div id="preview-shell">
    <div id="scale-box">
      <div id="qml-root"></div>
    </div>
  </div>

  <script>
    const projectFiles = ${encodedFiles};
    const entryFile = ${encodedEntry};
    const viewportWidth = ${viewportWidth};
    const viewportHeight = ${viewportHeight};
    const fitPreview = ${fitPreview};
    const virtualBase = "https://qmlweb.local/project/";

    const send = (type, payload = {}) => parent.postMessage({
      source: "qmlweb-preview",
      type,
      ...payload
    }, "*");

    function formatValue(value) {
      if (value instanceof Error) {
        return value.stack || value.message;
      }

      if (typeof value === "object") {
        try {
          return JSON.stringify(value);
        } catch (_) {
          return String(value);
        }
      }

      return String(value);
    }

    function sendLog(level, args) {
      send("log", {
        level,
        message: args.map(formatValue).join(" ")
      });
    }

    window.addEventListener("error", event => {
      send("error", {
        message: formatValue(event.error || event.message)
      });
    });

    window.addEventListener("unhandledrejection", event => {
      send("error", {
        message: formatValue(event.reason)
      });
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
        script.onerror = () => reject(
          new Error("Не удалось загрузить " + src)
        );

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

    function updatePreviewScale() {
      const shell = document.getElementById("preview-shell");
      const scaleBox = document.getElementById("scale-box");
      const root = document.getElementById("qml-root");

      const horizontalPadding = 48;
      const verticalPadding = 48;

      const availableWidth = Math.max(
        1,
        shell.clientWidth - horizontalPadding
      );

      const availableHeight = Math.max(
        1,
        shell.clientHeight - verticalPadding
      );

      const scale = fitPreview
        ? Math.min(
            1,
            availableWidth / viewportWidth,
            availableHeight / viewportHeight
          )
        : 1;

      const scaledWidth = Math.round(viewportWidth * scale);
      const scaledHeight = Math.round(viewportHeight * scale);
      const freeVerticalSpace = Math.max(
        0,
        availableHeight - scaledHeight
      );

      root.style.transform = "scale(" + scale + ")";
      scaleBox.style.width = scaledWidth + "px";
      scaleBox.style.height = scaledHeight + "px";
      scaleBox.style.marginTop =
        Math.round(freeVerticalSpace / 2) + "px";

      return scale;
    }

    function numberOrUndefined(value) {
      const number = Number(value);
      return Number.isFinite(number) ? number : undefined;
    }

    function extractLocation(error) {
      const hashLocation = error && error.hash && error.hash.loc
        ? error.hash.loc
        : null;

      const location = error && error.loc
        ? error.loc
        : hashLocation;

      let line =
        numberOrUndefined(error && error.lineNumber) ??
        numberOrUndefined(error && error.line) ??
        numberOrUndefined(location && location.first_line) ??
        numberOrUndefined(location && location.line);

      let column =
        numberOrUndefined(error && error.columnNumber) ??
        numberOrUndefined(error && error.column) ??
        numberOrUndefined(location && location.first_column) ??
        numberOrUndefined(location && location.column);

      const rawMessage = formatValue(error);
      const lineMatch =
        rawMessage.match(/line\\s+(\\d+)/i) ||
        rawMessage.match(/:(\\d+):(\\d+)/);

      if (!Number.isFinite(line) && lineMatch) {
        line = Number(lineMatch[1]);
      }

      if (
        !Number.isFinite(column) &&
        lineMatch &&
        lineMatch[2] !== undefined
      ) {
        column = Number(lineMatch[2]);
      }

      if (
        hashLocation &&
        Number.isFinite(line) &&
        line === hashLocation.first_line
      ) {
        line += 1;
      }

      if (
        hashLocation &&
        Number.isFinite(column) &&
        column === hashLocation.first_column
      ) {
        column += 1;
      }

      return { line, column };
    }

    function cleanDiagnosticMessage(error) {
      const raw =
        error && typeof error.message === "string"
          ? error.message
          : formatValue(error);

      return raw
        .replace(/^Error:\\s*/i, "")
        .split("\\n")
        .find(line => line.trim().length > 0)
        ?.trim() || "Ошибка разбора QML";
    }

    function validateQmlFiles() {
      const items = [];

      for (const [fileName, source] of Object.entries(projectFiles)) {
        if (!fileName.endsWith(".qml")) {
          continue;
        }

        try {
          QmlWeb.parseQML(source, virtualBase + fileName);
        } catch (error) {
          const location = extractLocation(error);

          items.push({
            severity: "error",
            fileName,
            line: location.line,
            column: location.column,
            message: cleanDiagnosticMessage(error),
            details: formatValue(error)
          });
        }
      }

      send("diagnostics", { items });
      return items;
    }

    function registerVirtualFiles() {
      QmlWeb.urlContentCache = QmlWeb.urlContentCache || {};

      for (const [fileName, source] of Object.entries(projectFiles)) {
        QmlWeb.urlContentCache[virtualBase + fileName] = source;
      }
    }

    async function run() {
      try {
        if (!projectFiles[entryFile]) {
          throw new Error("Не найден входной файл " + entryFile);
        }

        const engineSource = await loadEngine();

        if (!window.QmlWeb || !window.QmlWeb.QMLEngine) {
          throw new Error("QmlWeb.QMLEngine не найден");
        }

        registerVirtualFiles();

        const diagnostics = validateQmlFiles();

        if (diagnostics.length > 0) {
          const loading = document.getElementById("loading");

          if (loading) {
            loading.textContent = "Найдены ошибки QML";
          }

          throw new Error(
            "Синтаксических ошибок: " + diagnostics.length
          );
        }

        const root = document.getElementById("qml-root");
        const engine = new QmlWeb.QMLEngine(root);

        engine.loadFile(virtualBase + entryFile);

        const scale = updatePreviewScale();
        const loading = document.getElementById("loading");

        if (loading) {
          loading.remove();
        }

        send("ready", {
          engineSource,
          viewport: {
            width: viewportWidth,
            height: viewportHeight
          },
          scale,
          fileCount: Object.keys(projectFiles)
            .filter(fileName => fileName !== "qmldir")
            .length
        });
      } catch (error) {
        const loading = document.getElementById("loading");

        if (loading) {
          loading.textContent = "Ошибка запуска";
        }

        send("error", {
          message: formatValue(error)
        });
      }
    }

    window.addEventListener("resize", updatePreviewScale);
    run();
  <\/script>
</body>
</html>`;
}
