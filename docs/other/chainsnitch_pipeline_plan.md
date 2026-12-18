# ChainSnitch — Пошаговый план пайплайна (Порядок вызовов, Тулы, Модели ИИ и Агенты)

> **Контракт UI.** [types.ts](../../contract/types.ts) определяет публичные запросы и события. [Повтор Ronin](../../contract/ronin_events.json) показывает EVM-сценарий. Сценарий BTC → AVAX, дополнительные команды и будущие интеграции ниже описывают возможности движка вне текущего контракта UI. Для локального повтора доступны остановка и записанный выбор, см. [запуск](../../README.md).

> **Основа:** синхронизировано с каноническим [master_prompt.md](./master_prompt.md), [tool_research.md](./tool_research.md) и контрактами `docs/contracts/` (FastAPI + SSE + SQLite WAL + React Flow + Grok + Mempool/Blockstream + THORChain Liquify Midgard/THORNode + Avalanche Data API / Routescan / Sourcify + локальные GraphSense TagPacks / OFAC SDN). Архитектурное правило: **код детерминированно собирает жёсткие доказательства (`EV-XX`) и считает баланс, а Grok ведёт научный цикл проверки гипотез (`record_hypothesis → hard tool with hypothesis_id → resolve_hypothesis`) поверх этих данных**.

---

## 1. Карта исполнителей: Код vs Модели ИИ vs Человек

