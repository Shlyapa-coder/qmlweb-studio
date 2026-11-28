import "./style.css";
import { basicSetup, EditorView } from "codemirror";
import { EditorState } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { indentUnit, StreamLanguage } from "@codemirror/language";
import { indentWithTab } from "@codemirror/commands";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { oneDark } from "@codemirror/theme-one-dark";
import { createPreviewDocument } from "./preview-frame.js";
import { examples, defaultExampleId } from "./examples.js";
import JSZip from "jszip";

const PROJECT_KEY = "qmlweb-studio-project-files-v2";
const ACTIVE_FILE_KEY = "qmlweb-studio-active-file";
const EXAMPLE_KEY = "qmlweb-studio-example";
const AUTO_RUN_KEY = "qmlweb-studio-auto-run";
const VIEWPORT_WIDTH_KEY = "qmlweb-studio-viewport-width";
const VIEWPORT_HEIGHT_KEY = "qmlweb-studio-viewport-height";
const FIT_PREVIEW_KEY = "qmlweb-studio-fit-preview";

const app = document.querySelector("#app");

const exampleOptions = Object.entries(examples)
  .map(([id, example]) => `<option value="${id}">${example.name}</option>`)
  .join("");

app.innerHTML = `
  <main class="studio">
    <header class="topbar">
      <div>
        <div class="eyebrow">QMLWEB 2.0 · PROJECT WORKSPACE</div>
        <h1>QML Web Studio</h1>
      </div>

      <div class="toolbar">
        <label class="field">
          <span>Пример</span>
          <select id="example-select">${exampleOptions}</select>
        </label>

        <div class="viewport-fields" aria-label="Размер QML viewport">
          <label class="field field-compact">
            <span>Ширина</span>
            <input id="viewport-width" type="number" min="100" max="2000" step="10" />
          </label>

          <span class="viewport-separator">×</span>

          <label class="field field-compact">
            <span>Высота</span>
            <input id="viewport-height" type="number" min="100" max="2000" step="10" />
          </label>
        </div>

        <button
          id="sync-viewport-button"
          class="button button-secondary button-compact"
          type="button"
          title="Взять width и height из Main.qml"
        >Из QML</button>

        <label class="toggle">
          <input id="fit-preview" type="checkbox" />
          <span>Вписать</span>
        </label>

        <label class="toggle">
          <input id="auto-run" type="checkbox" />
          <span>Автозапуск</span>
        </label>

        <div class="actions">
          <button id="import-button" class="button button-secondary" type="button">Импорт</button>
          <button id="export-button" class="button button-secondary" type="button">Экспорт проекта</button>
          <button id="export-web-button" class="button button-secondary" type="button">Экспорт сайта</button>
          <button id="reset-button" class="button button-secondary" type="button">Сбросить</button>
          <button id="run-button" class="button button-primary" type="button">Запустить</button>
          <input id="project-file-input" type="file" accept=".qmlweb.json,application/json" hidden />
        </div>
      </div>
    </header>

    <section class="test-note" id="test-note"></section>

    <section id="scada-panel" class="scada-panel" hidden>
      <div class="panel-header">
        <span>SCADA Bridge</span>
        <span id="scada-subscriptions" class="status status-idle">0 подписок</span>
      </div>

      <div class="scada-controls">
        <label class="field scada-field scada-field-kks">
          <span>KKS / элемент</span>
          <input id="scada-element-name" type="text" value="H1HLB50CS001A" />
        </label>

        <label class="field scada-field">
          <span>Параметр</span>
          <input id="scada-parameter-name" type="text" value="XQ01" />
        </label>

        <label class="field scada-field">
          <span>Значение</span>
          <input id="scada-parameter-value" type="text" value="42.5" />
        </label>

        <button
          id="scada-send-update"
          class="button button-primary"
          type="button"
        >Отправить тег</button>
      </div>
    </section>

    <section class="workspace">
      <article class="panel editor-panel">
        <div class="panel-header">
          <span id="active-file-label">Main.qml</span>
          <span id="save-state" class="status">Сохранено локально</span>
        </div>

        <div class="editor-workspace">
          <aside class="file-sidebar">
            <div class="file-sidebar-header">
              <span>Файлы</span>
              <div class="file-actions">
                <button id="add-file" class="icon-button" type="button" title="Добавить QML-файл">+</button>
                <button id="delete-file" class="icon-button icon-button-danger" type="button" title="Удалить файл">−</button>
              </div>
            </div>

            <div id="file-list" class="file-list"></div>

            <div class="file-sidebar-note">
              qmldir создаётся автоматически.
            </div>
          </aside>

          <div id="editor" aria-label="Редактор QML"></div>
        </div>
      </article>

      <article class="panel preview-panel">
        <div class="panel-header">
          <span>Preview</span>
          <span id="runtime-state" class="status status-idle">Ожидание</span>
        </div>

        <iframe
          id="preview"
          title="QML preview"
          sandbox="allow-scripts allow-same-origin"
        ></iframe>
      </article>
    </section>

    <section class="problems-panel">
      <div class="panel-header">
        <span>Problems</span>
        <span id="problems-count" class="status">0</span>
      </div>

      <div id="problems-list" class="problems-list">
        <div class="problem-empty">Ошибок нет.</div>
      </div>
    </section>

    <section class="console-panel">
      <div class="panel-header">
        <span>Runtime</span>
        <button id="clear-console" class="text-button" type="button">Очистить</button>
      </div>

      <pre id="console-output">Готово к запуску.</pre>
    </section>
  </main>
`;

