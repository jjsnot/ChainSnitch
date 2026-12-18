# ChainSnitch — Як продукт працює для юзера, що під капотом і як презентувати

> **Фокус:** Робоча, амбітна версія для перемоги в обох треках (**€1,500 SpaceXSI Best AI Agent** + **€500 Crypto Club Vienna / Team1**).
> Це не «чат із блокчейном», а **Cursor для крипто-розслідувань** — просторовий граф-воркспейс + гібридний форензик-рушій із прозорим походженням даних (`provenance`) + Grok Agent Harness із перемикачами прослойок на льоту.

---

## ЧАСТИНА 1: Від лиця юзера (Що відбувається на екрані крок за кроком)

### Екран 0 — Вхід на сайт (Landing / New Case Bar)
Ти відкриваєш `ChainSnitch` у браузері. Ніякого маркетингового сміття, логінів чи 15 вкладок — одразу **чистий темний/світлий дослідницький інтерфейс** (як Linear / Miro / Arkham):

1. **По центру — головний рядок запуску розслідування (Case Input):**
   - Можна вставити **tx hash** (хеш крадіжки/транзакції), **адресу гаманця** (`0x...`, `bc1...`) або **природну фразу** (*«Прослідкуй викрадені 142 ETH з tx 0xabc... до точки виводу на біржу»*).
   - Поруч — компактний вибір параметрів (вже мають розумні дефолти):
     - Мережа: `Auto-detect` (`Ethereum`, `Avalanche C-Chain`, `Arbitrum`, `Base`, `Bitcoin`)
     - Глибина обходу: `Auto (up to 6 hops)`
     - Трасування за балансом до надходження
     - Режим: `Autonomous` (агент біжить сам) або `Co-Pilot` (зупиняється на міксерах/мостах і питає слідчого).
2. **Під рядком вводу — 3 швидкі кнопки «Hero Cases» (1 клік для демо):**
   - `[Ronin · 500 ETH → 5 ETH · 750 ETH mixed_funds]`
   - `[Stars Arena · Avalanche · 11 internal transfers]`
   - `[Independent THORChain swap · ETH → BTC]`
   *(Журі бачить, що можна натиснути реальний кейс або вбити будь-яку їхню адресу прямо зараз.)*

---

### Екран 1 — Живе розслідування (3-панельний Investigation Workspace)

Щойно ти натискаєш **«Start Investigation»**, інтерфейс плавно переходить у **3-панельний робочий простір**, і все оживає в реальному часі (жодних спінерів на 40 секунд!):

#### 1. Ліва панель — `Agent Reasoning & Hypotheses` (Живий хід думок Grok-агента)
Замість суцільного полотна тексту тут **структуровані картки кроків**, що з'являються кожні 1–2 секунди:
- `EV-01 · 500 ETH` — перший переказ у блоці, попередній баланс 0 wei.
- `EV-02 · 5 ETH` — наступний отримувач теж мав 0 wei.
- `EV-03 · 750 ETH` — повторне надходження першому отримувачу, позначка `mixed_funds`.
- **Блок «Active Hypotheses»** із прозорими евристичними балами (`score 87/100`), де кожен висновок має клікабельну плашку `[EV-03]` — клік підсвічує точну транзакцію на графі.

#### 2. Центральна панель — `Spatial Evidence Canvas` (Живий інтерактивний граф)
Це серце продукту (React Flow / XYFlow) — граф **малюється на очах** у міру роботи агента:
- **Вузли (Nodes)** мають чітку візуальну мову:
  - ⚪ *Звичайний гаманець (EOA)* — скорочена адреса + бейдж мережі (`ETH`, `AVAX`, `BTC`) + статус трасування (`mixed_funds`).
  - 🟣 *Міст / Своп (Bridge / DEX)* — наприклад, `THORChain Router`, `Stargate Bridge`, `Uniswap V3` (згорнуто в чисту семантичну картку, без 500 технічних внутрішніх викликів!).
  - 🔴 *Високий ризик (Mixer / OFAC / Exploit)* — `Tornado Cash 10 ETH`, `Lazarus Cluster`, підсвічений червоною рамкою.
  - 🟢 *Фінальна точка виводу (CEX Off-Ramp / Sink)* — `Binance Hot Wallet`, `OKX Deposit` — агент **автоматично зупиняє** трасування тут і ставить мітку `CASH-OUT TARGET (KYC)`.