| Исполнитель | Модель / Движок | Когда включается | Что делает | Права записи в `EvidenceGraph` |
| :--- | :--- | :--- | :--- | :--- |
| **Deterministic Engine** | **Python 3.12 (0 LLM)** | На старте (ингест seed и индексной связки моста), внутри каждого жёсткого тула, в гейте `resolve_hypothesis`, перед синтезом и экспортом | Regex/checksum-парсинг, фетч tx (+ SQLite `api_cache`), индексная связка THORChain, детерминированное выполнение 4 жёстких тулов (`inspect_complex_tx`, `explore_node`, `osint_investigate`, `score_mixer_exits`), `Fraction`/Haircut учёт, минт `N-XX` / `EV-XX` / `C-XX` / `H-XX`, гейт `resolve_hypothesis`, `Citation Verifier`. | **Единственный**, кто мутирует узлы, рёбра, суммы, `EV-ID` и `observed` claims |
| **Lead Investigator (Hypothesis Loop)** | **Grok** *(Fast/Reasoning или единая доступная модель через `LLMProvider`, `parallel_tool_calls=false`)* | На каждом открытом вопросе (`router_recipient_unclear`, атрибуция получателя, развилка 80/20, дальнейшее движение, неизвестный контракт, миксер) | Формулирует фальсифицируемые гипотезы `H-XX` с явной альтернативой и `test_tool`, вызывает 1 жёсткий тул с `hypothesis_id`, сопоставляет вернувшиеся `EV-YY` и закрывает `H-XX` (`supported` / `refuted` / `inconclusive`). | Только через 5 валидируемых действий (`hypotheses` и выбор тулов; без записи `observed` или сумм) |
| **Skeptic Evaluator** *(изолированный аудит)* | **Grok** *(чистый изолированный контекст, без тулов)* | После формальной проверки перед финальным рендером досье | Проверяет все `C-XX` и `H-XX`: наличие жёстких `test_result` EV для каждой закрытой гипотезы (`hypotheses_tested`), учёт альтернатив, ложные выводы о кэш-ауте/личности/миксере и prompt injection. | Только вердикт `APPROVE` / `REOPEN_FRONTIER` / `REJECT` |
| **Human Investigator** | **UI Spatial Steering** (`POST /api/cases/{id}/steer`) | В любой момент (в `Co-Pilot` — на развилках; в `Autonomous` — прерывает очередь) | Кликает по узлу на графе: `Deep-Dive`, `Resolve Bridge`, `Score Mixer`, `Run OSINT`, `Prune Sink`, `Pin to Dossier`, подтверждает HITL-отправку Freeze Request. | Высший приоритет в `Interrupt Queue` |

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
    S0["STEP 0 · INTAKE (0–0.5s)<br/>Python Regex/EIP-55/vout → seed<br/>(+ Grok triage_v1 ТОЛЬКО если свободный текст)"]
    S1["STEP 1 · SEED & BRIDGE INDEX INGEST (0.5–3s, 0 LLM)<br/>1. fetch seed tx (BTC vout:0 → EV-01)<br/>2. bridge index linkage (THOR Midgard/THORNode → EV-02)<br/>3. outer destination tx (AVAX router tx → EV-03)<br/>4. Open frontier questions (router_recipient_unclear, attribution, splits) → SSE Push"]
    S2A["STEP 2A · HUMAN INTERRUPT CHECK<br/>POST /api/cases/{id}/steer (SteerRequest)"]
    S2B["STEP 2B · COMPACT STATE (&lt;2k tok)<br/>Static lead_v1 + 5 schemas + Dynamic FRONTIER, HYPOTHESES, EVIDENCE"]
    S2C["STEP 2C · GROK HYPOTHESIS LOOP (1 tool / turn)<br/>1. record_hypothesis (H-XX + alternative + test_tool + falsification_criteria)<br/>2. Hard tool with hypothesis_id: inspect_complex_tx / osint_investigate / explore_node / score_mixer_exits<br/>3. resolve_hypothesis (H-XX → supported / refuted / inconclusive по новым EV)"]
    EX["STEP 2D · PYTHON POLICY, HARD EXEC &amp; RESOLUTION GATE<br/>Schema + Policy + Budget → жёсткий тул или проверка resolve_hypothesis<br/>→ Mint EV-YY / observed C-XX / Fraction ledger → SQLite WAL → SSE"]
    G3{"Стоп-условие?<br/>(frontier=0 &amp; гипотезы закрыты / max_steps=12 / 45s / finish)"}
    S3["STEP 3 · PRE-EVAL DETERMINISTIC GATE (0.1s, 0 LLM)<br/>Python: проверка EV-ID, равенства долей Fraction=1,<br/>наличия test_result EV у каждой закрытой H-XX"]
    S4["STEP 4 · SKEPTIC AUDIT (3s, skeptic_v1 без тулов)<br/>Изолированный аудит C-XX и H-XX: 5 проверок<br/>вкл. hypotheses_tested и защиту от prompt injection"]
    G4{"Вердикт Skeptic?"}
    S5["STEP 5 · SUMMARY + LOCAL RENDER (3s)<br/>1. summary_v1 упорядочивает C-XX, H-XX (подтв. и опровергн.) и limitations<br/>2. Python рендерит JSON / Markdown / печатный HTML без свободного текста LLM"]

    S0 --> S1 --> S2A
    S2A --> S2B --> S2C --> EX --> G3
    G3 -->|"Продолжить"| S2A
    G3 -->|"Готово (или SETTLEMENT_MODE)"| S3
    S3 -->|"Пробел в проверке"| S2A
    S3 -->|"Pass"| S4 --> G4
    G4 -->|"REOPEN_FRONTIER (макс 1 раз)"| S2A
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
   * Отправляет события `CaseEvent` по SSE. Для журнала использовать `thought` (публичное описание), `tool_call`, `evidence` и `tool_result`. Только `graph_patch` с `data.actor` и упорядоченными `ops` меняет граф UI.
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

Вся прелесть `EvidenceGraph` (SQLite WAL) + поля `actor_id` во внутреннем журнале — **v1 и v2 используют один и тот же бэкенд-движок без переписывания**:

| Аспект | **v1 — Хакатон (6 часов, 12:00–18:00)** | **v2 — Production / Post-Hackathon** |
| :--- | :--- | :--- |
| **Количество агентов** | **1 Lead Investigator** (`actor_id="lead_agent"`) с дуальным роутингом **Grok Fast** (роутинг) + **Grok Reasoning** (сложные узлы + синтез) + опциональный 1-pass **`skeptic`** перед досье. | **Coordinator (Planner)** + параллельные узкие субагенты по 3 паттернам (Parallel Fan-Out, Context Isolation, Generator+Skeptic):<br>• `tracer_evm` / `tracer_avax` / `tracer_btc` — параллельные ветки<br>• `bridge_mixer_agent` — глубокий демиксинг и неиндексированные мосты<br>• `osint_agent` — параллельный off-chain OSINT (изолирован без секретов)<br>• `skeptic` — независимый аудит перед экспортом |
| **Обмен состоянием** | Единый `EvidenceGraph` в SQLite WAL | Тот же общий `EvidenceGraph` (или PostgreSQL) + строгие Pydantic-схемы (`actor_id` на каждом патче) |
| **Подключение Brain** | `APIHarnessBrain` → `LLMProvider` (дефолт Grok API, 1 клик на Claude/OpenAI/Gemini) | + `ExternalAgentBrain` через **ChainSnitch MCP Server** (подключается Claude Code / Codex / Antigravity как внешний мозг поверх нашего GUI и Verifier) |

