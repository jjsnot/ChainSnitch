# ChainSnitch — Пошаговый план пайплайна (Порядок вызовов, Тулы, Модели ИИ и Агенты)

> **Основа:** синхронизировано 1-в-1 с [architecture_board.html](./architecture_board.html) и [product_architecture_and_demo.md](./product_architecture_and_demo.md) (стек: FastAPI + SSE + SQLite WAL + React Flow + Grok Fast/Reasoning + Routescan/AvaCloud для Avalanche Team1 + THORChain Midgard + GraphSense TagPacks + OFAC SDN + Olostep/Apify + Langfuse), с учётом жёсткого правила **Production AI Agent Engineering Standard**: *всё детерминированное выполняется кодом автоматически, LLM вызывается только там, где нужны стратегия, семантика или интерпретация неопределённости*.

---

## 1. Карта исполнителей: Код vs Модели ИИ vs Человек

| Исполнитель | Модель / Движок | Когда включается | Что делает | Права записи в `EvidenceGraph` |
| :--- | :--- | :--- | :--- | :--- |
| **Deterministic Engine** | **Python 3.12 (0 LLM)** | На старте, внутри каждого хопа, перед синтезом, при экспорте | Regex-парсинг, фетч tx (+ SQLite `api_cache`), `lookup_attribution` (`<1ms`), DeFi Semantic Unpack (DSU), авто-резолвинг известных мостов (THORChain, Avalanche Atomic/ICM/`BTC.b`, Wormhole, LayerZero, LI.FI), FIFO/Haircut taint, gas-funder + AVAX `ecrecover` C↔X↔P + UTXO CIOH, Auto-Sink Pruning, минт `EV-01..N`, `Citation Verifier`. | **Единственный**, кто мутирует узлы, рёбра, суммы и `EV-ID` |
| **Triage & Fast Router** | **Grok Fast** *(через `LLMProvider`, заменяемо на Flash/Haiku/GPT-4o-mini)* | (а) Если вход — свободный текст; (б) На стандартных развилках (`fan-out >= 2`) в цикле | Маппит распарсенные хендлы на роли, выбирает следующую ветку из `active_frontier`, решает вызвать `explore_node` или `osint_investigate`. Latency `<1s`. | Только через структурированные tool calls |
| **Deep Investigator & Synthesizer** | **Grok Reasoning** *(через `LLMProvider`, заменяемо на Pro/Sonnet/Opus)* | (а) Эскалация на сложные узлы (Tornado Cash, неизвестный контракт, instant-обменник); (б) Финальный синтез досье | Оценивает кандидатов `score_mixer_exits`, разбирает сложный DeFi/эксплойт, формулирует `hypotheses` с `confidence`, пишет Executive Summary строго по `[EV-XX]`. | Только `hypotheses` и черновик текста по `[EV-XX]` |
| **Skeptic Evaluator** *(v1: 1 проход перед досье; v2: отдельный агент)* | **Grok Reasoning** *(чистый изолированный контекст)* | После прохождения кодового Pre-Eval Gate, **до** финального рендера досье | Ищет ложные срабатывания (false positives на миксере/OSINT, завышенный `confidence`, перепутанные CEX/агрегаторы, следы prompt injection). | Только вердикт `APPROVE` / `REOPEN_FRONTIER` |
| **Human Investigator** | **UI Spatial Steering** (`POST /steer`) | В любой момент (в `Co-Pilot` — на развилках; в `Autonomous` — прерывает очередь) | Кликает по узлу на графе: `Deep-Dive`, `Resolve Bridge`, `Score Mixer`, `Run OSINT`, `Prune Sink`, `Pin to Dossier`, подтверждает HITL-отправку Freeze Request. | Высший приоритет в `Interrupt Queue` |

---

## 2. Главная оптимизация 10 модулей из `architecture_board.html`