const editorHost = document.querySelector("#editor");
const preview = document.querySelector("#preview");
const runButton = document.querySelector("#run-button");
const resetButton = document.querySelector("#reset-button");
const clearConsoleButton = document.querySelector("#clear-console");
const consoleOutput = document.querySelector("#console-output");
const runtimeState = document.querySelector("#runtime-state");
const saveState = document.querySelector("#save-state");
const exampleSelect = document.querySelector("#example-select");
const testNote = document.querySelector("#test-note");
const autoRun = document.querySelector("#auto-run");
const fitPreview = document.querySelector("#fit-preview");
const viewportWidth = document.querySelector("#viewport-width");
const viewportHeight = document.querySelector("#viewport-height");
const syncViewportButton = document.querySelector("#sync-viewport-button");
const activeFileLabel = document.querySelector("#active-file-label");
const fileList = document.querySelector("#file-list");
const addFileButton = document.querySelector("#add-file");
const deleteFileButton = document.querySelector("#delete-file");
const importButton = document.querySelector("#import-button");
const exportButton = document.querySelector("#export-button");
const exportWebButton = document.querySelector("#export-web-button");
const projectFileInput = document.querySelector("#project-file-input");
const problemsList = document.querySelector("#problems-list");
const problemsCount = document.querySelector("#problems-count");
const scadaElementName = document.querySelector("#scada-element-name");
const scadaParameterName = document.querySelector("#scada-parameter-name");
const scadaParameterValue = document.querySelector("#scada-parameter-value");
const scadaSendUpdate = document.querySelector("#scada-send-update");
const scadaSubscriptions = document.querySelector("#scada-subscriptions");
const scadaPanel = document.querySelector("#scada-panel");

let currentExampleId = localStorage.getItem(EXAMPLE_KEY) || defaultExampleId;
if (!examples[currentExampleId]) currentExampleId = defaultExampleId;

function isScadaMode() {
  return Boolean(examples[currentExampleId]?.scada);
}

function updateScadaPanelVisibility() {
  const enabled = isScadaMode();
  scadaPanel.hidden = !enabled;

  if (!enabled) {
    scadaSubscriptions.textContent = "0 подписок";
    scadaSubscriptions.className = "status status-idle";
  }
}

function cloneFiles(files) {
  return JSON.parse(JSON.stringify(files));
}

function filesForExample(exampleId) {
  const example = examples[exampleId];

  if (example.files) {
    return cloneFiles(example.files);
  }

  return {
    "Main.qml": example.qml
  };
}

function readStoredProject() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROJECT_KEY) || "null");

    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      typeof parsed["Main.qml"] === "string"
    ) {
      return parsed;
    }
  } catch (_) {
    // Fall back to the selected example.
  }

  return filesForExample(currentExampleId);
}

let projectFiles = readStoredProject();
let activeFile = localStorage.getItem(ACTIVE_FILE_KEY) || "Main.qml";
let diagnostics = [];
let editorView;
let isProgrammaticEditorUpdate = false;

if (typeof projectFiles[activeFile] !== "string") {
  activeFile = "Main.qml";
}