- **Стрілки (Edges)** показують суму, токен, час, тип дії (`Transfer`, `Swap`, `Cross-Chain`, `Mixer hypothesis · score 82/100` — пунктирна лінія!).
- **Знизу канвасу — `Timeline Scrubber`:** повзунок часу, яким можна «прокрутити» всю схему відмивання хронологічно крок за кроком.

#### 3. Права панель — `Node & Evidence Inspector` (Деталі + Human-in-the-Loop)
Ти **клікаєш на будь-який вузол або стрілку на графі** — праворуч відкривається його досьє:
- Верифікована адреса, мережа, баланс, **джерело мітки** (*«GraphSense TagPack: exchanges.yaml»* або *«OFAC SDN List»*).
- **Список перевірених доказів (`Evidence IDs`)** з прямими посиланнями на Etherscan / Snowtrace / Mempool.space.
- Якщо це **міксер** — таблиця **«Top-3 Probable Exit Wallets»** з розкладкою балів: `Δt: 18 min (+35)`, `Exact Gas Price Match (+40)`, `FIFO Rank #1 (+15)` → `score 90/100`.
- Якщо запущено **OSINT** — картки знайдених згадок (X/Twitter, Chainabuse, ENS, GitHub) з посиланнями.
- **Кнопки Human-in-the-Loop керування (Spatial Steering):**
  - `[⚡ Deep-Dive This Branch]` — змушує агента пріоритетно копати саме цю гілку далі.
  - `[🌉 Resolve Cross-Chain Exit]` — шукає вихід із моста в іншій мережі (`AVAX`, `BTC`, `ARB`).
  - `[🧪 Score Mixer Exits]` — запускає детермінований алгоритм кореляції виходів із міксера.
  - `[🔍 Run OSINT Lookup]` — агент іде в інтернет (Olostep/Apify) шукати сліди власника адреси.
  - `[✂️ Prune as Noise / Sink]` — відрізає біржовий шум або хибну гілку, щоб агент не витрачав час.
  - `[📌 Pin to Case Dossier]` — закріплює цей вузол/доказ у фінальний звіт.

---

### Екран 2 — Фінальний артефакт (`Export Court-Ready Case Dossier`)
Коли шлях доведено (наприклад, знайдено вивід на CEX із KYC), слідчий натискає одну кнопку **«Export Case Dossier»** у верхньому правому куті:
1. Відкривається чисте прев'ю документа (експорт у **PDF / Markdown / JSON Graph**):
   - **Executive Summary** (коротке резюме справи, згенероване Grok виключно на основі `evidence_id`).
   - **Chronological Flow Table** (кожен хоп: час → звідки → куди → мережа → сума → клікабельний tx hash).
   - **Attribution & Sanctions Proof** (OFAC / GraphSense TagPacks із зазначенням джерела).
   - **Готовий шаблон `CEX Emergency Freeze Request`** (офіційний лист до compliance-відділу Binance/OKX/Kraken з точним депозитним хешем, часом і сумою для негайного замороження активів!).
   - **Forensic Audit Trail (Langfuse Link)** — посилання на повний лог кожного кроку агента й кожного виклику API (Chain of Custody).

---

## ЧАСТИНА 2: Як усе працює під капотом (Повна робоча архітектура)

Ніяких «іграшкових» компромісів: завдяки AI-кодингу (Grok Build) 2 розробники піднімають це як чистий, модульний full-stack проєкт.

