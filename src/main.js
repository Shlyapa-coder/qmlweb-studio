import "./style.css";
import { sampleQml } from "./sample.js";
import { createPreviewDocument } from "./preview-frame.js";

const STORAGE_KEY = "qmlweb-studio-source";
const app = document.querySelector("#app");

app.innerHTML = `
  <main class="studio">
    <header class="topbar">
      <div>
        <div class="eyebrow">QMLWEB 2.0 · MVP</div>
        <h1>QML Web Studio</h1>
      </div>
      <div class="actions">
        <button id="reset-button" class="button button-secondary" type="button">Сбросить</button>
        <button id="run-button" class="button button-primary" type="button">Запустить</button>
      </div>
    </header>

    <section class="workspace">
      <article class="panel editor-panel">
        <div class="panel-header">
          <span>Main.qml</span>
          <span id="save-state" class="status">Сохранено локально</span>
        </div>
        <textarea id="editor" aria-label="Редактор QML" spellcheck="false"></textarea>
      </article>

      <article class="panel preview-panel">
        <div class="panel-header">
          <span>Preview</span>
          <span id="runtime-state" class="status status-idle">Ожидание</span>
        </div>
        <iframe id="preview" title="QML preview" sandbox="allow-scripts allow-same-origin"></iframe>
      </article>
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

editor.value = localStorage.getItem(STORAGE_KEY) || sampleQml;

let saveTimer;
editor.addEventListener("input", () => {
  saveState.textContent = "Сохранение…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, editor.value);
    saveState.textContent = "Сохранено локально";
  }, 250);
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

function setRuntimeState(label, kind) {
  runtimeState.textContent = label;
  runtimeState.className = `status status-${kind}`;
}

function writeConsole(message, isError = false) {
  consoleOutput.textContent = message;
  consoleOutput.classList.toggle("has-error", isError);
}

function runPreview() {
  setRuntimeState("Запуск…", "loading");
  writeConsole("Создаётся новый изолированный QML runtime…");
  preview.srcdoc = createPreviewDocument(editor.value);
}

window.addEventListener("message", event => {
  const data = event.data;
  if (!data || data.source !== "qmlweb-preview") return;

  if (data.type === "ready") {
    setRuntimeState("Работает", "ready");
    const dimensions = data.size ? ` Размер: ${data.size.width}×${data.size.height}.` : "";
    writeConsole(`QML успешно запущен.${dimensions}`);
  }

  if (data.type === "error") {
    setRuntimeState("Ошибка", "error");
    writeConsole(data.message || "Неизвестная ошибка QML", true);
  }
});

runButton.addEventListener("click", runPreview);
resetButton.addEventListener("click", () => {
  editor.value = sampleQml;
  localStorage.setItem(STORAGE_KEY, sampleQml);
  saveState.textContent = "Сброшено";
  runPreview();
});
clearConsoleButton.addEventListener("click", () => writeConsole("Консоль очищена."));

runPreview();