exampleSelect.value = currentExampleId;
autoRun.checked = localStorage.getItem(AUTO_RUN_KEY) === "true";
fitPreview.checked = localStorage.getItem(FIT_PREVIEW_KEY) !== "false";
viewportWidth.value = localStorage.getItem(VIEWPORT_WIDTH_KEY) || "560";
viewportHeight.value = localStorage.getItem(VIEWPORT_HEIGHT_KEY) || "360";

let saveTimer;
let autoRunTimer;


const qmlKeywords = new Set([
  "as",
  "default",
  "else",
  "enum",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "new",
  "on",
  "pragma",
  "property",
  "readonly",
  "required",
  "return",
  "signal",
  "switch",
  "this",
  "typeof",
  "var",
  "while"
]);

const qmlLiterals = new Set([
  "false",
  "null",
  "true",
  "undefined"
]);

const qmlLanguage = StreamLanguage.define({
  startState() {
    return {
      blockComment: false
    };
  },

  token(stream, state) {
    if (state.blockComment) {
      if (stream.skipTo("*/")) {
        stream.match("*/");
        state.blockComment = false;
      } else {
        stream.skipToEnd();
      }

      return "comment";
    }

    if (stream.match("//")) {
      stream.skipToEnd();
      return "comment";
    }

    if (stream.match("/*")) {
      state.blockComment = true;
      return "comment";
    }

    if (stream.match(/"(?:[^"\\]|\\.)*"?/)) {
      return "string";
    }

    if (stream.match(/'(?:[^'\\]|\\.)*'?/)) {
      return "string";
    }

    if (stream.match(/(?:0x[\da-fA-F]+|\d+(?:\.\d+)?)/)) {
      return "number";
    }

    if (stream.match(/[A-Za-z_][A-Za-z0-9_]*/)) {
      const value = stream.current();

      if (qmlKeywords.has(value)) {
        return "keyword";
      }

      if (qmlLiterals.has(value)) {
        return "bool";
      }

      if (/^[A-Z]/.test(value)) {
        return "typeName";
      }

      if (stream.peek() === ":") {
        return "propertyName";
      }

      return "variableName";
    }

    if (stream.match(/[+\-*/%=!<>?:&|.^~]+/)) {
      return "operator";
    }

    stream.next();
    return null;
  }
});

function getEditorValue() {
  return editorView?.state.doc.toString() || "";
}

function setEditorValue(value) {
  if (!editorView) {
    return;
  }

  isProgrammaticEditorUpdate = true;

  editorView.dispatch({
    changes: {
      from: 0,
      to: editorView.state.doc.length,
      insert: value
    },
    selection: {
      anchor: 0
    }
  });

  isProgrammaticEditorUpdate = false;
}

function handleEditorDocumentChange() {
  if (isProgrammaticEditorUpdate) {
    return;
  }

  projectFiles[activeFile] = getEditorValue();
  saveState.textContent = "Сохранение…";

  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persistProject();
    saveState.textContent = "Сохранено локально";
  }, 250);

  if (autoRun.checked) {
    clearTimeout(autoRunTimer);
    autoRunTimer = setTimeout(runPreview, 700);
  }
}

function createEditor() {
  editorView = new EditorView({
    parent: editorHost,
    state: EditorState.create({
      doc: "",
      extensions: [
        basicSetup,
        oneDark,
        qmlLanguage,
        lintGutter(),
        indentUnit.of("    "),
        keymap.of([indentWithTab]),
        EditorView.lineWrapping,
        EditorView.updateListener.of(update => {
          if (update.docChanged) {
            handleEditorDocumentChange();
          }
        }),
        EditorView.theme({
          "&": {
            height: "100%",
            minHeight: "560px",
            backgroundColor: "#090e17"
          },
          ".cm-scroller": {
            overflow: "auto",
            fontFamily:
              '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
            fontSize: "14px",
            lineHeight: "1.62"
          },
          ".cm-content": {
            minHeight: "560px",
            padding: "16px 0"
          },
          ".cm-gutters": {
            backgroundColor: "#090e17",
            borderRight: "1px solid #20293a",
            color: "#475569"
          },
          ".cm-activeLineGutter": {
            backgroundColor: "#111827"
          },
          ".cm-activeLine": {
            backgroundColor: "rgba(37, 99, 235, 0.08)"
          },
          ".cm-selectionBackground": {
            backgroundColor: "rgba(59, 130, 246, 0.28) !important"
          }
        })
      ]
    })
  });
}