### 1. Технологічний стек
- **Frontend:** `Next.js 15` (App Router) + `TypeScript` + `Tailwind CSS` + **`@xyflow/react` (React Flow)** + **`elkjs` / `dagre`** (авто-розкладка графа без наїздів вузлів) + `EventSource` (SSE-стрім).
- **Backend & Agent Harness:** `Python 3.12` + **`FastAPI`** + `asyncio` + `httpx` + `Pydantic v2`.
- **LLM Engine (Model-Agnostic з дефолтом Grok):**
  - **v1 (на хакатон):** Єдиний інтерфейс `LLMProvider` (через `LiteLLM` або тонкий адаптер OpenAI-compatible + Anthropic/Gemini). **Дефолт для демо і тестів — Grok API** (`base_url="https://api.x.ai/v1"`, кредити на місці), але через `.env` / UI-перемикач можна в 1 клік підключити **будь-яку іншу модель через API** (OpenAI, Claude, Gemini, OpenRouter, локальний Ollama).
    - *Fast Tier* — маршрутизація черги вузлів, вибір наступного тулу, класифікація намірів.
    - *Reasoning Tier* — аналіз неоднозначних розвилок (міксери/кросчейн), формулювання гіпотез, фінальний синтез досьє.
  - **v2 (закладаємо в архітектуру вже зараз, реалізуємо після MVP) — Pluggable External Brain (`AgentBrain` + MCP) & Multi-Agent Swarm:**
    - **External Brain:** Весь **Deterministic Forensics Engine + EvidenceGraph + Citation Verifier** живе як незалежний сервіс (ізольований від LLM-циклу) і легко обгортається в **ChainSnitch MCP Server**. Це дозволить перемкнути головний «мозок» (`AgentBrain`) на **Claude Code, Codex, Grok Build або Antigravity** (через MCP/CLI), зберігаючи наш GUI, 10 тулів і Zero-Hallucination Verifier без змін.
    - **Мультиагентність (Coordinator + Specialist Sub-Agents поверх спільного графа):** Коли крадені кошти розлітаються паралельно в 3 сторони (наприклад, ETH → THORChain, Tornado Cash, Avalanche C-Chain + OSINT), **Lead Investigator (Coordinator)** може запускати вузьких субагентів паралельно з ізольованими контекстами:
      - `ChainTracerAgent` — паралельно розкручує окремі гілки/чейн;
      - `BridgeMixerAgent` — спеціалізується на кросчейн-мостах і деанонімізації міксерів;
      - `OSINTAgent` — паралельно шукає off-chain сліди (Olostep/Apify), не блокуючи ончейн-трейсинг;
      - `Skeptic / Verifier Agent` — перевіряє гіпотези на хибнопозитивні збіги (наприклад, чи не змішались чужі кошти на hot wallet біржі) і коригує `heuristic score`.
    - *Чому це не потребуватиме переписування коду:* Увесь стан уже в v1 живе у спільному **`EvidenceGraph` (SQLite WAL)**, а не в приватній історії чату одного агента. Достатньо з першого дня додати поле `actor_id` у кожну SSE-подію та `GraphPatch` (у v1 завжди `"lead_agent"`, у v2 — `"tracer_avax"`, `"osint_agent"`, `"skeptic"`).
- **Storage & Speed Layer:** **`SQLite` (WAL mode)** — 3 таблиці в одному файлі:
  1. `attribution_tags` — передзавантажені **GraphSense TagPacks (YAML) + OFAC SDN + Etherscan Labels** (індекс по `address`, пошук `<1 ms`!).
  2. `api_cache` — прозорий read-through кеш усіх RPC/Explorer відповідей (рятує від rate-limitів і поганого Wi-Fi на хакатоні!).
  3. `cases` — збережений стан `EvidenceGraph` (JSON), кроки агента, нотатки слідчого.
- **Observability / Chain of Custody:** **`Langfuse`** Python SDK (обгортка `@observe()` на кожному кроці агента й тулі).

---

### 2. Верифіковані докази, межі висновків та перемикачі прослойок (`RuntimePolicy`)

Python зберігає напрямок, хеш, позицію переказу і цілі суми в wei або satoshi. Базовий рух коштів зберігається незалежно від статусу ребра трасування.

- `ObservedFact` — підтверджений переказ на адресу з нульовим попереднім балансом.
- `Hypothesis` — позитивний баланс дає `mixed_funds`, невідомий баланс дає `unknown_balance`. Для пізніших позицій перевіряємо активність отримувача в блоці. Для внутрішніх переказів потрібен точний стан перед надходженням.
- `Attribution` — мітка з джерелом та датою. Сам переказ не доводить власника.
- `VerifiedSwap` — дві перевірені частини обміну з конкретним BTC-виходом.

#### Чому ми не замикаємо систему намертво на жорстких прослойках
Поточна реалізація `backend/harness/verifier.py` працює в режимі `strict`: модель вибирає лише `case_id`, `ev_id`, `kind`, і **один помилковий або невалідний ID ламає все досьє**. Так само жорсткий детермінований парсер здатен заблокувати агента на нестандартному DeFi-контракті або мості, де сама LLM легко розбирається.