---

## 6. Наглядный прогон демо по циклу проверки гипотез (`BTC → THORChain → Avalanche C-Chain`)

Пример на реальной проверенной фикстуре [btc_thor_avax.json](../contracts/btc_thor_avax.json) (+ отдельно контрольная развилка 80/20 [split_control.json](../contracts/split_control.json)):

| Время | Этап | Кто работает | Что именно вызывается | Что видит жюри на экране (SSE) |
| :--- | :--- | :--- | :--- | :--- |
| `0–2s` | **Step 0–1** | **Python Seed Ingest (0 LLM)** | Читает BTC `vout:0` (137 000 sat, `EV-01`), связку THORChain Liquify Midgard/THORNode (`EV-02`) и верхнеуровневую tx на Avalanche (`EV-03`, где получатель — контракт роутера `0x00dc61...`). Оставляет доставку открытой (`coverage: 0%`). | Граф рисует `BTC vout:0 → THORChain → AVAX Router` + открытый вопрос `router_recipient_unclear`. |
| `2–6s` | **Step 2 (H-01)** | **Grok (`lead_v1`) → Python `inspect_complex_tx`** | Grok открывает гипотезу `H-01` (`router_passthrough`: роутер переслал всю выплату одному получателю vs удержание/сплит) и вызывает `inspect_complex_tx(tx_ev="EV-03", focus="asset_flow", hypothesis_id="H-01")`. Python сверяет Avalanche Data API `internalTransactions` + Routescan `TransferOut` + Sourcify ABI → минтит `EV-04`, `EV-05` (`10.28855504 AVAX`, `economic_deliveries=1`), обновляет ledger и `C-01 (observed)`. | На панели гипотез `H-01: OPEN → TESTING`, на графе появляется реальный получатель `N-03` с 1 экономической доставкой. |
| `6–9s` | **Step 2 (Resolve H-01)** | **Grok → Python Resolution Gate** | Grok вызывает `update_investigation(action="resolve_hypothesis", hypothesis_id="H-01", outcome="supported", support=["EV-04","EV-05"])`. Python проверяет, что `EV-04`/`EV-05` — свежие жёсткие `test_result` EV без конфликта. | `H-01` переходит в `SUPPORTED [EV-04, EV-05]`, `coverage: 100%` по плечу обмена. |
| `9–15s` | **Step 2 (H-02)** | **Grok → Python `osint_investigate` (local)** | Grok проверяет гипотезу `H-02` (`service_association`: является ли `N-03` известной биржей/сервисом из TagPacks/OFAC?) через `osint_investigate(node_id="N-03", purpose="check_label", source="local", hypothesis_id="H-02")`. Python возвращает жёсткий `EV-06` (`no_match`, дата снимка) → Grok закрывает `H-02` как **`refuted`**! | В инспекторе `H-02: REFUTED [EV-06]` — `cashout = false` доказан проверкой реестра, а не догадкой. |
| `15–22s` | **Step 2 (H-03 / HITL)** | **Grok / Оператор → `explore_node`** | При доступной истории AVAX Grok (или оператор через `POST /api/cases/{id}/steer`) проверяет `H-03` (`onward_continuation`: ушли ли средства дальше с `N-03`?) через `explore_node(node_id="N-03", ..., hypothesis_id="H-03")` и закрывает `H-03`. *(Отдельно на `split_control.json` показывается выбор 80%-й ветки `H-01` при сохранении 20% открытыми.)* | Видна работа Pause / Focus / Resume и живое обновление статуса `H-03`. |
| `22–28s` | **Step 3–5** | **Pre-Eval → `skeptic_v1` → `summary_v1` → Local Render** | Python проверяет инварианты долей и `hypothesis_evidence`. `skeptic_v1` независимо валидирует `C-01` и `H-01..H-03` (`hypotheses_tested: true` → `APPROVE`). `summary_v1` упорядочивает факты и проверенные гипотезы, Python рендерит JSON / Markdown / печатный HTML. | Готовое проверяемое досье с таблицей подтверждённых и опровергнутых гипотез, 0 галюцинаций. |