function offsetForLocation(document, line = 1, column = 1) {
  const safeLine = Math.max(1, Math.min(line, document.lines));
  const lineInfo = document.line(safeLine);
  const safeColumn = Math.max(
    1,
    Math.min(column, lineInfo.length + 1)
  );

  return lineInfo.from + safeColumn - 1;
}

function updateEditorDiagnostics() {
  if (!editorView) {
    return;
  }

  const editorDiagnostics = diagnostics
    .filter(item => item.fileName === activeFile)
    .map(item => {
      const from = offsetForLocation(
        editorView.state.doc,
        Number.isFinite(item.line) ? item.line : 1,
        Number.isFinite(item.column) ? item.column : 1
      );

      return {
        from,
        to: Math.min(from + 1, editorView.state.doc.length),
        severity: "error",
        message: item.message || "Ошибка QML"
      };
    });

  editorView.dispatch(
    setDiagnostics(editorView.state, editorDiagnostics)
  );
}

function persistProject() {
  localStorage.setItem(PROJECT_KEY, JSON.stringify(projectFiles));
  localStorage.setItem(ACTIVE_FILE_KEY, activeFile);
}

function createProjectManifest() {
  const viewport = getViewport();

  return {
    format: "qmlweb-studio-project",
    version: 1,
    name: "qmlweb-project",
    entryFile: "Main.qml",
    activeFile,
    viewport,
    fitPreview: fitPreview.checked,
    files: cloneFiles(projectFiles)
  };
}

function downloadProject() {
  saveActiveFile();

  const manifest = createProjectManifest();
  const blob = new Blob(
    [JSON.stringify(manifest, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${manifest.name}.qmlweb.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 0);
  appendConsole("Проект экспортирован.");
}

function escapeInlineScript(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function buildStandaloneIndex(manifest) {
  const files = JSON.stringify(manifest.files).replace(/</g, "\\u003c");
  const viewport = manifest.viewport || { width: 560, height: 360 };

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${manifest.name}</title>

  <style>
    * { box-sizing: border-box; }

    html, body {
      width: 100%;
      min-height: 100%;
      margin: 0;
      background: #0b1020;
    }

    body {
      display: grid;
      place-items: center;
      padding: 24px;
    }

    #qml-root {
      position: relative;
      width: ${viewport.width}px;
      height: ${viewport.height}px;
    }

    #loading {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      color: #cbd5e1;
      background: #0b1020;
      font: 600 15px system-ui, sans-serif;
      z-index: 10;
    }
  </style>
</head>

<body>
  <div id="loading">Загрузка QML-приложения…</div>
  <div id="qml-root"></div>

  <script src="./vendor/qt.js"><\/script>

  <script>
    const projectFiles = ${files};
    const entryFile = ${escapeInlineScript(manifest.entryFile || "Main.qml")};
    const virtualBase = "https://qmlweb.local/export/";

    function createQmldir(files) {
      return Object.keys(files)
        .filter(fileName => {
          if (fileName.includes("/")) return false;
          if (fileName === "Main.qml") return false;
          return /^[A-Z][A-Za-z0-9_]*\\.qml$/.test(fileName);
        })
        .map(fileName => {
          const componentName = fileName.slice(0, -4);
          return componentName + " 1.0 " + fileName;
        })
        .join("\\n");
    }

    function registerFiles() {
      QmlWeb.urlContentCache = QmlWeb.urlContentCache || {};
      const files = { ...projectFiles };

      if (!files.qmldir) {
        const generatedQmldir = createQmldir(files);
        if (generatedQmldir) files.qmldir = generatedQmldir;
      }

      for (const [fileName, source] of Object.entries(files)) {
        QmlWeb.urlContentCache[virtualBase + fileName] = source;
      }
    }

    try {
      if (!window.QmlWeb || !window.QmlWeb.QMLEngine) {
        throw new Error("QmlWeb не загрузился");
      }

      registerFiles();
      const root = document.getElementById("qml-root");
      const engine = new QmlWeb.QMLEngine(root);
      engine.loadFile(virtualBase + entryFile);
      document.getElementById("loading")?.remove();
    } catch (error) {
      const loading = document.getElementById("loading");
      if (loading) {
        loading.textContent = "Ошибка запуска: " + (error?.message || String(error));
      }
      console.error(error);
    }
  <\/script>
</body>
</html>`;
}

async function fetchRuntimeFile(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Не удалось загрузить ${path}`);
  return response.text();
}

