# ChainSnitch — Детальний журнал змін (Changelog)

> **Правило ведення:** Після кожного завершеного етапу розробки або документації необхідно:
> 1. Додати детальний запис у цей файл (`docs/other/changelog.md`) та синхронізувати дзеркало (`docs/english/changelog.md`).
> 2. Зробити окремий атомарний `git commit` із зрозумілим описом етапу.
>
> Формат запису: дата/час, етап, що саме зроблено, ключові рішення/файли, статус верифікації.

---

## 2026-12-18

### Етап 9 — Контракт подій UI та відтворення Ronin
- Збережено оригінальні `contract/types.ts`, `contract/README.md` та `contract/ronin_events.json`. Інтерфейс HTTP/SSE відокремлено від внутрішніх схем Grok та SQLite у майстер-промптах, плані пайплайна й `agent.md`.
- Додано клієнт і проєкцію графа в `frontend/src/`, локальне API для розробки у `frontend/dev/replay.ts`, команди запуску в `README.md`. Повтор відтворює 23 події зі збереженням часу, паралельних ребер, сум у wei та посилань на докази. Можна зупинити кейс або вибрати записану відповідь.
- Перевірено збіг трьох файлів з локальним ZIP, типи TypeScript, 5 тестів фронтенду та 10 перевірок Python. Обробники HTTP/SSE перевірено в пам’яті, бо середовище блокує відкриття порту. Живі Grok та FastAPI не запускались.

### Етап 8 — Цикл перевірки гіпотез на жорстких даних тулів (Hypothesis-Driven Verification)
- Оновлено контракти (`docs/contracts/inputs.schema.json`, `docs/contracts/evidence.sql`, `docs/contracts/split_control.json`, `docs/contracts/test_contracts.py`) для підвищення ролі Grok без втрати Zero-Hallucination:
  - У `inputs.schema.json` додано ідентифікатор `H-XX`, опціональний `hypothesis_id` на 4 дослідницькі тули (`explore_node`, `inspect_complex_tx`, `score_mixer_exits`, `osint_investigate`), розширено `record_hypothesis` полями `test_tool` та `falsification_criteria`, додано дію `resolve_hypothesis` (`supported` / `refuted` / `inconclusive` виключно за новими жорсткими `EV`), додано 5-ту перевірку `hypotheses_tested` в `audit`, секцію `hypotheses` у `summary`, опціональні `ev_id`/`hypothesis_id` у `steer` та фільтр Bitcoin Bech32 (`bc1`/`tb1`) у тексті гіпотез.
  - У `evidence.sql` додано таблиці `hypotheses` та append-only `hypothesis_evidence` (`premise` → `test_result` → `resolution`) з тригерами незмінності та поле `status` у `claims`.
  - У `split_control.json` оформлено повний цикл перевірки `H-01` (`inspect_complex_tx(hypothesis_id="H-01")` → `EV-04` → `resolve_hypothesis`) і явно позначено `local_receipt_loaded: true` / `local_checks_available: true`.
- Оновлено `docs/other/master_prompt.md`, синхронно віддзеркалено в `docs/english/master_prompt.md` і `docs/english/master_prompt_en.md`, а також оновлено `docs/other/chainsnitch_pipeline_plan.md`: авто-інгест Python зупиняється на неперевірених межах (роутер, атрибуція, розвилка, подальший рух), а Grok веде цикл `H-01` (router passthrough) → `H-02` (локальна атрибуція/спростування cashout) → `H-03` (подальший рух) через жорсткі тули із серверним fail-closed гейтом `resolve_hypothesis`.
- **Верифікація:** пройдено 10 з 10 офлайн-тестів (`docs/contracts/test_contracts.py -v`, `jsonschema 4.26.0`, SQLite WAL), включно з тестами життєвого циклу/незмінності `hypotheses`, симетричності промптів і фікстури `split_control.json`.

### Етап 7 — Мастер-промпт ChainSnitch для шестигодинного хакатону
- Оновлено `docs/other/master_prompt.md`, `docs/english/master_prompt.md` та `docs/english/master_prompt_en.md`. Узгоджено SQLite WAL, одного агента Grok, п'ять дій і доступ лише в межах безкоштовних лімітів. Описано перевірку цитат, облік коштів, помилки, відновлення, політику доступу та сценарій демонстрації.
- У `docs/contracts/` додано `inputs.schema.json`, `evidence.sql`, окремий синтетичний приклад `split_control.json` та `test_contracts.py`. Тестовий вхід відокремлено від публічної операції BTC → AVAX.
- Пройдено 9 офлайн-тестів специфікації на Python 3.12 із jsonschema 4.25.1 та SQLite. Звірено локальні посилання, системні промпти й обидві англійські копії. Застосунок і реальні виклики Grok не тестувалися.

### Етап 6 — Вибір безкоштовних інструментів і перевірка обміну BTC → AVAX
- Зіставлено 14 попередніх інструментів з п'ятьма діями Grok та досліджено 10 модулів рушія в `docs/{other,english}/tool_research.md`. Визначено умови безкоштовного доступу й альтернативи для кожного модуля.
- Додано `docs/contracts/btc_thor_avax.json` з вибраними публічними полями, джерелами й часом запитів. Перевірено збіг BTC-виходу, THORChain та внутрішнього переказу AVAX на двох індексаторах. Це нейтральний приклад.
- Верифікація охопила 8 успішних запитів у вибірці, 75 однакових зовнішніх посилань у двох версіях і коректний JSON. Платні сервіси та Grok не викликалися.

