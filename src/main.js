import "./style.css";
import { createPreviewDocument } from "./preview-frame.js";
import { examples, defaultExampleId } from "./examples.js";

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
          <button id="export-button" class="button button-secondary" type="button">Экспорт</button>
          <button id="reset-button" class="button button-secondary" type="button">Сбросить</button>
          <button id="run-button" class="button button-primary" type="button">Запустить</button>
          <input id="project-file-input" type="file" accept=".qmlweb.json,application/json" hidden />
        </div>
      </div>
    </header>

    <section class="test-note" id="test-note"></section>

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

          <textarea id="editor" aria-label="Редактор QML" spellcheck="false"></textarea>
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

const editor = document.querySelector("#editor");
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
const activeFileLabel = document.querySelector("#active-file-label");
const fileList = document.querySelector("#file-list");
const addFileButton = document.querySelector("#add-file");
const deleteFileButton = document.querySelector("#delete-file");
const importButton = document.querySelector("#import-button");
const exportButton = document.querySelector("#export-button");
const projectFileInput = document.querySelector("#project-file-input");
const problemsList = document.querySelector("#problems-list");
const problemsCount = document.querySelector("#problems-count");

let currentExampleId = localStorage.getItem(EXAMPLE_KEY) || defaultExampleId;
if (!examples[currentExampleId]) currentExampleId = defaultExampleId;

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
  editor.value = projectFiles[activeFile] || "";
  deleteFileButton.disabled = activeFile === "Main.qml";
  renderFileList();
}

function setEditorSelection(line = 1, column = 1) {
  const lines = editor.value.split("\n");
  const safeLine = Math.max(1, Math.min(line, lines.length));
  const lineStart = lines
    .slice(0, safeLine - 1)
    .reduce((total, current) => total + current.length + 1, 0);

  const safeColumn = Math.max(
    1,
    Math.min(column, (lines[safeLine - 1] || "").length + 1)
  );

  const offset = lineStart + safeColumn - 1;

  editor.focus();
  editor.setSelectionRange(offset, offset);
  editor.scrollTop = Math.max(0, (safeLine - 4) * 24);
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
}

function saveActiveFile() {
  projectFiles[activeFile] = editor.value;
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

editor.addEventListener("input", () => {
  projectFiles[activeFile] = editor.value;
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
});

editor.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    runPreview();
  }

  if (event.key === "Tab") {
    event.preventDefault();

    const start = editor.selectionStart;
    const end = editor.selectionEnd;

    editor.setRangeText("    ", start, end, "end");
    editor.dispatchEvent(new Event("input"));
  }
});

exampleSelect.addEventListener("change", () => {
  currentExampleId = exampleSelect.value;
  localStorage.setItem(EXAMPLE_KEY, currentExampleId);
  resetProjectFromExample();
  updateTestNote();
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
      fit: fitPreview.checked
    }
  );
}

window.addEventListener("message", event => {
  if (event.source !== preview.contentWindow) return;

  const data = event.data;

  if (!data || data.source !== "qmlweb-preview") {
    return;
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

runButton.addEventListener("click", runPreview);

resetButton.addEventListener("click", () => {
  resetProjectFromExample();
  saveState.textContent = "Проект сброшен";
  runPreview();
});


exportButton.addEventListener("click", downloadProject);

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

updateTestNote();
renderEditor();
runPreview();