На доске в Frame 03 указаны **10 форензик-модулей**. Чтобы LLM не тратила шаги и не забывала запускать обязательную рутину, разделяем их на **6 автоматических стадий Python-движка** и **5 тулов, доступных LLM (и кнопкам UI)**:

| Модуль с `architecture_board.html` | Кто вызывает? | Пояснение |
| :--- | :--- | :--- |
| `7. lookup_attribution` (TagPacks + OFAC) | **Авто-код (0 LLM)** | Запускается **всегда автоматически** (`<1ms` в SQLite) для каждого нового адреса. |
| `2. unpack_defi_semantics` (AMLGuard DSU) | **Авто-код (0 LLM)** | Запускается **всегда автоматически** на каждую загруженную транзакцию (сворачивает DEX/Bridge/Mixer). |
| `4. propagate_taint` (FIFO / Haircut / Peeling) | **Авто-код (0 LLM)** | Пересчитывается **автоматически** после каждого добавления рёбер в `EvidenceGraph`. |
| `3. resolve_crosschain_hop` (Midgard / AVAX / WH / LZ) | **Авто-код (0 LLM)** *(+ кнопка UI)* | Срабатывает **автоматически**, как только DSU видит `BRIDGE_DEPOSIT` / Avalanche `ExportTx` / ICM / `BTC.b`. Вручную дёргается только по клику юзера или для нестандартных мостов. |
| `5. cluster_wallets` (Gas-funder / AVAX C↔X↔P / CIOH) | **Авто-код (0 LLM)** | Автоматически проверяет первого спонсора газа, `ecrecover` C↔X↔P (Avalanche) и UTXO inputs для каждого нового suspect EOA. |
| `9. prune_or_tag_node` *(Auto-Sink часть)* | **Авто-код (0 LLM)** *(+ LLM / UI для ручного прунинга)* | Автоматически ставит `TERMINAL_SINK` на CEX Hot Wallet / CEX Deposit / DEX Pool (>5k tx). |
| `1. fetch_transfers` *(внутри `explore_node`)* | **LLM (Grok Fast)** / **UI `Deep-Dive`** | Агент выбирает, **какую именно** ветку развилки развернуть дальше (а внутри неё прогоняются все 6 авто-стадий выше!). |
| `2b. inspect_complex_tx` *(дополнение к DSU)* | **LLM (Grok Reasoning)** | Вызывается **только** если DSU вернул `UNKNOWN_CONTRACT` / сложный эксплойт/дрейнер (детальный разбор логов/calldata). |
| `6. score_mixer_exits` (Tornado Δt + Gas + FIFO) | **Авто-предпросчёт + LLM (Grok Reasoning)** / **UI `Score Mixer`** | Python считает таблицу Top-5 кандидатов и баллы; **Grok Reasoning** оценивает, реальная ли это деанонимизация или случайное совпадение (false positive), и при необходимости расширяет окно. |
| `8. osint_investigate` (Olostep / Apify) | **LLM (Grok Fast/Reasoning)** / **UI `Run OSINT`** | Дорогой внешний вызов → запускается **выборочно** только на ключевых suspect-адресах/кластерах (с DLP-фильтром и пометкой `UNTRUSTED_DATA`). |
| `10. compile_case_dossier` | **Авто-финал / Клик UI** | Не отдаётся на усмотрение агента в цикле — запускается автоматически по завершении цикла или по кнопке `Export Case Dossier`. |

---

## 3. Общая схема порядка вызовов (End-to-End Pipeline)

