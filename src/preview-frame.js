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
  const scadaMode = options.scada === true;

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
    const scadaMode = ${scadaMode};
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

    function installModernSignalHandlerCompatibility() {
      if (QmlWeb.__scadaModernSignalHandlerCompatibility) {
        return;
      }

      if (
        typeof QmlWeb.connectSignal !== "function" ||
        !QmlWeb.QMLMethod
      ) {
        throw new Error(
          "[SCADA Bridge] QmlWeb connectSignal/QMLMethod недоступны"
        );
      }

      const originalConnectSignal = QmlWeb.connectSignal;

      QmlWeb.connectSignal = function(
        item,
        signalName,
        value,
        objectScope,
        componentScope
      ) {
        const signal =
          item && item.$Signals && item.$Signals[signalName]
            ? item.$Signals[signalName]
            : item && item[signalName];

        // При разборе Connections сам объект Connections сначала получает
        // QMLMethod с именем onSchemaUpdate. Сигнала schemaUpdate у самого
        // Connections нет — это сигнал target. Не зовём штатный connectSignal,
        // иначе он печатает ложный "No signal called schemaUpdate found!".
        const rawHandlerSource =
          value && typeof value.src === "string"
            ? value.src.trim()
            : "";

        const looksLikeDirectFunction =
          (Boolean(QmlWeb.QMLMethod) && value instanceof QmlWeb.QMLMethod) ||
          rawHandlerSource.startsWith("function(") ||
          rawHandlerSource.startsWith("function (") ||
          rawHandlerSource.startsWith("async function(") ||
          rawHandlerSource.startsWith("async function (") ||
          rawHandlerSource.includes("=>");

        if (
          looksLikeDirectFunction &&
          item &&
          typeof item.$setCustomSlot === "function" &&
          (!signal || typeof signal.connect !== "function")
        ) {
          return undefined;
        }

        const modernHandlerSource =
          value && typeof value.src === "string"
            ? value.src.trim()
            : "";

        const isNamedModernMethod =
          Boolean(QmlWeb.QMLMethod) &&
          value instanceof QmlWeb.QMLMethod;

        const isAnonymousFunctionHandler =
          modernHandlerSource.startsWith("function(") ||
          modernHandlerSource.startsWith("function (") ||
          modernHandlerSource.startsWith("async function(") ||
          modernHandlerSource.startsWith("async function (");

        const isArrowFunctionHandler =
          modernHandlerSource.includes("=>");

        const isDirectModernHandler =
          isNamedModernMethod ||
          isAnonymousFunctionHandler ||
          isArrowFunctionHandler;

        // Qt 5/6 modern signal handlers:
        //   Connections { function onSchemaUpdate(...) { ... } }
        //   onClicked: function(mouse) { ... }
        //   onClicked: (mouse) => { ... }
        //
        // QmlWeb's stock connectSignal() wraps source as a statement. For an
        // anonymous function this creates invalid JS ("Function statements
        // require a function name"). Compile/evaluate the binding as an
        // expression and connect the resulting function directly instead.
        if (
          isDirectModernHandler &&
          signal &&
          typeof signal.connect === "function"
        ) {
          if (!value.compiled) {
            value.compile();
          }

          const slot = value.eval(
            objectScope,
            componentScope,
            componentScope && componentScope.$basePath
          );

          if (typeof slot !== "function") {
            console.warn(
              "[SCADA Bridge] modern signal handler не стал функцией:",
              signalName,
              modernHandlerSource.slice(0, 80)
            );
            return originalConnectSignal(
              item,
              signalName,
              value,
              objectScope,
              componentScope
            );
          }

          if (!signal.isConnected || !signal.isConnected(item, slot)) {
            signal.connect(item, slot);
          }

          if (!value.__scadaModernHandlerLogged) {
            value.__scadaModernHandlerLogged = true;
            console.log(
              "[SCADA Bridge] modern handler подключён:",
              signalName
            );

            send("scada-event", {
              message:
                "[bridge] modern handler подключён: " + signalName
            });
          }

          return slot;
        }

        return originalConnectSignal(
          item,
          signalName,
          value,
          objectScope,
          componentScope
        );
      };

      const ConnectionsType = QmlWeb.getConstructor(
        "QtQml",
        "2.0",
        "Connections"
      );

      if (
        ConnectionsType &&
        !ConnectionsType.prototype.__scadaSkipDuplicateReconnect
      ) {
        const originalReconnect = ConnectionsType.prototype.$reconnectTarget;

        ConnectionsType.prototype.$reconnectTarget = function() {
          const entries = Object.values(this.$connections || {});
          const sameTarget = this.target === this.$old_target;
          const alreadyConnected =
            entries.length > 0 &&
            entries.every(entry => Boolean(entry._currentConnection));

          if (sameTarget && alreadyConnected) {
            return;
          }

          return originalReconnect.call(this);
        };

        ConnectionsType.prototype.__scadaSkipDuplicateReconnect = true;
      }

      QmlWeb.__scadaModernSignalHandlerCompatibility = true;
      console.log("[SCADA Bridge] modern Connections compatibility активна");
      send("scada-event", {
        message: "[bridge] modern Connections compatibility активна"
      });
    }

    function createScadaBridgeContext() {
      if (!window.QmlWeb || !QmlWeb.Signal || !QmlWeb.QObject) {
        throw new Error("[SCADA Bridge] QmlWeb Signal/QObject недоступны");
      }

      const inputObject = new QmlWeb.QObject(null);

      inputObject.schemaUpdate = QmlWeb.Signal.signal([
        { type: "int", name: "catId" },
        { type: "string", name: "elementName" },
        { type: "string", name: "parameterName" },
        { type: "var", name: "parameterValue" },
        { type: "string", name: "groupParamName" }
      ], { obj: inputObject });

      const subscriptions = new Set();

      function asTagList(value) {
        if (Array.isArray(value)) return value;
        if (value === undefined || value === null || value === "") return [];
        return [value];
      }

      function reportSubscriptions() {
        send("scada-subscriptions", {
          count: subscriptions.size,
          tags: Array.from(subscriptions)
        });
      }

      inputObject.subscribe = function(value) {
        for (const tag of asTagList(value)) {
          subscriptions.add(String(tag));
        }

        reportSubscriptions();
        console.log(
          "[SCADA Bridge] subscribe:",
          Array.from(subscriptions).join(", ")
        );
        send("scada-event", {
          message:
            "[input] subscribe: " + Array.from(subscriptions).join(", ")
        });
        return true;
      };

      inputObject.unsubscribe = function(value) {
        for (const tag of asTagList(value)) {
          subscriptions.delete(String(tag));
        }

        reportSubscriptions();
        console.log(
          "[SCADA Bridge] unsubscribe:",
          Array.from(subscriptions).join(", ")
        );
        return true;
      };

      inputObject.pushTag = function(
        catId,
        elementName,
        parameterName,
        parameterValue,
        groupParamName
      ) {
        const name = String(elementName || "");
        const parameter = String(parameterName || "");

        send("scada-event", {
          message:
            "[input] emit schemaUpdate " +
            name + "." + parameter + " = " + String(parameterValue)
        });

        console.log(
          "[SCADA Bridge] emit schemaUpdate:",
          name,
          parameter,
          parameterValue
        );

        inputObject.schemaUpdate(
          Number(catId) || 0,
          name,
          parameter,
          parameterValue,
          String(groupParamName || "")
        );
      };

      const constants = {
        Unit: "",
        L1: 0,
        H1: 0,
        L2: 0,
        H2: 0,
        L3: 0,
        H3: 100
      };

      const activeSessionObject = {
        isExam() {
          return false;
        },

        raiseEvent(eventType, payload) {
          send("scada-event", {
            message:
              "[activeSession] " +
              String(eventType) + " " + JSON.stringify(payload || {})
          });
          return true;
        }
      };

      const globalsObject = {
        powerControlLostBit: 0,
        conModulePowerBit: 10,
        conModuleControlBit: 11,
        conModuleConnectBit: 12,
        conModuleNotBrakeBit: 13,
        fExternalFaultBit: 15,
        fInaccurateSignalBit: 16,
        fNotUnderSystemControlBit: 17,
        fInvalidDataBit: 18,
        fOldDataBit: 19,
        fDerivedFaultBit: 20,
        fExceptionalSourceBit: 21,
        isExam() {
          return activeSessionObject.isExam();
        }
      };

      const controllerObject = {
        getConstant(elementName, key) {
          void elementName;
          return Object.prototype.hasOwnProperty.call(constants, key)
            ? constants[key]
            : 0;
        },

        sendSignalToUpdate(elementName, parameterName, value) {
          send("scada-event", {
            message:
              "[controller] " +
              String(elementName) + "." +
              String(parameterName) + " = " + String(value)
          });

          inputObject.pushTag(
            0,
            elementName,
            parameterName,
            value,
            ""
          );
          return true;
        },

        getActiveSession() {
          return activeSessionObject;
        },

        get_current_user() {
          return { username: "web-operator", role: "operator" };
        },

        getDataSender() {
          return null;
        }
      };

      function uiAction(action, args) {
        send("scada-event", {
          message:
            "[mdiAreaWidget] " + action + "(" +
            args.map(value => String(value)).join(", ") + ")"
        });
        return true;
      }

      const mdiAreaWidgetObject = {
        changeQmlContainerContextByName(...args) {
          return uiAction("changeQmlContainerContextByName", args);
        },
        changeQmlContainerContextByUrl(...args) {
          return uiAction("changeQmlContainerContextByUrl", args);
        },
        changeQmlContainerContextByIndex(...args) {
          return uiAction("changeQmlContainerContextByIndex", args);
        },
        createQmlPopup(...args) {
          return uiAction("createQmlPopup", args);
        },
        createControlWndPopup(...args) {
          return uiAction("createControlWndPopup", args);
        },
        closeQmlPopup(...args) {
          return uiAction("closeQmlPopup", args);
        },
        closeQmlPopupDelay(...args) {
          return uiAction("closeQmlPopupDelay", args);
        },
        resizeQmlPopup(...args) {
          return uiAction("resizeQmlPopup", args);
        },
        openViewedContours(...args) {
          return uiAction("openViewedContours", args);
        },
        openTagManager(...args) {
          return uiAction("openTagManager", args);
        },
        openDocsTypeInfo(...args) {
          return uiAction("openDocsTypeInfo", args);
        },
        openConnectedFrames(...args) {
          return uiAction("openConnectedFrames", args);
        },
        openTrendView(...args) {
          return uiAction("openTrendView", args);
        },
        openInterlocking(...args) {
          return uiAction("openInterlocking", args);
        },
        callNonScada(...args) {
          return uiAction("callNonScada", args);
        },
        writeQmlUtilityData(...args) {
          return uiAction("writeQmlUtilityData", args);
        },
        editCircuitScheme(...args) {
          return uiAction("editCircuitScheme", args);
        },
        getSignalName(...args) {
          uiAction("getSignalName", args);
          return "";
        }
      };

      const contextMenu = {
        buildMenu(items) {
          console.log(
            "[SCADA Bridge] context menu:",
            Array.isArray(items) ? items.length : 0,
            "items"
          );
        },
        popup() {
          console.log("[SCADA Bridge] context menu popup");
        }
      };

      const fContainerObject = {
        containerId: "qmlweb-browser",
        ctxMenu: contextMenu,
        exportFile() {
          return false;
        }
      };

      const fireManagerObject = {
        revision: 0,
        markersForFrame() {
          return [];
        },
        badgesForFrame() {
          return [];
        },
        openActions() {
          return false;
        }
      };

      // Оставляем их в window только для отладки в DevTools.
      // QML ниже получает их НЕ отсюда, а через явный root context.
      window.input = inputObject;
      window.controller = controllerObject;
      window.activeSession = activeSessionObject;
      window.mdiAreaWidget = mdiAreaWidgetObject;
      window.fContainer = fContainerObject;
      window.fireManager = fireManagerObject;
      window.Globals = globalsObject;
      window.ConditionalIcon = null;

      window.scadaBridge = {
        input: inputObject,
        controller: controllerObject,
        activeSession: activeSessionObject,
        mdiAreaWidget: mdiAreaWidgetObject,
        subscriptions
      };

      window.addEventListener("message", event => {
        const data = event.data;
        if (
          !data ||
          data.source !== "qmlweb-studio" ||
          data.type !== "scada-update"
        ) {
          return;
        }

        inputObject.pushTag(
          data.catId,
          data.elementName,
          data.parameterName,
          data.parameterValue,
          data.groupParamName
        );
      });

      reportSubscriptions();
      console.log("[SCADA Bridge] root context подготовлен");

      return {
        input: inputObject,
        controller: controllerObject,
        activeSession: activeSessionObject,
        mdiAreaWidget: mdiAreaWidgetObject,
        fContainer: fContainerObject,
        fireManager: fireManagerObject,
        Globals: globalsObject,
        ConditionalIcon: null
      };
    }

    function loadFileWithContext(engine, file, contextProperties) {
      if (!engine.$basePathA) {
        engine.$basePathA = document.createElement("a");
      }

      engine.$basePathA.href = engine.extractBasePath(file);
      engine.$basePath = engine.$basePathA.href;

      const fileName = engine.extractFileName(file);
      const tree = engine.loadComponent(engine.$resolvePath(fileName));

      if (!tree) {
        throw new Error("Не удалось загрузить QML-компонент " + file);
      }

      QmlWeb.engine = engine;

      const QMLComponent = QmlWeb.getConstructor(
        "QtQml",
        "2.0",
        "Component"
      );

      const rootContext = Object.assign(Object.create(null), contextProperties);
      const component = new QMLComponent({
        object: tree,
        parent: null,
        context: rootContext
      });

      engine.loadImports(tree.$imports, undefined, component.importContextId);
      component.$basePath = engine.$basePath;
      component.$imports = tree.$imports;
      component.$file = file;

      engine.rootObject = component.$createObject(null);

      if (engine.rootObject && engine.rootObject.dom) {
        engine.domTarget.appendChild(engine.rootObject.dom);
      }

      engine.$initializePropertyBindings();
      engine.start();
      engine.updateGeometry();
      engine.callCompletedSignals();

      return component;
    }

    // QmlWeb 0.3 cannot execute modern assigned signal handlers such as:
    //   onClicked: function(mouse) { ... }
    // Its internal connectSignal() treats the anonymous function as a JS
    // statement and throws "Function statements require a function name".
    //
    // Keep the source project untouched and normalize only the runtime copy:
    //   onClicked: function(mouse) { ... }  ->  onClicked: { ... }
    // QmlWeb then injects the signal parameters (mouse, wheel, index, ...)
    // into the handler exactly as it already does for classic QML syntax.
    function normalizeAssignedFunctionHandlers(source, fileName) {
      const edits = [];
      const length = source.length;

      const isSpace = ch =>
        ch === " " ||
        ch === String.fromCharCode(9) ||
        ch === String.fromCharCode(10) ||
        ch === String.fromCharCode(13);

      const isUpper = ch => {
        if (!ch) return false;
        const code = ch.charCodeAt(0);
        return code >= 65 && code <= 90;
      };

      const isIdentifier = ch => {
        if (!ch) return false;
        const code = ch.charCodeAt(0);
        return (
          code >= 48 && code <= 57 ||
          code >= 65 && code <= 90 ||
          code >= 97 && code <= 122 ||
          ch === "_" ||
          ch === "$"
        );
      };

      function skipQuoted(index, quote) {
        index += 1;
        while (index < length) {
          if (source[index] === String.fromCharCode(92)) {
            index += 2;
            continue;
          }
          if (source[index] === quote) return index + 1;
          index += 1;
        }
        return index;
      }

      function skipLineComment(index) {
        index += 2;
        while (
          index < length &&
          source[index] !== String.fromCharCode(10) &&
          source[index] !== String.fromCharCode(13)
        ) {
          index += 1;
        }
        return index;
      }

      function skipBlockComment(index) {
        index += 2;
        while (index + 1 < length) {
          if (source[index] === "*" && source[index + 1] === "/") {
            return index + 2;
          }
          index += 1;
        }
        return length;
      }

      function skipSpaces(index) {
        while (index < length && isSpace(source[index])) index += 1;
        return index;
      }

      function findClosingParen(index) {
        let depth = 0;
        while (index < length) {
          const ch = source[index];
          const next = source[index + 1];

          if (ch === '"' || ch === "'") {
            index = skipQuoted(index, ch);
            continue;
          }
          if (ch === "/" && next === "/") {
            index = skipLineComment(index);
            continue;
          }
          if (ch === "/" && next === "*") {
            index = skipBlockComment(index);
            continue;
          }
          if (ch === "(") depth += 1;
          if (ch === ")") {
            depth -= 1;
            if (depth === 0) return index;
          }
          index += 1;
        }
        return -1;
      }

      let i = 0;
      while (i < length) {
        const ch = source[i];
        const next = source[i + 1];

        if (ch === '"' || ch === "'") {
          i = skipQuoted(i, ch);
          continue;
        }
        if (ch === "/" && next === "/") {
          i = skipLineComment(i);
          continue;
        }
        if (ch === "/" && next === "*") {
          i = skipBlockComment(i);
          continue;
        }

        if (ch !== "o" || next !== "n" || !isUpper(source[i + 2])) {
          i += 1;
          continue;
        }

        let cursor = i + 3;
        while (cursor < length && isIdentifier(source[cursor])) cursor += 1;
        cursor = skipSpaces(cursor);

        if (source[cursor] !== ":") {
          i += 1;
          continue;
        }

        cursor = skipSpaces(cursor + 1);
        const functionStart = cursor;

        if (source.slice(cursor, cursor + 8) !== "function") {
          i += 1;
          continue;
        }

        const afterFunction = source[cursor + 8];
        if (afterFunction && isIdentifier(afterFunction)) {
          i += 1;
          continue;
        }

        cursor = skipSpaces(cursor + 8);
        if (source[cursor] !== "(") {
          i += 1;
          continue;
        }

        const closingParen = findClosingParen(cursor);
        if (closingParen < 0) {
          i += 1;
          continue;
        }

        cursor = skipSpaces(closingParen + 1);
        if (source[cursor] !== "{") {
          i += 1;
          continue;
        }

        edits.push({ start: functionStart, end: cursor });
        i = cursor + 1;
      }

      if (edits.length === 0) return source;

      let normalized = source;
      for (let editIndex = edits.length - 1; editIndex >= 0; editIndex -= 1) {
        const edit = edits[editIndex];
        normalized =
          normalized.slice(0, edit.start) +
          normalized.slice(edit.end);
      }

      console.log(
        "[QML compat] " + fileName +
        ": converted " + edits.length +
        " assigned function handler" + (edits.length === 1 ? "" : "s")
      );

      return normalized;
    }

    function registerVirtualFiles() {
      QmlWeb.urlContentCache = QmlWeb.urlContentCache || {};

      for (const [fileName, source] of Object.entries(projectFiles)) {
        QmlWeb.urlContentCache[virtualBase + fileName] =
          fileName.endsWith(".qml")
            ? normalizeAssignedFunctionHandlers(source, fileName)
            : source;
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

        if (scadaMode) {
          installModernSignalHandlerCompatibility();
        }

        const scadaContext = scadaMode
          ? createScadaBridgeContext()
          : null;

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

        if (scadaContext) {
          loadFileWithContext(
            engine,
            virtualBase + entryFile,
            scadaContext
          );
        } else {
          engine.loadFile(virtualBase + entryFile);
        }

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