async function exportStandaloneWebApp() {
  saveActiveFile();
  setRuntimeState("Экспорт…", "loading");
  appendConsole("Подготавливается standalone web-архив…");

  try {
    const manifest = createProjectManifest();
    const [qtRuntime, parserRuntime] = await Promise.all([
      fetchRuntimeFile("/vendor/qt.js"),
      fetchRuntimeFile("/vendor/qmlweb.parser.js")
    ]);

    const archive = new JSZip();
    archive.file("index.html", buildStandaloneIndex(manifest));
    archive.file("project.qmlweb.json", JSON.stringify(manifest, null, 2));
    archive.file("vendor/qt.js", qtRuntime);
    archive.file("vendor/qmlweb.parser.js", parserRuntime);

    const qmlFolder = archive.folder("qml");
    for (const [fileName, source] of Object.entries(projectFiles)) {
      qmlFolder.file(fileName, source);
    }

    archive.file(
      "README.txt",
      [
        "QML Web Studio standalone export",
        "",
        "Для локального запуска нужен HTTP-сервер.",
        "",
        "python3 -m http.server 8080",
        "",
        "Затем откройте http://localhost:8080"
      ].join("\\n")
    );

    const blob = await archive.generateAsync({
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: { level: 6 }
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${manifest.name}-web.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);

    setRuntimeState("Работает", "ready");
    appendConsole("Standalone web-архив экспортирован.");
  } catch (error) {
    setRuntimeState("Ошибка", "error");
    appendConsole(error instanceof Error ? error.message : String(error), "error");
  }
}

function validateImportedManifest(manifest) {
  if (!manifest || typeof manifest !== "object") {
    throw new Error("Файл проекта имеет неверный формат.");
  }

  if (manifest.format !== "qmlweb-studio-project") {
    throw new Error("Это не проект QML Web Studio.");
  }

  if (!manifest.files || typeof manifest.files !== "object") {
    throw new Error("В проекте отсутствует список файлов.");
  }

  if (typeof manifest.files["Main.qml"] !== "string") {
    throw new Error("В проекте отсутствует Main.qml.");
  }

  for (const [fileName, source] of Object.entries(manifest.files)) {
    if (!validateFileName(fileName)) {
      throw new Error(`Недопустимое имя файла: ${fileName}`);
    }

    if (typeof source !== "string") {
      throw new Error(`Содержимое ${fileName} должно быть текстом.`);
    }
  }

  return manifest;
}

async function importProjectFile(file) {
  const text = await file.text();
  const manifest = validateImportedManifest(JSON.parse(text));

  projectFiles = cloneFiles(manifest.files);

  activeFile =
    typeof manifest.activeFile === "string" &&
    typeof projectFiles[manifest.activeFile] === "string"
      ? manifest.activeFile
      : "Main.qml";

  if (manifest.viewport && typeof manifest.viewport === "object") {
    viewportWidth.value = String(
      clampViewportValue(manifest.viewport.width, 560)
    );

    viewportHeight.value = String(
      clampViewportValue(manifest.viewport.height, 360)
    );
  }

  if (typeof manifest.fitPreview === "boolean") {
    fitPreview.checked = manifest.fitPreview;
  }

  persistProject();

  localStorage.setItem(
    VIEWPORT_WIDTH_KEY,
    viewportWidth.value
  );

  localStorage.setItem(
    VIEWPORT_HEIGHT_KEY,
    viewportHeight.value
  );

  localStorage.setItem(
    FIT_PREVIEW_KEY,
    String(fitPreview.checked)
  );

  renderEditor();
  saveState.textContent = "Проект импортирован";
  clearConsole();
  appendConsole(
    `Проект импортирован · файлов: ${Object.keys(projectFiles).length}.`
  );
  runPreview();
}

function updateTestNote() {
  const example = examples[currentExampleId];
  testNote.innerHTML = `<strong>${example.name}:</strong> ${example.note}`;
}

function renderFileList() {
  fileList.innerHTML = "";

  Object.keys(projectFiles)
    .sort((left, right) => {
      if (left === "Main.qml") return -1;
      if (right === "Main.qml") return 1;
      return left.localeCompare(right);
    })
    .forEach(fileName => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `file-item${fileName === activeFile ? " is-active" : ""}`;
      button.textContent = fileName;
      button.title = fileName;

      button.addEventListener("click", () => {
        saveActiveFile();
        activeFile = fileName;
        persistProject();
        renderEditor();
      });

      fileList.appendChild(button);
    });
}

