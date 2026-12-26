<h1 align="center">opencode-websearch-fallback</h1>

<p align="center">
  <strong>Отказоустойчивая цепочка резервных провайдеров веб-поиска для <a href="https://opencode.ai">OpenCode</a>.</strong><br>
  Продолжайте поиск, даже если провайдер ограничил запросы, заблокирован, недоступен или просто ничего не нашёл.
</p>

<p align="center">
  <a href="LICENSE"><img alt="Лицензия: MIT" src="https://img.shields.io/badge/license-MIT-22c55e?style=flat-square"></a>
  <a href="https://opencode.ai/docs/build/plugins/"><img alt="Плагин OpenCode" src="https://img.shields.io/badge/OpenCode-plugin-111827?style=flat-square"></a>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-language-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <a href="https://github.com/vgraph/opencode-websearch-fallback/stargazers"><img alt="Звёзды GitHub" src="https://img.shields.io/github/stars/vgraph/opencode-websearch-fallback?style=flat-square&logo=github"></a>
</p>

<p align="center">
  <a href="README.md">English</a> | <a href="README.ru.md">Русский</a>
</p>

## Обзор

`opencode-websearch-fallback` — плагин для [OpenCode](https://opencode.ai), который добавляет новый провайдер веб-поиска **Fallback chain** (`fallback`). Вместо работы с одним поисковым бэкендом он последовательно обходит настраиваемую цепочку провайдеров и возвращает первый непустой набор результатов.

Если провайдер ограничил частоту запросов, отклонил запрос, недоступен или не нашёл совпадений, автоматически пробуется следующий.

**Цепочка по умолчанию:**

`firecrawl` → `tinyfish` → `tavily` → `exa` → `parallel`

```mermaid
flowchart TD
    Q[Поисковый запрос] --> P1[firecrawl]
    P1 -->|есть результаты| R[Вернуть нормализованные результаты]
    P1 -->|ошибка или пусто| P2[tinyfish]
    P2 -->|есть результаты| R
    P2 -->|ошибка или пусто| P3[tavily]
    P3 -->|есть результаты| R
    P3 -->|ошибка или пусто| P4[exa]
    P4 -->|есть результаты| R
    P4 -->|ошибка или пусто| P5[parallel]
    P5 -->|есть результаты| R
    P5 -->|ошибка или пусто| E[Выбросить общую ошибку]
```

При загрузке плагин:

1. Регистрирует провайдер веб-поиска `fallback` с названием **Fallback chain**.
2. Делает его провайдером веб-поиска по умолчанию.

## Возможности

- **Последовательный failover** — пробует провайдеров по одному и останавливается на первом непустом наборе результатов.
- **Пустая выдача считается ошибкой** — пустой массив результатов передаёт запрос следующему провайдеру.
- **Изоляция ошибок** — исключения записываются и не прерывают обход остальной цепочки.
- **Сводная диагностика** — если всё не удалось, ошибка содержит список провайдеров и причины сбоя.
- **Поддержка отмены** — учитывает сигнал отмены поиска между попытками.
- **Единый формат результатов** — возвращает согласованную структуру `{ url, title?, content?, time }`.
- **Без собственных API-ключей** — плагин не добавляет своих учётных данных; провайдерами управляет OpenCode.
- **Одностраничный плагин** — чистый TypeScript, шаг сборки не требуется.

## Установка

### Требования

- OpenCode V2 (используется API `@opencode/plugin`).
- Нужные провайдеры поиска должны быть доступны в вашей конфигурации OpenCode. Если провайдер не настроен, его вызов завершится ошибкой, и цепочка перейдёт к следующему.

### Клонирование в каталог плагинов

OpenCode автоматически обнаруживает плагины в `~/.config/opencode/plugins/`. Клонируйте репозиторий в подкаталог этого каталога.

**macOS / Linux / Git Bash:**

```bash
git clone https://github.com/vgraph/opencode-websearch-fallback.git \
  ~/.config/opencode/plugins/websearch-fallback
```

**Windows PowerShell:**

```powershell
git clone https://github.com/vgraph/opencode-websearch-fallback.git `
  "$env:USERPROFILE\.config\opencode\plugins\websearch-fallback"
```

Устанавливать зависимости и собирать проект не нужно. OpenCode автоматически перезагружает плагины при изменении конфигурации; чтобы принудительно перезагрузить, выполните `/reload` в OpenCode.

### Необязательно: явно выбрать провайдера

Плагин уже делает `fallback` провайдером по умолчанию. Чтобы закрепить это явно, добавьте в `opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "websearch": {
    "provider": "fallback"
  }
}
```

## Настройка

Порядок провайдеров задаётся в начале файла [`index.ts`](index.ts):

```ts
const PROVIDER_ORDER = ["firecrawl", "tinyfish", "tavily", "exa", "parallel"] as const
```

Меняйте порядок, удаляйте или добавляйте идентификаторы провайдеров. Первый в списке пробуется первым. Отдельных параметров конфигурации у плагина нет.

## Формат результата

Возвращаются только непустые массивы результатов. Поддерживаются как верхнеуровневый `response.results`, так и вложенный `response.data.results`; оба нормализуются к виду:

```ts
{
  url: string
  title?: string
  content?: string
  time: {
    published?: number
  }
}
```

## Обработка ошибок

| Ситуация | Поведение |
| --- | --- |
| Провайдер вернул непустые результаты | Результаты возвращаются сразу |
| Провайдер выбросил ошибку (403, 429, 5xx, сеть и т. п.) | Ошибка записывается, пробуется следующий провайдер |
| Провайдер вернул пустую выдачу | Записывается `<provider>: empty results`; пробуется следующий провайдер |
| Поиск отменён между попытками | Выбрасывается `Websearch fallback chain aborted` |
| Все провайдеры не сработали | Выбрасывается `All websearch providers failed: <provider>: <reason>; ...` |

## Ограничения

- Цепочка статическая и упорядоченная: без оценки задержки, повторов, кэширования и circuit breaker.
- Каждый провайдер пробуется не более одного раза за поиск.
- Учётные данные, квоты и лимиты провайдеров управляются OpenCode и самими провайдерами.
- Плагин рассчитан только на API плагинов OpenCode V2.

## Разработка

```bash
git clone https://github.com/vgraph/opencode-websearch-fallback.git
cd opencode-websearch-fallback
npm install
```

`npm install` необязателен и нужен только для типизации и подсказок в редакторе. Сборка не требуется: редактируйте `index.ts`, разместите каталог в `~/.config/opencode/plugins/` и выполните `/reload` в OpenCode, чтобы применить изменения.

## Лицензия

[MIT](LICENSE) © 2026 vgraph