Тому **основний режим архітектури — `hybrid`**, а всі прослойки керуються через центральний `RuntimePolicy` (`backend/config/runtime_policy.py`), який можна перемикати в 1 клік (`.env`, `PATCH /api/runtime-policy` або прихована Dev-панель `Cmd+Shift+D` / `?debug=1`, не перевантажуючи основний UI):

| Перемикач (`RuntimePolicy`) | Default | Альтернативи | Поведінка |
| :--- | :--- | :--- | :--- |
| **Graph Engine** (`graph_engine_mode`) | **`hybrid`** | `deterministic`, `llm_direct` | У `hybrid` працюють детерміновані тули **і** LLM може напряму змінювати граф (`upsert_node`, `upsert_edge`, `annotate_node`); `deterministic` обмежує запис лише Python-рушієм; `llm_direct` обходить детермінований reasoning-шар. |
| **Citation Verifier** (`citation_verifier_mode`) | **`soft`** | `strict`, `off` | `soft` підставляє перевірені записи для валідних `[EV-XX]`, а для невалідних додає попередження без падіння всього досьє; `strict` відхиляє все досьє при будь-якій помилці (поточний `verifier.py`); `off` пропускає вивід LLM напряму. |
| **Auto Pruning** (`auto_pruning`) | **`on`** | `off` | Автоматично зупиняє обхід на підтверджених CEX/DEX sink'ах; при `off` дозволяє агенту копати далі без авто-обрізання. |
| **Reasoning Validation** (`reasoning_validation`) | **`advisory`** | `blocking`, `off` | `advisory` — Python перевіряє висновки/типи й повертає структуровані попередження, **не блокуючи** агента; `blocking` — жорстко відхиляє невалідні кроки; `off` — повний bypass. |

#### 4 ключові принципи прослойок
1. **LLM може напряму змінювати граф:** у `hybrid` і `llm_direct` агент не заблокований набором захардкоджених парсерів і може додавати вузли, ребра, нотатки та інтерпретації напряму.
2. **Python може попереджати про помилки без блокування агента:** у дефолтних режимах (`soft` + `advisory`) Python підсвічує розбіжності й непідтверджені ID як попередження, не зупиняючи розслідування і не руйнуючи досьє.
3. **Будь-яку прослойку можна відключити на льоту без втрати контексту:** зміна `RuntimePolicy` через API або Dev-панель миттєво змінює поведінку middleware/enforcement, не скидаючи поточний граф, історію розслідування й KV-cache (визначення тулів лишаються зареєстрованими, змінюється лише політика виконання).
4. **Зберігаємо походження даних і статус їх перевірки:** кожен вузол, ребро, гіпотеза й цитата зберігають метадані:
   - `provenance`: `"deterministic_engine"` | `"llm_direct"` | `"human_steer"`
   - `verification_status`: `"verified"` | `"advisory_warning"` | `"unverified"` | `"bypassed"`
   - `warnings`: список неблокуючих попереджень від Python (якщо є).