function renderEditor() {
  activeFileLabel.textContent = activeFile;
  setEditorValue(projectFiles[activeFile] || "");
  deleteFileButton.disabled = activeFile === "Main.qml";
  renderFileList();
  updateEditorDiagnostics();
}

function setEditorSelection(line = 1, column = 1) {
  if (!editorView) {
    return;
  }

  const offset = offsetForLocation(
    editorView.state.doc,
    line,
    column
  );

  editorView.dispatch({
    selection: {
      anchor: offset
    },
    effects: EditorView.scrollIntoView(offset, {
      y: "center"
    })
  });

  editorView.focus();
}

function openDiagnostic(diagnostic) {
  if (typeof projectFiles[diagnostic.fileName] !== "string") {
    return;
  }

  saveActiveFile();
  activeFile = diagnostic.fileName;
  persistProject();
  renderEditor();

  requestAnimationFrame(() => {
    setEditorSelection(
      Number.isFinite(diagnostic.line) ? diagnostic.line : 1,
      Number.isFinite(diagnostic.column) ? diagnostic.column : 1
    );
  });
}

function renderDiagnostics(items = []) {
  diagnostics = Array.isArray(items) ? items : [];
  problemsCount.textContent = String(diagnostics.length);
  problemsCount.className =
    diagnostics.length > 0
      ? "status status-error"
      : "status status-ready";

  problemsList.innerHTML = "";

  if (diagnostics.length === 0) {
    const empty = document.createElement("div");
    empty.className = "problem-empty";
    empty.textContent = "Ошибок нет.";
    problemsList.appendChild(empty);
    updateEditorDiagnostics();
    return;
  }

  diagnostics.forEach(diagnostic => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "problem-item";

    const location = [
      diagnostic.fileName || "Неизвестный файл",
      Number.isFinite(diagnostic.line) ? diagnostic.line : null,
      Number.isFinite(diagnostic.column) ? diagnostic.column : null
    ]
      .filter(value => value !== null && value !== undefined)
      .join(":");

    const locationElement = document.createElement("span");
    locationElement.className = "problem-location";
    locationElement.textContent = location;

    const messageElement = document.createElement("span");
    messageElement.className = "problem-message";
    messageElement.textContent =
      diagnostic.message || "Неизвестная ошибка QML";

    item.append(locationElement, messageElement);
    item.addEventListener("click", () => openDiagnostic(diagnostic));
    problemsList.appendChild(item);
  });

  updateEditorDiagnostics();
}

function saveActiveFile() {
  projectFiles[activeFile] = getEditorValue();
  persistProject();
}

function resetProjectFromExample() {
  projectFiles = filesForExample(currentExampleId);
  activeFile = "Main.qml";
  persistProject();
  renderEditor();
}

function validateFileName(fileName) {
  if (!fileName) return false;
  if (fileName.includes("..") || fileName.startsWith("/")) return false;

  return /^[A-Za-z_][A-Za-z0-9_/-]*\.qml$/.test(fileName);
}


exampleSelect.addEventListener("change", () => {
  currentExampleId = exampleSelect.value;
  localStorage.setItem(EXAMPLE_KEY, currentExampleId);
  resetProjectFromExample();
  updateTestNote();
  updateScadaPanelVisibility();
  syncViewportFromMainQml({ run: false, notify: false });
  runPreview();
});

autoRun.addEventListener("change", () => {
  localStorage.setItem(AUTO_RUN_KEY, String(autoRun.checked));
});

fitPreview.addEventListener("change", () => {
  localStorage.setItem(FIT_PREVIEW_KEY, String(fitPreview.checked));
  runPreview();
});

addFileButton.addEventListener("click", () => {
  const requestedName = window.prompt("Имя нового QML-файла", "Component.qml");
  const fileName = requestedName?.trim();

  if (!validateFileName(fileName)) {
    window.alert("Используй имя вроде Component.qml или components/Card.qml.");
    return;
  }

  if (typeof projectFiles[fileName] === "string") {
    window.alert("Файл с таким именем уже существует.");
    return;
  }

  projectFiles[fileName] = `import QtQuick 2.0

Rectangle {
    width: 240
    height: 120
    color: "#172033"
}
`;

  activeFile = fileName;
  persistProject();
  renderEditor();
  saveState.textContent = "Файл создан";
});