### Етап 5 — Стратегія тестування, реальні форензик-бенчмарки та правила комітів/логів
- **Що зроблено:**
  - Створено повну стратегію тестування коду та агентних evals (`docs/other/testing_and_evals.md` + EN-дзеркало `docs/english/testing_and_evals.md`), узгоджену з `docs/other/ai-agent-engineering-standard.md`.
  - Описано 3-рівневу піраміду `pytest` (unit-тести taint/mixer/Citation Verifier/sink pruning/KV-cache/on-chain prompt injection → offline Record-Replay фікстури → FastAPI/SSE/Steer контрактні тести).
  - Підібрано й верифіковано 5 реальних публічних ончейн-кейсів із Ground Truth: *Platypus Finance / Stars Arena* (Avalanche C-Chain для Team1), *THORChain Cross-Chain Exploit* (ETH ↔ BTC), *Ronin Bridge / Lazarus* (OFAC + Tornado Cash), *Euler Finance Exploiter 2* (DeFi fan-out) та *Negative Control* (Binance Hot Wallet + чесний гаманець).
  - Визначено метрику надійності `pass^k` (`pass^3` для всіх кейсів, `pass^5` для Hero Demo Case) та 15-секундний `scripts/smoke_demo.py` перед журі.
  - Додано картку `testing_and_evals.md` у фрейм `05 Live .md Docs` на обох Miro-бордах (`docs/other/architecture_board.html`, `docs/english/architecture_board.html`).
  - Створено цей журнал змін (`docs/other/changelog.md` + `docs/english/changelog.md`) і прописано в `agent.md` обов'язкове правило комітити кожен етап та вести детальний changelog.
- **Верифікація:** перевірено синтаксис JS обох HTML-бордів (`node --check` = 0), перевірено валідність довжин усіх EVM/BTC адрес.

### Етап 4 — Робоча архітектура, User Flow ↔ Under-the-Hood, Miro-борд та v2-готовність
- **Що зроблено:**
  - Написано детальну специфікацію продукту у 2 частинах (від лиця юзера + під капотом) + 3 варіанти 2-хвилинного живого демо (`docs/other/product_architecture_and_demo.md` та `docs/english/product_architecture_and_demo.md`).
  - Закладено 10 детермінованих форензик-тулів, Zero-Hallucination `EvidenceGraph` (SQLite WAL + read-through `api_cache`), `Citation Verifier` і `Langfuse` audit trail.
  - Додано модель-агностичний шар `LLMProvider` (дефолт Grok API + підтримка OpenAI/Claude/Gemini/OpenRouter/Ollama) та v2-готовність під зовнішні агентні рантайми (`Codex`, `Claude Code`, `Antigravity` через MCP) і мультиагентність (`Coordinator + ChainTracer/BridgeMixer/OSINT/Skeptic` через `actor_id` у SSE/`GraphPatch`).
  - Створено мінімалістичний інтерактивний Miro-борд архітектури в 1 HTML-файлі з плавним зумом, перетягуванням карток і живим підтягуванням `.md` файлів, продубльовано у `docs/other/architecture_board.html` та `docs/english/architecture_board.html`.
  - Створено `agent.md` із фіксацією `docs/other/` як актуального джерела істини.
- **Коміти:** `3f64c6b`

### Етап 3 — Інженерний стандарт AI-агентів
- **Що зроблено:**
  - Додано `docs/other/ai-agent-engineering-standard.md` (інваріанти execution loop, ACI, KV-cache, Lethal Trifecta, observability, `pass^k` evals).
- **Коміти:** `93c44ae`

### Етап 2 — Дослідження хакатону, індустрії крипто-форензики та стратегічний плейбук
- **Що зроблено:**
  - Проведено повну розвідку **Grok Build Hackathon Vienna** (`luma.com/spacexai-vienna`): таймлайн (6 годин білду), правило «No pitch decks», призи (€1,500 SpaceXSI + €500 Crypto Club Vienna & Team1), спонсорські козирі (Team1 = Avalanche, Routescan/AvaCloud замість Etherscan V2 для AVAX, GraphSense TagPacks під віденський ABC Research, Olostep/Apify, Langfuse).
  - Проаналізовано ринок і конкурентів (Chainalysis Agents, TRM Ardence, Elliptic Copilot, BlockSec `trace.ai`, AMLBot, GraphSense) та ключові наукові роботи (`RISKTAGGER`, `AMLGuard`, `ABCTracer`, Tornado Cash heuristics).
  - Зібрано стратегічний плейбук із 10-кроковим планом та готовими промптами у `docs/other/chain_snitch_playbook.md` і `docs/english/chain_snitch_playbook.md`.
- **Коміти:** `716cea5`

### Етап 1 — Ініціалізація репозиторію
- **Що зроблено:** створено базовий репозиторій `ChainSnitch` (`README.md`).
- **Коміти:** `f91cffb`