```mermaid
flowchart TD
    S0["STEP 0 · INTAKE (0–0.5s)<br/>Python Regex/Checksum → ADDR_i, TX_i<br/>(+ Grok Fast ТОЛЬКО если свободный текст)"]
    S1["STEP 1 · DETERMINISTIC AUTO-PIPELINE (0.5–4s, 0 LLM)<br/>1. fetch_transfers (+ SQLite api_cache)<br/>2. lookup_attribution (TagPacks + OFAC &lt;1ms)<br/>3. unpack_defi_semantics (DSU)<br/>4. Auto resolve_crosschain_hop (AVAX/THOR/LZ/WH)<br/>5. propagate_taint (FIFO/Haircut) + cluster_wallets<br/>6. Auto-Sink Pruning + Mint EV-01..N → SSE Push"]
    G1{"active_frontier пуст?<br/>(всё линейно дошло до CEX/Sink)"}
    S2A["STEP 2A · HUMAN INTERRUPT CHECK<br/>Очередь POST /steer (высший приоритет)"]
    S2B["STEP 2B · COMPACT STATE (&lt;2k tok)<br/>Static Prompt + Dynamic Frontier (KV-Cache)"]
    G2{"Тип узла во frontier?"}
    GF["Grok Fast (&lt;1s)<br/>Обычная развилка / выбор ветки<br/>→ explore_node / osint / prune"]
    GR["Grok Reasoning<br/>Миксер / Unknown Contract / Конфликт<br/>→ inspect_complex_tx / score_mixer_exits / hypothesis"]
    EX["STEP 2D · PYTHON POLICY &amp; EXEC<br/>Pydantic + DLP → запуск тула + Auto-Pipeline<br/>→ Mint EV-XX → SQLite WAL → SSE + Langfuse"]
    G3{"Стоп-условие?<br/>(frontier=0 / max_steps=12 / budget / CEX reached)"}
    S3["STEP 3 · PRE-EVAL GATE (0.1s, 0 LLM)<br/>Python: проверка EV-ID, taint-математики,<br/>незакрытых известных мостов и gas-funder"]
    S4["STEP 4 · SKEPTIC AUDIT (3s, Grok Reasoning)<br/>Чистый контекст: аудит inferred-гипотез,<br/>ложных совпадений миксера и prompt injection"]
    G4{"Вердикт Skeptic?"}
    S5["STEP 5 · SYNTHESIS + VERIFIER (4s)<br/>1. Grok Reasoning пишет Summary по [EV-XX]<br/>2. Citation Verifier (Python) гидрирует хеши/суммы<br/>3. Export PDF/MD + CEX Freeze (HITL) + Langfuse URL"]

    S0 --> S1 --> G1
    G1 -->|"ДА (0 циклов LLM!)"| S3
    G1 -->|"НЕТ (развилки / DeFi / миксер)"| S2A
    S2A --> S2B --> G2
    G2 -->|"Стандартная развилка"| GF --> EX
    G2 -->|"Миксер / Эксплойт / Аномалия"| GR --> EX
    EX --> G3
    G3 -->|"Продолжить"| S2A
    G3 -->|"Готово (или Settlement)"| S3
    S3 -->|"Пробел в мостах/газе"| S2A
    S3 -->|"Pass"| S4 --> G4
    G4 -->|"REOPEN (макс 1 раз)"| S2A
    G4 -->|"APPROVE"| S5
```

---

## 4. Детальный порядок каждого шага (Step 0 → Step 5)

### STEP 0 · INTAKE (0.0 – 0.5 сек)
* **Кто работает:** `Python intake_parser` → *(опционально)* **Grok Fast** (1 вызов Structured Output).
* **Порядок:**
  1. **Код (Regex + Checksum):** извлекает из строки входа `tx_hash`, адреса (`0x...`, `X-avax1...`, `P-avax1...`, `bc1...` / `1...`), определяет сеть (`ethereum`, `avalanche_c`, `avalanche_x`, `arbitrum`, `base`, `bitcoin`) и присваивает безопасные хендлы `ADDR_1`, `TX_1`.
  2. **Если ввод — голый `tx_hash` или Hero Case:** LLM на Step 0 **не вызывается вообще (0 токенов)**.
  3. **Если ввод — свободный текст** (*«У меня увели 48 ETH на Ethereum, кажется ушли в Avalanche»*): **1 вызов Grok Fast** (`TriageOutput` JSON) классифицирует тип инцидента, привязывает хендлы к ролям (`seed_tx`, `victim`, `suspect`), выбирает `taint_mode` (`FIFO`/`Haircut`) и режим (`Autonomous`/`Co-Pilot`).
  4. Создаётся запись `case_id` в SQLite WAL (`cases`), открывается корневой trace в **Langfuse**, на UI летит SSE `status_change: "running"`.