deleteFileButton.addEventListener("click", () => {
  if (activeFile === "Main.qml") return;

  if (!window.confirm(`Удалить ${activeFile}?`)) return;

  delete projectFiles[activeFile];
  activeFile = "Main.qml";
  persistProject();
  renderEditor();
  saveState.textContent = "Файл удалён";
});

function clampViewportValue(value, fallback) {
  const number = Number.parseInt(value, 10);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(2000, Math.max(100, number));
}

function getViewport() {
  return {
    width: clampViewportValue(viewportWidth.value, 560),
    height: clampViewportValue(viewportHeight.value, 360)
  };
}

function detectRootViewport(source) {
  const firstBrace = source.indexOf("{");

  if (firstBrace < 0) {
    return null;
  }

  const nextBrace = source.indexOf("{", firstBrace + 1);
  const rootHeader = source.slice(
    firstBrace + 1,
    nextBrace >= 0 ? nextBrace : source.length
  );

  const widthMatch = rootHeader.match(
    /^\s*width\s*:\s*(\d+(?:\.\d+)?)\s*$/m
  );

  const heightMatch = rootHeader.match(
    /^\s*height\s*:\s*(\d+(?:\.\d+)?)\s*$/m
  );

  if (!widthMatch || !heightMatch) {
    return null;
  }

  return {
    width: clampViewportValue(widthMatch[1], 560),
    height: clampViewportValue(heightMatch[1], 360)
  };
}

function syncViewportFromMainQml({ run = true, notify = true } = {}) {
  saveActiveFile();

  const detected = detectRootViewport(projectFiles["Main.qml"] || "");

  if (!detected) {
    if (notify) {
      appendConsole(
        "Не удалось найти числовые width и height в корневом элементе Main.qml.",
        "warn"
      );
    }

    return false;
  }

  viewportWidth.value = String(detected.width);
  viewportHeight.value = String(detected.height);

  localStorage.setItem(VIEWPORT_WIDTH_KEY, viewportWidth.value);
  localStorage.setItem(VIEWPORT_HEIGHT_KEY, viewportHeight.value);

  if (notify) {
    appendConsole(
      `Viewport взят из Main.qml: ${detected.width}×${detected.height}.`
    );
  }

  if (run) {
    runPreview();
  }

  return true;
}

function saveViewportAndRun() {
  const viewport = getViewport();

  viewportWidth.value = String(viewport.width);
  viewportHeight.value = String(viewport.height);

  localStorage.setItem(VIEWPORT_WIDTH_KEY, String(viewport.width));
  localStorage.setItem(VIEWPORT_HEIGHT_KEY, String(viewport.height));

  if (autoRun.checked) {
    clearTimeout(autoRunTimer);
    autoRunTimer = setTimeout(runPreview, 350);
  }
}

viewportWidth.addEventListener("change", saveViewportAndRun);
viewportHeight.addEventListener("change", saveViewportAndRun);

function setRuntimeState(label, kind) {
  runtimeState.textContent = label;
  runtimeState.className = `status status-${kind}`;
}

function clearConsole() {
  consoleOutput.textContent = "";
  consoleOutput.classList.remove("has-error");
}

