# ChainSnitch — Детальний журнал змін (Changelog)

> **Правило ведення:** Після кожного завершеного етапу розробки або документації необхідно:
> 1. Додати детальний запис у цей файл (`docs/other/changelog.md`) та синхронізувати дзеркало (`docs/english/changelog.md`).
> 2. Зробити окремий атомарний `git commit` із зрозумілим описом етапу.
>
> Формат запису: дата/час, етап, що саме зроблено, ключові рішення/файли, статус верифікації.

---

## 2026-12-18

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

### Етап 6 — Типи доказів і баланс до надходження · 2026-12-18
- Додано незмінні перекази, класифікацію за балансом, зіставлення ETH/BTC та формування цитат у межах справи в `backend/forensics` і `backend/harness/verifier.py`. За невідомого балансу ребро лишається гіпотезою.
- Оновлено README, agent.md, обидві специфікації архітектури та дошки. FIFO, Haircut і калібрування відкладено. Додано конфігурацію pytest та ігнорування тимчасових файлів.
- Перевірка — пройдено 21 тест у `tests/unit/test_evidence.py`. Перевірки реальних відповідей API йдуть окремо.

### Етап 7 — Відтворювані перевірки й виправлений сценарій демо · 2026-12-18
- Виправлено твердження етапу 5 про верифікацію. Додано очікувані результати в `evals/cases`, офлайн-запуск `evals.replay`, 37 публічних відповідей із URL і SHA-256 у `tests/fixtures` та інтеграційні тести. Оновлено обидві стратегії перевірок, плейбуки, специфікації, дошки, README та agent.md.
- Перед зарахуванням у пізнішій позиції блоку `backend/forensics/routescan.py` звіряє активність отримувача. Два отримувачі мали нульовий баланс. Повторні 750 ETH дають гіпотезу змішування. Верифікатор показує попередній баланс. Відформатовано Python і оновлено модульні тести.
- Виправлено Euler. Розділено валові рухи Stars Arena та Ronin, окремий підтверджений ETH/BTC swap і непідтверджений зв’язок у справі THORChain. Контроль Binance перевіряє лише атрибуцію. Platypus поки поза активним набором.
- Перевірка — пройдено 35 офлайн-тестів на Python 3.12, Ruff, перевірки JS обох дошок і локальних посилань. Живі запити балансів Routescan збіглися з replay для трьох переказів. LLM і SSE не запускалися.

### Етап 8 — Hybrid-First архітектура та гарячі перемикачі прослойок (`RuntimePolicy`) · 2026-12-18
- **Що зроблено:**
  - Зафіксовано в архітектурі 4 гарячі перемикачі `RuntimePolicy` (`backend/config/runtime_policy.py`) з основним гібридним профілем за замовчуванням: **Graph Engine** (`hybrid` default | `deterministic`, `llm_direct`), **Citation Verifier** (`soft` default | `strict`, `off`), **Auto Pruning** (`on` default | `off`), **Reasoning Validation** (`advisory` default | `blocking`, `off`).
  - Зафіксовано 4 ключові принципи: (1) LLM може напряму змінювати граф, (2) Python попереджає про помилки без блокування агента або падіння всього досьє (ураховано поведінку поточного `strict` у `backend/harness/verifier.py`, де один невалідний ID ламає все досьє), (3) будь-яку прослойку можна вимкнути на льоту (`PATCH /api/runtime-policy` / прихована Dev-панель) без втрати контексту, (4) кожен запис зберігає `provenance` та `verification_status`.
  - Додано в `docs/other/testing_and_evals.md` (+ EN) матрицю **Guardrail Ablation** в `evals/run_evals.py` (`hybrid+soft+on+advisory` vs `deterministic+strict+on+blocking` vs `llm_direct+off+off+off`), щоб емпірично перевіряти, які прослойки виправдовують своє існування.
  - Оновлено `agent.md`, `README.md`, `docs/other/{product_architecture_and_demo,testing_and_evals,chain_snitch_playbook}.md`, дзеркала в `docs/english/` та обидві інтерактивні дошки (`architecture_board.html`).
- **Верифікація:** перевірено синтаксис JS обох HTML-дошок (`node --check`), пройдено офлайн-тести (`python3 -m pytest -q`) і перевірено локальні Markdown-посилання.

### Етап 9 — Повернення до специфікації · 2026-12-18
- На прохання користувача прибрано прототип із `backend/`, `tests/` та `evals/`, включно зі знімками API, а також `pyproject.toml` і `.gitignore` прототипу. Історію комітів збережено. Результати етапів 6–8 стосуються попередньої версії.
- Оновлено README, agent.md, обидві мовні версії архітектури та плану тестування. Збережено гібридну політику, інтерактивні дошки та контрольні приклади з прямими посиланнями. Описано вимоги до пагінації, порожніх відповідей Routescan і перевірки memo.
- Перевірено склад репозиторію, локальні посилання Markdown та синтаксис обох дошок. Усі 13 файлів відповідають переліку документації у `61761f5`. Живі дані за 37 контрольними запитами збіглися з історичними знімками після одного повторного запиту до Mempool.space. Це перевірка джерел даних. Застосунку в цій версії немає.

### Етап 10 — Спільна специфікація демо Ronin · 2026-12-18
- У `product_architecture_and_demo.md` зіставлено дев’ять рішень ChainSnitch зі стандартом George. Один агент має чотири дії. Python контролює виконання й докази, Grok може додавати гіпотези, слідчий задає пріоритет. Стандарт збережено без змін.
- Узгоджено README, agent.md і обидві мовні версії архітектури, плану тестування, плейбука та інтерактивної дошки. Прибрано дублікати плану й старі промпти. Описано зміну політики однієї справи, точні суми в JSON та різницю між помилкою запиту й помилкою цитування.
- Перевірено 32 локальні посилання, синтаксис обох дошок, приклад JSON і незмінність восьми контрольних прикладів в обох мовах. У Chrome через Playwright перевірено обидві дошки з обома мовами, деталі карток і читання документів. Це зміни специфікації. Застосунок і Grok не запускалися.

### Етап 11 — Grok веде розслідування · 2026-12-18
- У специфікації LLM-first Grok визначає план, напряму редагує граф, закриває й повторно відкриває гілки. Керування станом справи — єдиний виняток зі стандарту George. Код зберігає стан, виконує дії та контролює доступ і ліміти.
- Залишено два незалежні перемикачі з початковими значеннями `REASONING_ENGINE=off` та `CITATION_VERIFIER=soft`. Уточнено різницю між перевіркою висновку та експортом звіту. Оновлено README, agent.md, обидві версії архітектури, дошки, плейбука й плану перевірок.
- Перевірено 34 локальні посилання, приклади JSON, синтаксис дошок і незмінність стандарту та восьми контрольних прикладів. У Chrome через Playwright пройдено обидві дошки кожною мовою, панелі деталей і читання документів. Дев’ять комбінацій режимів описано як майбутні тести. Застосунок і Grok не запускалися.

### Етап 12 — Контракт подій для UI · 2026-12-18
- Додано `contract/`: `types.ts` (події SSE, граф, докази, HTTP-запити), `ronin_events.json` (повна справа Ronin на 23 події, зібрана зі справжніх відповідей Routescan з `d001d8f`) і `README.md` з правилами відображення для UI.
- Перевірено: `tsc --strict` компілює типи разом із прикладом; скрипт перевірив порядок `seq`, обов’язкові поля кожної події, посилання ребер на вузли та `ev_ids` на докази. Бекенду ще немає.