---

### STEP 1 · DETERMINISTIC SEED & AUTO-PIPELINE (0.5 – 4.0 сек, 0 LLM)
* **Кто работает:** **100% Python Deterministic Forensics Engine** (`actor_id="auto_pipeline"`).
* **Строгий порядок внутри одного прогона:**
  1. **`fetch_transfers`** — сначала проверяет SQLite `api_cache` (защита от 429 и плохого Wi-Fi!). При промахе асинхронно тянет данные:
     * **ETH / ARB / BASE:** Etherscan API V2.
     * **Avalanche (Team1!):** **Routescan (Snowtrace API)** + **AvaCloud Data API** (C-Chain + X/P-Chain Atomic `ExportTx`/`ImportTx` + L1 ICM/Teleporter).
     * **Bitcoin:** `mempool.space/api`.
     * Отсекает спам-пыль (`<$10` или `<1%` суммы кражи).
  2. **`lookup_attribution`** (`<1ms` SQLite) — мгновенно тегирует все встреченные адреса по **GraphSense TagPacks (YAML)** + **OFAC SDN** + **Etherscan/Snowtrace Labels** (`exchange`, `mixer`, `bridge`, `sanctioned`, `dex_router`, `exploiter`).
  3. **`unpack_defi_semantics` (AMLGuard DSU)** — по логам чека (`tx_receipt.logs`) и известным сигнатурам роутеров сворачивает 20–50 технических внутренних вызовов в 1 чистую карточку: `TRANSFER`, `SWAP`, `BRIDGE_DEPOSIT`, `MIXER_DEPOSIT`, `PEEL_CHAIN` или `UNKNOWN_CONTRACT`.
  4. **Авто-резолвинг известных мостов (`resolve_crosschain_hop`):**
     * Если DSU вернул `BRIDGE_DEPOSIT` (или на Avalanche найден `ExportTx` / Teleporter `SendCrossChainMessage` / burn `BTC.b`) — Python **сам** дёргает нужный резолвер (**THORChain Midgard `/v2/actions?txid=...`**, **AvaCloud Atomic/ICM**, **Wormholescan**, **LayerZero Scan**, **LI.FI Status**) и автоматически продолжает Step 1 уже на целевой сети (`AVAX`, `BTC`, `ETH`)!
  5. **`propagate_taint` + `cluster_wallets`:**
     * Считает точные `taint_pct` (`FIFO` или `Haircut`), детектирует `peeling chain`.
     * Для каждого свежего подозреваемого EOA автоматически проверяет **первого спонсора газа** (1 запрос), на Avalanche C-Chain запускает **`ecrecover` → связку C↔X↔P адресов**, на BTC — **Common Input Ownership (CIOH)**.
  6. **Auto-Sink Pruning + Mint `EV-01..EV-N`:**
     * На адресах `CEX_DEPOSIT` / `CEX_HOT_WALLET` / `DEX_POOL (>5k tx)` / `SANCTIONED` автоматически ставит `status = "pruned_sink"` (не раздувает граф на 50,000 юзеров биржи!) и сразу фиксирует `observed` cashout/sanctions факт.
     * Каждой проверенной транзакции присваивается неизменный **`EV-XX`**.
     * **SSE Push на UI:** `graph_patch` + `step_log` — пользователь уже на 2–4 секунде видит живой граф на экране!
  7. **Точка ветвления:**
     * Все однозначные 1-в-1 хопы пройдены (до `max_auto_hops = 8`).
     * Если `active_frontier` пуст (все деньги уже дошли до CEX/Sink) → **пропускаем Step 2 целиком** и идём в **Step 3**!
     * Если остались точки неопределённости (`fan-out >= 2`, `MIXER_DEPOSIT`, `UNKNOWN_CONTRACT`, `INSTANT_EXCHANGER`, `UNINDEXED_BRIDGE`) → они попадают в `Frontier Priority Queue` (отсортированы по `taint_usd DESC`) и запускается **Step 2**.