> **Емпіричний підхід:** закладаємо ці 4 перемикачі в архітектуру зараз, а далі через **ablation-прогін у `evals/run_evals.py`** на реальних кейсах визначаємо, які прослойки реально підвищують якість, а які не виправдовують свого існування. Евристики показуємо як `score 90/100`. Деталі відкладеної математики є в [README](../../README.md#known-limitations).

---

### 3. Життєвий цикл Agent Harness (State Machine)

Кожне розслідування працює як асинхронний state-machine loop із чергою пріоритетів (**Frontier Priority Queue**):

1. **`INTAKE`**: Парсимо ввід юзера (regex визначає `tx_hash`, `EVM address`, `BTC address`, або Grok витягує сутності з тексту).
2. **`SEED_INGEST`**: Детермінований фетчер тягне стартову транзакцію/адресу, миттєво проганяє через `lookup_attribution()` і стрімить перший вузол на фронтенд через SSE (`event: graph_patch`).
3. **`PLAN_NEXT_STEP` (Grok Fast)**: Агент отримує стислий стан графа (`active_frontier` — вузли, які ще не розкриті і не є sink'ами, з їхніми taint-сумами й тегами) і викликає 1 або кілька паралельних тулів.
4. **`EXECUTE_TOOLS` (Python Async + RuntimePolicy)**: Виконуються детерміновані форензик-тули та (в режимах `hybrid` / `llm_direct`) прямі мутації графа від LLM. Кожен крок:
   - оновлює `EvidenceGraph` новими вузлами/ребрами/доказами (`EV-xx`) із фіксацією `provenance` і `verification_status`;
   - за `reasoning_validation="advisory"` додає неблокуючі попередження Python (`warnings`), якщо виявлено розбіжності;
   - за `auto_pruning="on"` запускає **Auto-Sink Pruning** (якщо адреса має підтверджену мітку `CEX_HOT_WALLET` або high-volume sink — позначає `TERMINAL_SINK`, при `off` дозволяє копати далі);
   - пушить інкрементальний патч на фронт через SSE (`event: step_log`, `event: graph_patch`, `event: hypothesis_added`).
5. **`HUMAN_INTERRUPT_CHECK`**: Після кожного кроку цикл перевіряє чергу команд від користувача (`POST /api/cases/{id}/steer`) та актуальний `RuntimePolicy` (`PATCH /api/runtime-policy`, гаряче перемикання без втрати контексту). Якщо слідчий клікнув вузол на графі (*«Deep-Dive»*, *«Prune node»*, *«Run OSINT»*), його команда негайно отримує найвищий пріоритет!
6. **`STOP_OR_SYNTHESIZE`**: Коли всі високопріоритетні гілки дійшли до `CEX_OFFRAMP`, `SANCTIONED_ENTITY`, `UNRESOLVED_MIXER` або досягнуто `max_hops`, **Grok Reasoning** формує фінальний аналіз із посиланнями `[EV-xx]`, а `Citation Verifier` обробляє його згідно з політикою (`soft` за замовчуванням — підставляє перевірені факти й позначає розбіжності без падіння досьє; `strict` або `off` за потреби).

---

### 4. Повний набір форензик-тулів (10 детермінованих + прямі граф-тули в `hybrid`/`llm_direct`)

| # | Назва тулу | Що робить під капотом | Джерела даних |
| :--- | :--- | :--- | :--- |
| 1 | `fetch_transfers(addr, chain, after_ts)` | Тягне native + ERC-20/token перекази після часу крадіжки, фільтрує пил (`<$10`) | Etherscan V2 (ETH/ARB/BASE), **Routescan/AvaCloud (Avalanche C-Chain)**, Mempool.space (BTC) |
| 2 | `unpack_defi_semantics(tx_hash, chain)` | Перетворює сирі логи/calldata у **DeFi Semantic Unit** (`SWAP`, `BRIDGE_DEPOSIT`, `MIXER_DEPOSIT`, `TRANSFER`) *(ідея з AMLGuard)* | Transaction receipt logs + відомі сигнатури ABI роутерів |
| 3 | `resolve_crosschain_hop(tx_hash, chain)` | Знаходить парну транзакцію в іншій мережі (ETH ↔ BTC ↔ AVAX ↔ ARB) *(ідея з ABCTracer)* | **THORChain Midgard API** (`/v2/actions?txid=...`), **Wormholescan API**, **LayerZero Scan API**, LI.FI status API |
| 4 | `trace_inbound` | Перевіряє баланс перед надходженням. FIFO і Haircut відкладені. | Routescan balancehistory |
| 5 | `cluster_wallets(addr, chain)` | Об'єднує гаманці одного актора: перевіряє **gas-funder** (хто дав перший ETH/AVAX на газ), спільний CEX-депозит, BTC Common Input Ownership | On-chain first-tx lookup + UTXO inputs |
| 6 | `score_mixer_exits(deposit_tx, pool)` | Для депозиту в Tornado Cash / міксер сканує виходи з того самого пулу у вікні `[+1m .. +48h]` і ранжує кандидатів за `Δt`, збігом `gasPrice/priorityFee`, релеєром, FIFO-індексом та повторним використанням адрес | Etherscan logs по контракту пулу + детермінований скорер |
| 7 | `lookup_attribution(addresses)` | Миттєво тегує адреси (`Binance`, `Tornado Cash`, `OFAC Sanctioned`, `THORChain`, `Exploiter`) із точним зазначенням джерела | Локальна SQLite БД: **GraphSense TagPacks (YAML)** + **OFAC SDN** + **Etherscan Labels** |
| 8 | `osint_investigate(query_or_addr)` | Шукає off-chain сліди адреси/кластера (X/Twitter, Chainabuse, новини про хаки, ENS, GitHub) | **Olostep API** (або **Apify**) — спонсорські кредити! |
| 9 | `prune_or_tag_node(node_id, action)` | Позначає вузол як `CEX_SINK`, `DEX_ROUTER`, `NOISE` або `HIGH_PRIORITY` (може викликати як агент, так і людина кліком; підпорядковується `auto_pruning`) | Локальний `EvidenceGraph` |
| 10 | `compile_case_dossier(case_id)` | Збирає структуроване досьє + шаблон `CEX Freeze Request` + проганяє `Citation Verifier` у режимі `soft`/`strict`/`off` + додає Langfuse trace URL | `EvidenceGraph` + Grok Reasoning + `Citation Verifier` + Langfuse |
| + | `llm_mutate_graph` (`upsert_node` / `upsert_edge` / `annotate_node`) | Активно в `hybrid` (дефолт) і `llm_direct`: дозволяє LLM напряму змінювати граф із записом `provenance="llm_direct"` і неблокуючим `verification_status` | Локальний `EvidenceGraph` + `RuntimePolicy` |

---

### 5. Структура репозиторію та розподіл на 2 розробників (6 годин білду)

```text
ChainSnitch/
├── backend/
│   ├── main.py                  # FastAPI + SSE (/stream) + Steer (/steer) + RuntimePolicy (/runtime-policy)
│   ├── config/
│   │   └── runtime_policy.py    # Hot-toggle перемикачі: hybrid/soft/on/advisory + альтернативи
│   ├── harness/
│   │   ├── base.py              # Інтерфейс AgentBrain (v1: APIHarnessBrain, v2: ExternalAgentBrain)
│   │   ├── providers.py         # Model-agnostic LLMProvider (Grok default + OpenAI/Claude/Gemini/OpenRouter)
│   │   ├── agent_loop.py        # State machine + Dual-Tier routing + Langfuse @observe
│   │   ├── prompts.py           # System prompts + Evidence-ID & provenance guidance
│   │   └── verifier.py          # Citation Verifier (soft default | strict | off) + advisory warnings
│   ├── mcp_server.py            # [v2 planned] MCP-обгортка над forensics/ для Codex / Claude Code / Antigravity
│   ├── forensics/
│   │   ├── fetchers.py          # Etherscan V2, Routescan (AVAX), Mempool.space + SQLite cache
│   │   ├── semantics.py         # DeFi Semantic Units (swap/bridge/mixer detector)
│   │   ├── bridges.py           # THORChain Midgard, Wormholescan, LayerZero Scan
│   │   ├── taint_cluster.py     # FIFO/Haircut taint, peeling chain, gas-funder cluster
│   │   ├── mixer_scorer.py      # Tornado Cash timing/gas/FIFO/reuse probabilistic scorer
│   │   └── osint.py             # Olostep / Apify OSINT tool
│   ├── data/
│   │   ├── ingest_labels.py     # Завантаження GraphSense TagPacks + OFAC + Labels → SQLite
│   │   └── chainsnitch.db       # SQLite (tags + cache + cases)
│   └── dossier/
│       └── generator.py         # Court-Ready Markdown/HTML/PDF + CEX Freeze Request
└── frontend/
    ├── src/app/page.tsx         # New Case Input + 3-Panel Investigation Workspace
    ├── src/components/
    │   ├── EvidenceGraph.tsx    # React Flow + custom node cards + animated edges + Elkjs
    │   ├── AgentFeed.tsx        # Live SSE reasoning steps + Hypotheses with [EV-XX] pills
    │   ├── NodeInspector.tsx    # Details + Mixer Score table + OSINT + Spatial Steering buttons
    │   ├── TimelineBar.tsx      # Chronological scrubber
    │   └── DossierModal.tsx     # Court-Ready Dossier preview + Freeze Request + Export
```

#### Жорсткий 6-годинний спринт (`12:00–18:00`) для 2 людей + Grok Build:
- **12:00–12:45 (Синхронізація + Контракт):** Фіксуємо JSON-схему `GraphPatch`, `EvidenceNode`, `AgentEvent` (SSE). Dev A піднімає SQLite з TagPacks/OFAC + базові фетчери (ETH/AVAX/THORChain). Dev B піднімає Next.js + React Flow канвас на моковому SSE-стрімі.
- **12:45–14:30 (Core Engine + Live Canvas):** Dev A запускає Grok Agent Loop + 6 базових тулів (`fetch`, `semantics`, `bridges`, `taint`, `attribution`, `prune`) + реальний SSE. Dev B доробляє кастомні вузли (кольори, бейджі мереж, пунктирні ребра), `AgentFeed` і клікабельний `NodeInspector`.
- **14:30–15:30 (ІНТЕГРАЦІЯ MVP!):** Зшиваємо реальний бек і фронт. О **15:30** проганяємо Hero-кейс наживо — граф має вже реально бігти з Grok API і малюватись у браузері!
- **15:30–17:00 (Вау-фічі, які виграють призи):**
  - Dev A: `score_mixer_exits` (Tornado Cash евристики) + `osint_investigate` (Olostep/Apify) + **Langfuse** `@observe()` + `compile_case_dossier` (з `Citation Verifier` і CEX Freeze Request).
  - Dev B: кнопки **Spatial Steering** (`Deep-Dive`, `Resolve Bridge`, `Run OSINT`, `Prune`) + `Timeline Scrubber` + красивий `DossierModal` з експортом PDF/MD.
- **17:00–17:30 (Полірування + Прогрів кешу):** Проганяємо всі 3 окремі приклади (кеш SQLite автоматично наповнюється реальними ончейн-даними → жодного ризику 429 на демо!), чистимо візуал, фіксимо дрібні баги.
- **17:30–18:00 (Код-фриз + 3 репетиції 2-хвилинного демо з таймером).**

---

## ЧАСТИНА 3: 3 варіанти презентації (2 хвилини, ZERO слайдів)

Оскільки презентацій/слайдів немає, ось 3 сценарії подачі — обирайте під конкретну ситуацію на столі журі або на сцені:

### Варіант A — Ronin на Ethereum

- `0:00–0:25` Відкрити [гілку Ronin](../../evals/cases/native.json) і показати 500 ETH та нульовий баланс перед надходженням.
- `0:25–0:55` Перейти до переказу 5 ETH. Звірити отримувача та джерело запису.
- `0:55–1:25` Показати повторне надходження 750 ETH. Залишок 32 103 411 039 000 wei означає `mixed_funds`. Не приписувати точну частку наступним переказам.
- `1:25–2:00` Показати, як перевірка відхиляє спробу подати гіпотезу як факт. Незалежний ETH → BTC swap відкривається окремо.

### Варіант B — «ChainSnitch vs Vanilla Coding Agent» *(Вбивчий для SpaceXSI €1,500 Main Prize)*
- **Суть:** Якщо суддя від SpaceXSI явно сфокусований на AI-агентах і питає *«чим це краще за Claude Code / Grok CLI?»*.
- **Посекундно:**
  - `0:00–0:25` — Показуєте короткий скриншот/вкладку поруч: звичайний CLI-агент отримав ту саму адресу з 10k транзакцій → вибух контексту, текстова «простиня», пропущений кросчейн-міст.
  - `0:25–1:30` — Перемикаєтесь на **ChainSnitch**: той самий Grok усередині нашого спеціалізованого харнесу за 30 секунд автоматично згортає DeFi-шум, відсікає біржові sink'и, малює чистий граф, дає вам кліком направити гілку.
  - `1:30–2:00` — Показуєте код-перевірку `Citation Verifier` + `Langfuse Trace`: *«Це доказ, що майбутнє AI-агентів — не промпти в терміналі, а вертикальні evidence-constrained харнеси з просторовим GUI.»*

### Варіант C — «Judge Live Challenge» *(Ідеально для 1-на-1 біля столу з крипто-журі Team1 / CCV)*
- **Суть:** 60 секунд швидкий прогін Hero-кейсу + 60 секунд: *«Назвіть будь-яку адресу на Ethereum або Avalanche C-Chain (хоч ваш власний публічний гаманець або відомий хак) — проженемо прямо зараз»*.
- **Чому працює:** Ніщо не переконує крипто-розробників сильніше, ніж доказ, що це не «захардкоджене відео», а справжній живий мультичейн-рушій із миттєвими TagPacks та реальним API.
