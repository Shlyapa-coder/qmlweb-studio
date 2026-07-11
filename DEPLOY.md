# Публикация QML Web Studio на GitHub Pages

## 1. Установить патч

Скопируйте содержимое архива в корень проекта.

## 2. Проверить production-сборку

```bash
npm run build
npm run preview
```

## 3. Отправить проект на GitHub

```bash
git add .
git commit -m "ci: deploy studio to GitHub Pages"
git push
```

## 4. Включить Pages

В репозитории GitHub:

1. Settings.
2. Pages.
3. Build and deployment.
4. Source: GitHub Actions.

После push в `main` workflow соберёт Vite-проект и опубликует папку `dist`.

`vite.config.js` автоматически использует:

- `/` для репозитория `<username>.github.io`;
- `/<repository>/` для обычного репозитория.
