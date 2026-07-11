# Локальный QmlWeb runtime

По умолчанию playground пытается загрузить `/vendor/qmlweb.js`, а при отсутствии использует CDN.

Чтобы работать с собственной сборкой движка:

```bash
npm run engine:local -- ../qmlweb/lib/qmlweb.js
```

Файл `qmlweb.js` намеренно не включён в этот starter: он принадлежит исходному проекту QmlWeb и должен быть получен из вашей сборки или npm-релиза.