---

### STEP 2 · AGENTIC INVESTIGATION LOOP (4 – 35 сек)
* **Кто работает:** **Agent Harness** (`lead_agent` в v1) с дуальным роутингом **Grok Fast** / **Grok Reasoning** + **Python Engine**.
* **Лимиты цикла (защита от зависания на демо):**
  * `max_steps = 12` (10 рабочих + 2 settlement)
  * `wall_clock_timeout = 55s` (для 2-мин демо; настраивается до 180s)
  * `loop_detector`: повтор `(tool, args_hash)` ≥ 2 раз блокируется кодом с `fix_hint`
  * **KV-Cache:** `system_prompt` и определения 5 тулов побайтово статичны на весь кейс; динамический граф идёт в `user`-сообщении.

**Один такт цикла (повторяется до стоп-условия):**

1. **Step 2A · `HUMAN_INTERRUPT_CHECK` (Код, 1 мс):**
   * Проверяет очередь `POST /api/cases/{id}/steer`.
   * Если пользователь кликнул кнопку в `NodeInspector`:
     * `Deep-Dive Branch` → немедленно запускает `explore_node` на выбранном узле (без лишнего шага LLM) или ставит его #1 в frontier.
     * `Resolve Cross-Chain Exit` → форсированно запускает `resolve_crosschain_hop` на узле.
     * `Score Mixer Exits` → запускает `score_mixer_exits` + передаёт таблицу в **Grok Reasoning**.
     * `Run OSINT Lookup` → запускает `osint_investigate` (Olostep/Apify) на адресе.
     * `Prune as Noise / Sink` → мгновенно помечает `pruned_sink` в SQLite и шлёт `graph_patch`.
   * В режиме `Co-Pilot`, если на вершине очереди `MIXER_DEPOSIT` или `UNINDEXED_BRIDGE`, цикл ставит статус `awaiting_human` и ждёт клика.

2. **Step 2B · `COMPACT_STATE_BUILD` (Код, 5 мс):**
   * Python строит компактный **Semantic State (`< 2,000 токенов`)**:
     * `fund_accountability`: сколько % суммы уже дошло до CEX/Mixers/Sinks, сколько ещё в `active_frontier`.
     * `active_frontier`: топ-8 нераскрытых узлов (`id`, `chain`, `taint_pct`, `taint_usd`, `reason`, `tags`, `ev_ids`).
     * `recent_events` (дельта последнего шага) + `active_hypotheses`.
     * В LLM **никогда** не попадает сырой 50 KB JSON из Etherscan/AvaCloud.

