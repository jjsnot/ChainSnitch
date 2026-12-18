# ChainSnitch · План демо та матеріали хакатону

**Демо без слайдів.** Почати з хешу Ronin, дати слідчому обрати гілку й показати, чому 750 ETH залишають відкрите питання. [Сценарій і розподіл роботи](product_architecture_and_demo.md) · [Контрольні приклади](testing_and_evals.md)

## Що показати журі

- **AI Agent.** Grok додає гіпотезу на граф до перевірки. Слідчий просить розкрити гілку. Покажіть, як агент уточнює зв’язок після отримання даних.
- **Crypto.** Відкрити джерело суми та баланс перед надходженням. Якщо готовий приклад для Avalanche, показати Stars Arena окремо.
- **Запасний варіант.** Підписати записане відтворення. Кеш відповідей оглядачів не замінює доступу до моделі.

## Матеріали для підготовки

Далі — попередні дослідницькі нотатки, ідеї для майбутніх версій і кандидати на інтеграцію. Обсяг першої версії визначає специфікація. Умови доступу до API слід перевірити перед використанням.

### Базові факти (`luma.com/spacexai-vienna`)
- **Назва:** Grok Build Hackathon Vienna (організатор: **SpaceXSI for Vienna**)
- **Локація:** WU Library & Learning Center, Відень (300 місць)
- **Формат команд:** Соло або команди до 4 людей (команди фіксуються о 12:00)
- **Таймлайн дня (Пт, 18 грудня, 10:00–21:00 CET):**
  - `10:00` — Відкриття дверей
  - `12:00` — Старт білду (**лише 6 годин на розробку на місці!**)
  - `18:00` — Дедлайн білду
  - `18:00–19:30` — Оцінювання журі + їжа (**90 хвилин на ~75–100 команд → у вас буде 2–3 хвилини на демо!**)
  - `19:30–20:30` — Оголошення переможців і живі демо на сцені