function appendConsole(message, level = "log") {
  const prefix =
    level === "error"
      ? "[ERROR]"
      : level === "warn"
        ? "[WARN]"
        : "[LOG]";

  const nextLine = `${prefix} ${message}`;

  consoleOutput.textContent = consoleOutput.textContent
    ? `${consoleOutput.textContent}\n${nextLine}`
    : nextLine;

  if (level === "error") {
    consoleOutput.classList.add("has-error");
  }

  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

function sendScadaUpdate() {
  if (!isScadaMode()) {
    appendConsole("SCADA Bridge доступен только в SCADA-примере.", "warn");
    return;
  }

  const elementName = scadaElementName.value.trim();
  const parameterName = scadaParameterName.value.trim();
  const parameterValue = scadaParameterValue.value;

  if (!elementName || !parameterName) {
    appendConsole("SCADA: укажи KKS и параметр.", "warn");
    return;
  }

  if (!preview.contentWindow) {
    appendConsole("SCADA: Preview ещё не создан.", "warn");
    return;
  }

  preview.contentWindow.postMessage({
    source: "qmlweb-studio",
    type: "scada-update",
    catId: 0,
    elementName,
    parameterName,
    parameterValue,
    groupParamName: ""
  }, "*");

  appendConsole(
    `SCADA → ${elementName}.${parameterName} = ${parameterValue}`
  );
}

function runPreview() {
  saveActiveFile();

  if (typeof projectFiles["Main.qml"] !== "string") {
    setRuntimeState("Ошибка", "error");
    clearConsole();
    appendConsole("В проекте отсутствует Main.qml.", "error");
    return;
  }

  setRuntimeState("Проверка…", "loading");
  clearConsole();
  renderDiagnostics([]);

  const fileCount = Object.keys(projectFiles).length;
  appendConsole(`Создаётся QML runtime · файлов: ${fileCount}…`);

  preview.srcdoc = createPreviewDocument(
    projectFiles,
    "Main.qml",
    getViewport(),
    {
      fit: fitPreview.checked,
      scada: isScadaMode()
    }
  );
}

window.addEventListener("message", event => {
  if (event.source !== preview.contentWindow) return;

  const data = event.data;

  if (!data || data.source !== "qmlweb-preview") {
    return;
  }

  if (data.type === "scada-subscriptions") {
    const count = Number.isFinite(data.count) ? data.count : 0;
    scadaSubscriptions.textContent = `${count} подписок`;
    scadaSubscriptions.className =
      `status status-${count > 0 ? "ready" : "idle"}`;
  }

  if (data.type === "scada-event") {
    appendConsole(data.message || "SCADA event");
  }

  if (data.type === "diagnostics") {
    renderDiagnostics(data.items || []);

    if ((data.items || []).length > 0) {
      setRuntimeState("Ошибка", "error");
    }
  }

  if (data.type === "ready") {
    setRuntimeState("Работает", "ready");

    const source = data.engineSource?.includes("/vendor/")
      ? "локальный runtime"
      : "CDN runtime";

    const viewport = data.viewport
      ? `${Math.round(data.viewport.width)}×${Math.round(data.viewport.height)}`
      : "размер неизвестен";

    const scale = Number.isFinite(data.scale)
      ? ` · масштаб ${Math.round(data.scale * 100)}%`
      : "";

    const fileCount = Number.isFinite(data.fileCount)
      ? ` · файлов ${data.fileCount}`
      : "";

    appendConsole(
      `QML успешно запущен · ${source} · viewport ${viewport}${scale}${fileCount}.`
    );
  }

  if (data.type === "log") {
    appendConsole(data.message || "", data.level || "log");
  }

  if (data.type === "error") {
    setRuntimeState("Ошибка", "error");
    appendConsole(data.message || "Неизвестная ошибка QML", "error");
  }
});

syncViewportButton.addEventListener("click", () => {
  syncViewportFromMainQml();
});

scadaSendUpdate.addEventListener("click", sendScadaUpdate);

for (const input of [
  scadaElementName,
  scadaParameterName,
  scadaParameterValue
]) {
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      sendScadaUpdate();
    }
  });
}

editorHost.addEventListener(
  "keydown",
  event => {
    if (
      event.key === "Enter" &&
      (event.metaKey || event.ctrlKey) &&
      !event.altKey
    ) {
      event.preventDefault();
      event.stopPropagation();
      runPreview();
    }
  },
  true
);

runButton.addEventListener("click", runPreview);

resetButton.addEventListener("click", () => {
  resetProjectFromExample();
  syncViewportFromMainQml({ run: false, notify: false });
  saveState.textContent = "Проект сброшен";
  runPreview();
});


exportButton.addEventListener("click", downloadProject);
exportWebButton.addEventListener("click", exportStandaloneWebApp);

importButton.addEventListener("click", () => {
  projectFileInput.value = "";
  projectFileInput.click();
});

projectFileInput.addEventListener("change", async () => {
  const [file] = projectFileInput.files || [];

  if (!file) {
    return;
  }

  try {
    await importProjectFile(file);
  } catch (error) {
    setRuntimeState("Ошибка", "error");
    clearConsole();
    renderDiagnostics([]);
    appendConsole(
      error instanceof Error ? error.message : String(error),
      "error"
    );
  }
});

clearConsoleButton.addEventListener("click", clearConsole);

createEditor();
updateTestNote();
updateScadaPanelVisibility();
renderEditor();
runPreview();