3. **Step 2C · `MODEL_ROUTING & DECISION` (ИИ — выбирается кодом по типу узла!):**
   * **Обычная развилка (`fork` / приоритизация веток / выбор, нужен ли OSINT):** → вызывается **Grok Fast** (`<1s`). Вызывает 1–3 параллельных тула:
     * `explore_node(node_id, direction, taint_mode)` — развернуть выбранную ветку (внутри снова отработает весь авто-пайплайн Step 1!).
     * `osint_investigate(target, hint)` — пробить ключевой suspect-кошелёк / кластер через Olostep/Apify (X, Chainabuse, GitHub, ENS).
     * `update_investigation(action="prune" | "record_hypothesis" | "finish")`.
   * **Сложная семантика (`MIXER_DEPOSIT`, `UNKNOWN_CONTRACT`, `INSTANT_EXCHANGER`, спорная корреляция):** → автоматическая эскалация на **Grok Reasoning**:
     * Вызывает `inspect_complex_tx(tx_hash, chain)` для понимания механики эксплойта/дрейнера (например, сплит 80/20 оператора дрейнера).
     * Вызывает `score_mixer_exits(deposit_ev_id, pool, window_hours)` → получает от Python детерминированную раскладку `Δt + Gas Price + Relayer + FIFO + Reuse` → оценивает правдоподобие и записывает гипотезу (`kind="mixer_prob"`, пунктирная стрелка с `confidence: 0.30–0.85` строго со ссылкой `[EV-XX]`).

4. **Step 2D · `POLICY_GATE + EXEC + SSE` (Код):**
   * `Policy Gate`: проверяет Pydantic-схемы, regex адресов (EVM `0x...` vs AVAX `X-avax1...` vs BTC), DLP-фильтр на OSINT (никаких секретов в запросах), оборачивает ответы OSINT в `UNTRUSTED_DATA`.
   * Выполняет тулы параллельно (`asyncio.gather`), мутирует SQLite `EvidenceGraph`, минтит новые `EV-XX`.
   * Стримит на фронтенд: `step_log`, `graph_patch`, `hypothesis_added` (с `actor_id`).
   * Логирует шаг, токены, latency и `EV-IDs` в **Langfuse (`@observe()`)**.

5. **Step 2E · `SETTLEMENT MASKING` (Код):**
   * За 2 шага до `max_steps` (или за 10s до `timeout`) код **маскирует** исследовательские тулы (не удаляя из `tools`, чтобы не ломать KV-cache!) и разрешает только `update_investigation(record_hypothesis / finish)` — прогресс не теряется.

---

### STEP 3 · PRE-EVAL DETERMINISTIC GATE (0.1 сек, 0 LLM)
* **Кто работает:** **Python `verifier.py`**.
* **Что проверяет перед финалом:**
  1. Все `EV-XX` в гипотезах реально существуют в таблице `cases` / `edges` SQLite.
  2. Закон сохранения taint-массы (исходящий taint ≤ входящего + 3% допуск на газ/слиппедж).
  3. Ни один поддерживаемый мост (THORChain, Avalanche Atomic/ICM/`BTC.b`, Wormhole, LayerZero) не остался `unresolved` из-за сетевого сбоя.
  4. Для главных suspect-кошельков выполнен check `gas_funder`.
* Если найден авто-исправимый пробел (например, ретрай моста) — код допрогоняет его сам **без вызова LLM**.

---

### STEP 4 · SKEPTIC AUDIT (3 – 5 сек, опционально в 6ч MVP / обязательно в v2)
* **Кто работает:** **Grok Reasoning** в отдельном чистом контексте (`actor_id="skeptic"`).
* **Что проверяет (только семантику!):**
  * Не выдан ли эвристический вывод по Tornado Cash или OSINT за 100% факт (проверяет адекватность `confidence`).
  * Не спутан ли benign DEX/агрегатор/hot wallet биржи с личным кошельком злоумышленника.
  * Нет ли манипуляции выводами через текст внутри скам-токенов / мемо / OSINT-страниц (prompt injection check).
* **Выход:** `APPROVE` → переход к Step 5; или `REOPEN_FRONTIER` с конкретным `node_id` (не более 1 доп. раунда, чтобы не затягивать демо).

---