- **Кредити на місці:** Роздають безкоштовні кредити на **всі моделі Grok, Grok Build, Grok Bot і Mazed** (*«Spend them all. That's the point.»*).
- **Призовий пул (€4,000 кеш + €500 кредити):**
  1. **€1,500 — 1st Place (SpaceXSI):** *«for the best overall AI agent»* — **НАША ЦІЛЬ #1**
  2. **€500 — Crypto Challenge (Crypto Club Vienna & Team1):** *«for the best project in the crypto space»* — **НАША ЦІЛЬ #2**
  3. *€1,000 + €500 кредитів — Mazed Challenge:* voice/video call agent (не розпорошуємось).
  4. *€1,000 — Imploa Challenge ("Beyond the Terminal"):* shared workspace для команди й coding-агентів без терміналу (не розпорошуємось, хоча наш GUI-харнес ідейно дуже близький до концепції «за межами терміналу»).
- **Спонсори та партнери:** SpaceXSI, Mazed, Imploa AI, **Team1**, **Apify**, **Olostep**, Labyrinth Labs, Red Bull, **ABC Research**, **Daytona**, **Langfuse**, WU Ignite Ventures, *brutkasten* (медіа).
- **Хости:** Muhlis Olcay (CEO mazed.ai), Abdul Basit Banbhan (SpaceXSI Community Ambassador, Cognition Ambassador, AI MSc @ JKU), Daria Rybakova (Crypto Club Vienna).

## Конкурентний ландшафт: які готові AI-рішення вже існують і як відлаштуватися

Готові рішення на ринку вже є — і важливо знати їх поіменно, щоб впевнено відповідати крипто-журі:

### Існуючі гравці
- **Enterprise-гіганти ($50k–$250k+/рік, закритий black-box SaaS):**
  - **Chainalysis** — *Blockchain Intelligence Agents / Chain AI Workspace* (агенти для запитів і автоматизації поверх Reactor).
  - **TRM Labs** — *Ardence* + *Co-Case Agent* (агент, що трекає потоки, підтягує зовнішні дані й збирає case file).
  - **Elliptic** — *Elliptic Copilot* (кросчейн-аналіз і генерація SAR-звітів).
  - **AnChain.AI** — агентний AML та DeFi-форензик для регуляторів і бірж.
- **Self-serve Web3-інструменти з AI (найближчі аналоги):**
  - **BlockSec `trace.ai`** (від творців MetaSleuth) — вводиш адресу/tx/опис інциденту → AI-агент автоматично простежує вкрадені кошти між чейнами й генерує репорт.
  - **AMLBot AI Tracer** — self-service AI-трейсер для побудови візуальних графів і перевірки міток ризику.
  - **Recoveris** — генерує юридично оформлені пакети доказів для повернення активів.
- **Open-Source (окремі компоненти, але немає цілісного рішення):**
  - **GraphSense** (Відень) — топ open-source платформа з кластеризацією і **TagPacks**, але без AI-агентного харнесу.
  - **FraudGraph AI** (`fraudgraph-ai/fraudgraph`) та **SENGRA** (`Precise-Goals/sengra`) — графові мультиагентні системи для фінансового фроду, не заточені під кросчейн-крипту (мости, Tornado Cash, EVM/AVAX/BTC).
  - **Txplain** (`txplain/txplain`) — пояснює окремі транзакції, але не веде багатокрокові розслідування.

## Як реально працюють крипто-слідчі (Оточення, Воркфлоу, Кейси)

### Справжні інструменти ринку (що позичити в наш UX)

| Інструмент | Хто користується | Головна суперсила | Що ми позичаємо в ChainSnitch |
| :--- | :--- | :--- | :--- |
| **Chainalysis Reactor** | ФБР, IRS-CI, поліція, великі біржі | Інтерактивний граф, згортання кластерів, розпаковка DEX/мостів, AI-копілот, докази для суду | **Інтерактивний граф + доказове досьє** з прив'язкою кожного факту до tx hash |
| **TRM Labs / Elliptic** | Банки, комплаєнс, VASP | Миттєвий кросчейн-трейсинг (Holistic Tracing), прозорий risk score + рівень впевненості | **Cross-chain hops на одному графі** + прозорий heuristic score для кожної гіпотези |
| **MetaSleuth** (BlockSec) | Web3-безпека, дослідники хаків | Авто-побудова дерева потоків коштів, глибокий парсинг DeFi/смартконтрактів | **Авто-розпаковка DeFi-транзакцій** (swap/bridge замість сирого hex) |
| **Breadcrumbs** | Незалежні слідчі, журналісти | Кастомна дошка розслідування + накладання OSINT (Telegram, X, форуми) прямо на вузли | **Human-in-the-Loop дошка**: нотатки, прунінг гілок, накладання OSINT-карток |
| **Arkham Intelligence** | ZachXBT, трейдери, аналітики | Деанонімізація сутностей (Entity labels) — не адреси, а *імена* організацій/бірж | **Агрегація адрес у сутності** («Binance Hot Wallet», «Tornado 100 ETH», «THORChain Router») |
| **GraphSense** (Відень, OSS) | Європейські правоохоронці, академія | Open-source кластеризація + відкриті **TagPacks** (YAML з прозорим походженням тегів) | **Відкрита схема TagPacks** + повна прозорість алгоритмів (не black-box) |

### 4 відомі реальні кейси (для розуміння практики та натхнення)
- **Bitfinex Hack (2016 → арешт 2022, Ilya Lichtenstein & Razzlekhan):** 119,756 BTC лежали роками, але щойно хакери почали малими порціями відмивати їх через міксери, darknet-маркети й біржі — блокчейн-пам'ять та аналіз зливів дозволили відстежити й конфіскувати мільярди.
- **Genesis Creditor Theft ($243M, 2024 — кейс ZachXBT):** Соціальна інженерія, викрадення $243M у BTC, блискавичне дроблення, свопи через обмінники та міксери. ZachXBT поєднав ончейн-трейсинг із OSINT (витік відео/чатів, зв'язки адрес), що призвело до реальних арештів і заморозки мільйонів.
- **Bybit Hack / Lazarus Group ($1.4B+, КНДР):** Класичний приклад сучасного відмивання — миттєвий fan-out на сотні гаманців, масове використання **THORChain** для кросчейн-свопів ETH → BTC без KYC.
- **Tornado Cash & Ronin/Harmony Bridges:** Показує, як поєднання ончейн-евристик (таймінг, суми, пов'язані релеєри) + санкційних списків OFAC дозволяє автоматично підсвічувати ризик і ймовірні виходи з міксера.

> **Основний сценарій** — [гілка Ronin](./testing_and_evals.md) із двома нульовими початковими балансами та контрольним змішуванням. Stars Arena і незалежний swap демонструємо окремо.

---

## Наукова база (Papers) та Open-Source / API стек

### 4 наукові роботи, з яких варто взяти архітектурні ідеї

1. **RISKTAGGER** (`arXiv:2510.17848`) — *«Evidence-Guided LLM Agent for Post-Incident Forensic Analysis of Money Laundering in Web3»*
   - **Ключова ідея:** LLM не парсить сирі логи наосліп — вона працює як **evidence-constrained decision module** всередині контрольованого циклу розслідування. Агент читає вхідний контекст інциденту, рекурсивно розширює ризик-маркований граф потоків коштів і генерує **верифікований форензик-звіт** для аналітика. *(Ідеальний науковий фундамент для ChainSnitch.)*
2. **AMLGuard / Tracing the Shadows** (`arXiv:2607.18869`, прийнято на ISSTA) — *«Automatic Tracking and Analysis of Crypto Money Laundering via Transaction Semantic Analysis»*
   - **Ключова ідея:** Звичайні AML-тули «сліпнуть» на DeFi. AMLGuard перетворює складні виклики смартконтрактів у **DeFi Semantic Units (DSUs)** (зрозумілі бізнес-дії: swap, liquidity add, bridge deposit) + використовує RAG/LLM для семантичного виведення.
3. **ABCTracer** (`arXiv:2504.01822`) — *«Track and Trace: Automatically Uncovering Cross-chain Transactions in the Multi-blockchain Ecosystems»*
   - **Ключова ідея:** Автоматичний двонаправлений кросчейн-трейсинг через майнінг event logs мостів (витягування target chain ID, destination address, токенів і часових вікон).
4. **Емпіричні роботи з деанонімізації Tornado Cash** (cross-chain heuristics: Address Reuse, Gas-Price Fingerprinting, Relayer & FIFO Temporal Matching)
   - **Ключова ідея:** Навіть простий Python-модуль, який рахує ймовірнісну оцінку зв'язку `Deposit → Withdrawal` за часовою дельтою Δt, збігом газу/релеєра та FIFO-порядком, виглядає на хакатоні як магія справжньої науки — і пишеться за 1 годину!

### Готові Open-Source проєкти, MCP та датасети міток

- **Open-Source платформи & скіли:**
  - `graphsense/graphsense-*` — віденська open-source платформа блокчейн-аналітики (MIT).
  - `graphsense/graphsense-tagpacks` — готові YAML-файли з мітками бірж, міксерів, даркнет-маркетів і шахраїв.
  - `slowmist/misttrack-skills` — open-source скіли від SlowMist для підключення AML-аналітики до AI-агентів.
  - `manteclaw/mcp-server-onchain-forensics` — готовий open-source MCP-сервер для ончейн-форензики (path tracking, clustering, mixer check).
  - `mcp.etherscan.io` — офіційний MCP-сервер Etherscan (50+ мереж).
  - `citp/BlockSci` — класична академічна бібліотека від Princeton (C++/Python) для швидкого аналізу UTXO (BTC).
- **Безкоштовні датасети міток (можна завантажити локально в SQLite/DuckDB за 5 хвилин!):**
  - `0xB10C/ofac-sanctioned-digital-currency-addresses` — усі санкційні адреси OFAC SDN (BTC, ETH, USDT тощо).
  - `ultrasoundmoney/ofac-ethereum-addresses` — OFAC Ethereum (вкл. Tornado Cash, Lazarus).
  - `brianleect/etherscan-labels` — публічні теги адрес (біржі, мости, роутери, експлойтери).

### Практичний швидкий стек API для 6-годинного хакатону (Free-friendly)
- **EVM (Ethereum, Arbitrum, Base, Optimism, Polygon):** Etherscan API V2 (free: 3 req/sec, 100k/day) або Alchemy / Blockscout API.
- **Avalanche C-Chain (для Team1!):** **Routescan / Snowtrace API** або **AvaCloud Data API** (безкоштовні, бо Etherscan V2 для `43114` платний).
- **Cross-Chain Native Swaps (ETH ↔ BTC ↔ AVAX):** **THORChain Midgard API** (повністю відкритий, безкоштовний, повертає вхідну й вихідну транзакцію свопу в одному JSON!).
- **Cross-Chain Bridges (EVM ↔ EVM):** LI.FI / Socket / Wormholescan / LayerZero Scan API (публічні безкоштовні ендпоінти для пошуку парної tx по hash!).
- **Bitcoin (UTXO):** `mempool.space/api` або Blockstream API (безкоштовно, без ключа).
- **Off-chain OSINT:** Olostep / Apify (спонсорські кредити на місці!).