### STEP 5 · DOSSIER SYNTHESIS, CITATION VERIFIER & EXPORT (3 – 6 сек)
* **Кто работает:** **Grok Reasoning** → **Python Citation Verifier** → **Python Dossier Generator**.
* **Строгий порядок:**
  1. **Synthesis (`Grok Reasoning`):** получает финальный `EvidenceGraph` (`<3k tokens`) и генерирует:
     * Executive Summary расследования (3–5 предложений);
     * Описание ключевых фаз отмывания (Exploit → DeFi Swap → Cross-Chain Hop → Mixer / Cash-out).
     * **Жёсткое правило:** модель **не пишет** полные хеши и точные суммы из памяти — в тексте разрешены только ссылки `[EV-01]`, `[EV-04]`, `[EV-09]`.
  2. **Zero-Hallucination `Citation Verifier` (`Python`):**
     * Парсит все `[EV-XX]` из ответа модели.
     * Если хотя бы один `[EV-XX]` не существует в SQLite → fail-closed ретрай (1 раз с явным списком битых ID) или жёсткий отказ.
     * Подставляет точные `tx_hash`, суммы, токены, UTC timestamp и кликабельные ссылки **Etherscan / Snowtrace (Avalanche) / Mempool.space** прямо из БД.
  3. **Deterministic Dossier Compilation (`Python`):**
     * Формирует единый пакет (**PDF / Markdown / JSON Graph**):
       * Executive Summary (гидрированный и проверенный);
       * Chronological Flow Table (генерируется **чистым Python** прямо из `edges` SQLite — 0% риска ошибки в таблице!);
       * Attribution & Sanctions Proof (GraphSense TagPacks + OFAC SDN с указанием `source_uri`);
       * Предзаполненный шаблон **`CEX Emergency Freeze Request`** (если найден CEX deposit);
       * Прямая ссылка на **Langfuse Audit Trail** (`Chain of Custody`).
     * **HITL Gate:** любая реальная внешняя отправка Freeze Request / вебхука требует явного подтверждения человека в UI.
     * **SSE Push → UI:** `dossier_ready`.

---

## 5. Архитектура агентов: v1 (6 часов хакатона) vs v2 (Multi-Agent Swarm)

Вся прелесть `EvidenceGraph` (SQLite WAL) + поля `actor_id` в каждом `GraphPatch` и SSE-событии — **v1 и v2 используют один и тот же бэкенд-движок без переписывания**:

| Аспект | **v1 — Хакатон (6 часов, 12:00–18:00)** | **v2 — Production / Post-Hackathon** |
| :--- | :--- | :--- |
| **Количество агентов** | **1 Lead Investigator** (`actor_id="lead_agent"`) с дуальным роутингом **Grok Fast** (роутинг) + **Grok Reasoning** (сложные узлы + синтез) + опциональный 1-pass **`skeptic`** перед досье. | **Coordinator (Planner)** + параллельные узкие субагенты по 3 паттернам (Parallel Fan-Out, Context Isolation, Generator+Skeptic):<br>• `tracer_evm` / `tracer_avax` / `tracer_btc` — параллельные ветки<br>• `bridge_mixer_agent` — глубокий демиксинг и неиндексированные мосты<br>• `osint_agent` — параллельный off-chain OSINT (изолирован без секретов)<br>• `skeptic` — независимый аудит перед экспортом |
| **Обмен состоянием** | Единый `EvidenceGraph` в SQLite WAL | Тот же общий `EvidenceGraph` (или PostgreSQL) + строгие Pydantic-схемы (`actor_id` на каждом патче) |
| **Подключение Brain** | `APIHarnessBrain` → `LLMProvider` (дефолт Grok API, 1 клик на Claude/OpenAI/Gemini) | + `ExternalAgentBrain` через **ChainSnitch MCP Server** (подключается Claude Code / Codex / Antigravity как внешний мозг поверх нашего GUI и Verifier) |

---

## 6. Наглядный посекундный прогон Hero Case (`0s → 45s`)

Пример: **Cross-Chain Heist (`ETH → Uniswap → THORChain / Avalanche C-Chain → Tornado Cash → Binance Deposit`)**:

| Время | Этап | Кто работает | Что именно вызывается | Что видит жюри на экране (SSE) |
| :--- | :--- | :--- | :--- | :--- |
| `0–1s` | **Step 0** | Python Regex | Парсит `tx_hash` (Ethereum), создаёт кейс в SQLite, открывает Langfuse Trace. | Открывается 3-панельный Workspace, появляется Seed Node. |
| `1–4s` | **Step 1** | **Python Auto-Pipeline (0 LLM)** | `fetch_transfers` (Etherscan V2) → `lookup_attribution` (`<1ms` TagPacks/OFAC) → `unpack_defi_semantics` (видит Uniswap Swap → `BRIDGE_DEPOSIT` в THORChain) → **авто-вызов `resolve_crosschain_hop`** (THORChain Midgard находит выход на **Avalanche C-Chain!**) → **Routescan/AvaCloud** подтягивает хопы на AVAX → `cluster_wallets` (`ecrecover` C↔X↔P + gas-funder) → минт `EV-01..EV-06`. | За 3 секунды граф сам прорисовывает цепочку: `ETH Wallet` → `Uniswap Swap` → `THORChain` → **`AVAX C-Chain`**! |
| `4–6s` | **Step 2** | **Grok Fast** | На AVAX C-Chain развилка (`fan-out = 2`): 60% ушло дальше на `0x4b0...` (`EV-07`), 40% ушло в пул миксера (`EV-08`). Grok Fast за `<1s` параллельно вызывает `explore_node(0x4b0...)` и передаёт узел миксера на эскалацию. | Слева в `AgentFeed` появляются карточки шагов Grok с бейджами `[EV-07]`, `[EV-08]`. |
| `6–11s` | **Step 2** | **Python Auto-Pipeline** | Ветка `0x4b0...` автоматически пролетает 2 хопа по AVAX → попадает на адрес с тегом **`Binance Deposit`** (GraphSense TagPack) → **Auto-Sink Pruning** останавливает ветку, фиксирует `CASH-OUT TARGET (KYC)` (`EV-09`). | Загорается зелёный узел `Binance Deposit (KYC)` + бейдж `Accounted: 60%`. |
| `11–18s` | **Step 2** | **Python Mixer Scorer → Grok Reasoning** | `score_mixer_exits(EV-08)` находит Top-3 кандидата (`Δt: 14m +35`, `Exact Gas Match +40`, `FIFO #1 +15` → `90%`). **Grok Reasoning** проверяет отсутствие противоречий и записывает `hypothesis` (`confidence: 0.84`, `[EV-08, EV-10]`). | Рисуется красная карточка миксера и **пунктирная стрелка (84%)** к вероятному выходу. |
| `18–30s` | **Step 2A (HITL)** | **Человек (UI клик) → Python OSINT** | Жюри/ведущий кликает по подозреваемому узлу → жмёт **`[🔍 Run OSINT Lookup]`**. `/steer` прерывает очередь → **Olostep/Apify** находит тред в Chainabuse/X и ENS-имя → патч в граф (`EV-11`). | В правом `NodeInspector` наживо появляются OSINT-карточки со ссылками. |
| `30–36s` | **Step 3–4** | **Python Pre-Eval Gate → Grok Reasoning (Skeptic)** | Код проверяет 100% `EV-01..EV-11` и taint-массу (`OK`). Skeptic подтверждает адекватность `confidence: 0.84` (`APPROVE`). | Статус кейса: `Verified · Ready for Dossier`. |
| `36–42s` | **Step 5** | **Grok Reasoning → Citation Verifier → PDF** | Пользователь жмёт `Export Case Dossier`: Grok пишет summary по `[EV-XX]`, Python Verifier гидрирует точные хеши/ссылки Snowtrace & Etherscan, рендерит **PDF + `CEX Emergency Freeze Request` + Langfuse Audit Trail URL**. | Открывается готовое досье, 0 галлюцинированных хешей, 2-минутное демо закрыто идеально. |
