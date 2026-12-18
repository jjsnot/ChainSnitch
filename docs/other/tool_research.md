# ChainSnitch · Какие инструменты взять на хакатон

**18 декабря 2026 · Вена · 6 часов · личные расходы €0.** Решения ниже относятся только к демонстрации ChainSnitch.

**Первый выбор** — провести один реальный обмен BTC → THORChain → Avalanche C-Chain до доказанного результата, дать Grok выбрать следующую проверку и объяснить её, показать воспроизводимый граф. Публичный пример ниже нейтрален. Нет оснований называть его кражей или приписывать адреса человеку.

### Как выбирали

1. Сначала исключаем оплату, автосписание, пробный доступ с картой, неясные права на данные и обязательную тяжёлую инфраструктуру. Кредиты организаторов допустимы только при гарантированном нулевом счёте.
2. Дальше проверяем, возвращает ли источник конкретное доказательство, включая сеть, позицию события, точную сумму, финальность и статус. Предпочитаем проверяемые ответы с пагинацией и документированными ошибками.
3. При равном покрытии выигрывают доступ без ключа, простота интеграции, повторяемость и резервный источник. Один успешный запрос доказывает доступность конкретного метода в момент проверки. Сравнительного замера p95 или полноты по всему рынку нет.

**Статусы.** «Проверено» означает выполненный публичный GET и проверку полей. «Документация» означает проверку опубликованного интерфейса или репозитория без вызова. «Локально» означает отсутствие зависимости от платного сервиса. Для каждого нового источника обязательны фикстура успеха, ошибка, пагинация и сверка на известной операции до включения.

## 1. Проверка на реальных данных

[Выборка полей, URL и время запросов](../contracts/btc_thor_avax.json) · [вход BTC](https://mempool.space/tx/37c55a2f49deab4fcaecd647a0a3ef3433eab2371558ce4552b43593c6beec10) · [выход AVAX](https://build.avax.network/explorer/mainnet/c-chain/tx/0x11f0fe7af475223cdfc64bbee6c067e10839020c1bc509409b9dda60b6680293).

| Источник и метод без ключа | Что проверено 18.12.2026 UTC | Один запрос |
|---|---|---:|
| [Mempool](https://mempool.space/docs/api/rest) и [Blockstream Esplora](https://github.com/Blockstream/esplora/blob/master/API.md) · `GET /api/tx/{id}` | Один txid, блок 980640, подтверждённый выход 0 на 137000 sat. Выход 2 на 368167 sat не входит в эту сумму. | 61 / 508 ms |
| [Midgard](https://dev.thorchain.org/examples/tutorials.html) · `/v2/actions?txid=…` | `swap`, `success`, пара BTC.BTC → AVAX.AVAX. Первичный поиск 10 обменов по активу занял 4,786 с. Для демо запрашивать по txid. | 107 ms |
| [THORNode](https://dev.thorchain.org/concepts/connecting-to-thorchain.html) · `/thorchain/tx/status/{id}` | Адрес назначения на BTC совпал с vout 0, выход совпал с Midgard. Оба API на Liquify, поэтому проверять сами сети. | 45 ms |
| [Avalanche Data API](https://build.avax.network/docs/api-reference/data-api) · `/v1/chains/43114/transactions/{hash}` | Блок 103437632, успешный вызов роутера, один внутренний перевод получателю 10288555040000000000 wei. | 201 ms |
| [Routescan](https://docs.routescan.io/getting-started/get-started) · `eth_getTransactionReceipt` / `txlistinternal` | Тот же блок и хеш, статус успеха, событие `TransferOut`, получатель и сумма совпали. В этом ответе нет `traceId`. | 443 / 527 ms |
| [Sourcify](https://docs.sourcify.dev/blog/apiv2-lookup-endpoints/) · `/server/v2/contract/43114/{router}?fields=abi` | Получены ABI функции `transferOut` и события `TransferOut`. | 117 ms |

**Вывод для реализации.** [THORChain использует масштаб 10⁸](https://dev.thorchain.org/concepts/querying-thorchain.html). `1028855504 × 10¹⁰` даёт точное количество wei, то есть 10,28855504 AVAX. Внешний перевод роутеру, лог и внутренний перевод описывают один экономический выход. В примере его ключ — проверенный лог 0. Два индексатора видят один и тот же блок, их ответы не доказывают независимость их инфраструктуры.

Также успешно проверены `eth_blockNumber` на Routescan для сетей 1 и 43114, выборка истории адреса на Avalanche и [историческая цена](https://coins.llama.fi/prices/historical/1797580253/coingecko:avalanche-2,coingecko:bitcoin). Запрос цены на секунду 1797580253 вернул снимок 1797580255. Отображать время котировки. Старый хост `midgard.ninerealms.com` при проверке не разрешился через DNS.

## 2. Решение по каждому из 14 прежних инструментов

Пять действий доступны одному Grok. Остальные механизмы принадлежат коду, оператору или отдельной проверке без инструментов. Пять интерфейсов собираем сами, используя готовые функции из §3. Независимые API не имеют общей модели наших EV, прав и состояния расследования.

| Старый тул | Решение для демо и готовая основа | Что сделать самим и как проверить |
|---|---|---|
| `chain_explore_branch` | `explore_node` · HTTPX, Avalanche, Esplora, Midgard | Раскрыть выбранный узел. Повтор возвращает те же EV, ветки 80/20 остаются видимы. |
| `chain_inspect_tx` | `inspect_complex_tx` · [eth-abi](https://eth-abi.readthedocs.io/en/latest/decoding.html), Sourcify, receipt | Проверить эмитента, ABI на блоке и чистый результат. Неизвестный контракт остаётся неизвестным. |
| `forensics_run_sandbox` | Исключить исполнение кода. `score_mixer_exits` применяет фиксированные сравнения к локальной выборке. | Нет shell, Python от модели, SQL или Dune. Проверить случай с двумя равными кандидатами. |
| `osint_search_web` | `osint_investigate` · [SQLite FTS5](https://www.sqlite.org/fts5.html) или точный индекс, опционально бесплатный поиск | Выбирать запрос из проверенных публичных полей. Пользовательская строка не покидает процесс. |
| `case_read_state` | Снимок SQLite перед шагом, детали по клику в UI | Только текущий кейс, курсор и лимит 8 KiB. Чужой EV не раскрывается. |
| `case_record_judgment` | `update_investigation` · [строгие варианты Pydantic](https://pydantic.dev/docs/validation/latest/concepts/unions/) | Принимать гипотезу, запрос остановки или завершения. Только движок подтверждает факт. |
| `case_read_node` | Общая проекция SQLite и [MultiDiGraph](https://networkx.org/documentation/stable/reference/classes/multidigraph.html) при необходимости | Один путь чтения для UI и агента с разными наборами полей. Два перевода между одной парой узлов не сливаются. |
| `plan_update_checklist` | Таблица задач SQLite, переходы через события | При рестарте восстанавливать открытые задачи, причины блокировки и лимиты. |
| `plan_dispatch_intents` | Одна очередь и уникальный ключ в SQLite | Разные окна и разные входные EV разрешены. Дубликат текущей работы блокируется. |
| `plan_control_worker` | FastAPI `POST /steer` и очередь оператора | Реализовать pause, resume, stop, focus. Проверить остановку во время HTTP-запроса. |
| `plan_prove_goal` | Чистые предикаты Python над SQLite | Сравнить конкретные отправителя, получателя, актив, количество и статус. Существующий чужой перевод не доказывает цель. |
| `eval_get_case_bundle` | Снимок фактов по версии кейса | До проверки скрыть персональные поля и недоверенный текст. Любой новый факт сбрасывает старый вердикт. |
| `eval_inspect_node` | Подборка EV для каждого спорного утверждения | Если деталей не хватает, вернуть `incomplete`. Не отдавать Grok полный журнал и доступ к сети. |
| `eval_submit_verdict` | JSON от независимого вызова Grok без тулов, затем проверка кодом | Исключить `APPROVE` с blocker, отрицательной оценкой или непросмотренным выводом. |

## 3. Десять модулей движка

### 1 · `fetch_transfers`

- **Avalanche C, проверено.** [Data API](https://build.avax.network/docs/api-reference/data-api/evm-transactions/listTransactionsV2) даёт историю адреса с ограниченным составом событий. Затем запросить полный tx по хешу. [Без ключа](https://build.avax.network/docs/api-reference/data-api/rate-limits) 6000 CU/мин и 1,2 млн CU/сутки, стоимость зависит от метода. Ограничить выборку сетью 43114.
- **Резерв Avalanche и Ethereum.** [Routescan](https://docs.routescan.io/plans-and-limits/rate-limits) даёт без ключа 2 запроса/с, 10000/сутки на IP. База `https://api.routescan.io/v2/network/mainnet/evm/{chainId}/etherscan/api`. Проверены история по блоку на 43114 и высота обеих сетей. Успех требует проверки тела ответа. При отсутствии стабильного пути внутреннего вызова нельзя выдумать индекс.
- **Ethereum, документация.** [Etherscan V2](https://docs.etherscan.io/rate-limits) с бесплатным ключом на разрешённых сетях, до 3/с и 100000/сутки. Проверить поддержку конкретного метода. [Внутренние вызовы по адресу](https://docs.etherscan.io/api-reference/endpoint/txlistinternal) могут содержать `traceId`. [JSON-RPC](https://ethereum.org/developers/docs/apis/json-rpc/) подходит для receipt по известному хешу. Для истории адреса нужен индексатор.
- **Bitcoin, проверено.** Два сервиса в §1 используют формат Esplora. Для продолжения от конкретного выхода использовать `/tx/{txid}/outspend/{vout}`. Историю адреса листать курсором по 25 подтверждённых tx. Учесть смешанные входы и неизвестную сдачу. Не предполагать SLA.
- **Цены.** [DeFiLlama Coins](https://api-docs.defillama.com/) проверен без ключа. Пакет по историческому времени и идентификаторам актива. Проверять время, источник и давность. Отсутствие цены → `null`. Не включать платный MCP.

### 2 · `unpack_defi_semantics`

[web3.py](https://web3py.readthedocs.io/en/stable/web3.contract.html) + eth-abi + Sourcify. Оставить собственную маленькую таблицу известных контрактов, сетей, диапазонов блоков и событий. Проверять статус receipt, код реализации прокси на блоке, фактическое движение актива. [Sourcify обслуживает и OpenChain](https://docs.sourcify.dev/blog/recap-2025/). [Коллизии селекторов](https://docs.sourcify.dev/blog/signatures-analysis/) исключают доказательство по одному имени функции. Без ABI или надёжного подтверждения — `unknown_contract`. [Geth callTracer](https://geth.ethereum.org/docs/developers/evm-tracing/built-in-tracers) полезен при наличии трассы, но бесплатный узел с debug не предполагается. [Heimdall](https://github.com/Jon-Becker/heimdall-rs) и [Tenderly](https://tenderly.co/pricing) исключены из критического пути, поскольку псевдокод и симуляция не заменяют результат исполнения.

### 3 · `resolve_crosschain_hop`

**Собрать один полноценный резолвер THORChain.** Для взятого в §1 маршрута использовать `gateway.liquify.com/chain/thorchain_midgard` и `gateway.liquify.com/chain/thorchain_api`. [Лимит Liquify](https://dev.thorchain.org/concepts/connecting-to-thorchain.html) 50000/сутки на IP. Изучить все `actions[], in[], out[]`, учесть комиссии, возвраты и пустые ID. Подтверждение подписи исходящей операции ещё требует сверки целевой сети. Ошибка на любой стороне сохраняет открытый остаток.

Остальные протоколы распознавать только по реестру. Ни один из них не является обещанием работающей интеграции.

| Кандидат по документации | Что можно получить и почему этого мало |
|---|---|
| [LI.FI Status](https://docs.li.fi/api-reference/check-the-status-of-a-cross-chain-transfer) | `DONE` может включать `PARTIAL`, `REFUNDED` или несколько операций. Разбирать `batchStatus` и фактический `receiving`. |
| [Wormhole](https://wormhole.com/docs/protocol/infrastructure/vaas/), [CCTP](https://developers.circle.com/cctp/references/technical-guide), [LayerZero](https://docs.layerzero.network/v2/developers/evm/oft/oft-patterns-extensions) | VAA по emitter/sequence, nonce по домену или GUID сообщения связывают сообщения. Требуется доказать исполнение и получение актива в целевой сети. |
| [Avalanche Atomic](https://build.avax.network/docs/api-reference/data-api), [ICM](https://build.avax.network/docs/cross-chain/icm-contracts/overview) | Отдельные UTXO экспорта и импорта, либо ID сообщения и целевое событие. Одного C-Chain receipt мало. X/P/L1 отключены. |
| [BTC.b](https://support.avax.network/en/articles/6349640-where-can-i-find-support-for-the-avalanche-bitcoin-bridge), [Lombard](https://docs.lombard.finance/use/btcb) | Старая инфраструктура остановлена. Исторический Avalanche Bridge и текущий Lombard требуют раздельных правил по эпохам. Образец §1 использует нативный AVAX без BTC.b. |
| [Axelar](https://docs.axelar.dev/gmp/track-and-recover/transaction-states), [Across](https://legacy.docs.across.to/introduction/tracking-deposits), deBridge, Range | Для каждого нужны рабочий бесплатный источник, сопоставление order/deposit/message и проверка исполнения. Для полного маршрута эти условия не проверены. |

### 4 · `propagate_taint`

[TaintTrail](https://github.com/TrailBit-Labs/TaintTrail) предлагает сравнение стратегий на Bitcoin через Mempool, [TaintedTX](https://github.com/tintiron/taintedtx) работает с таблицами Bitcoin-подобных сетей. Их можно использовать как независимые примеры для тестов после проверки версии и лицензии. Ни один из этих интерфейсов не решает задачу сохранения одной исходной доли через обмен BTC/AVAX с разными единицами. Выбор — [Fraction](https://docs.python.org/3/library/fractions.html) и собственный небольшой расчёт по журналу переводов. Haircut для полностью известных входов, FIFO только при известном порядке лотов. Сравнить на 80/20, повторном слиянии, комиссии, пропущенном балансе и цикле.

### 5 · `cluster_wallets`

**Ограничиться признаками.** Взять первый видимый вход нативной монеты из полной доступной истории, проверить порядок, пометить границу выборки. Совместное финансирование, общие входы BTC, сдача и повторное использование депозита допускают другие объяснения. На графе это только отдельные связи-гипотезы без объединения владельцев и движения средств. Полная [GraphSense](https://github.com/graphsense/graphsense-lib) требует для веб-API Cassandra и PostgreSQL. [BlockSci](https://github.com/citp/blocksci) не поддерживается авторами с ноября 2020 года. Собственная FTS/SQLite-выборка уже достаточна для демонстрации признаков.

### 6 · `score_mixer_exits`

[Tutela](https://github.com/pareto-xyz/tutela-app) — набор исследовательских эвристик, скриптов и веб-приложение с выгрузкой через BigQuery. В README отдельно описана эвристика gas price для периода до EIP-1559. Для демо использовать только уже загруженные публичные события одного пула и детерминированное сравнение признаков. Вывод — список совпадений и контраргументов без вероятности, переноса остатка и установления личности. При неполном окне вернуть `insufficient_data`. Автоматический поиск по всей сети исключён.

### 7 · `lookup_attribution`

- **Локально.** Взять [публичные GraphSense TagPacks](https://github.com/graphsense/graphsense-tagpacks), [проверить формат](https://github.com/graphsense/graphsense-tagpack-tool), импортировать выбранные пакеты с происхождением и лицензией. [OFAC SLS](https://ofac.treasury.gov/sanctions-list-service) даёт первичный снимок SDN. Применять [точное совпадение](https://ofac.treasury.gov/faqs/594) цифрового адреса с учётом актива и сети. Не путать современную дату списка с моментом перевода.
- **Документация.** [Etherscan Metadata](https://docs.etherscan.io/api-reference/endpoint/getaddresstag) требует Pro Plus. Пропустить при отсутствии независимой легально доступной выгрузки. У [OpenSanctions](https://www.opensanctions.org/docs/commercial/exemption/) есть условия некоммерческого использования. Для одного источника SDN проще SLS. [GoPlus](https://docs.gopluslabs.io/) даёт сигнал риска, а [Chainabuse](https://docs.chainabuse.com/docs/getting-started-2-1) ограничивает стандартный ключ десятью вызовами в месяц. Не опрашивать на всех адресах. Не включать Arkham, MetaSleuth, ScamSniffer или Web3.bio без проверки бесплатных прав и происхождения меток.

### 8 · `osint_investigate`

**Сначала локально.** Индекс по адресу и публичным ссылкам из пакета. Для внешнего запроса оператор выбирает разрешённый публичный объект. Только один заранее проверенный адаптер. [Olostep](https://www.olostep.com/frequently-asked-questions) заявляет 500 бесплатных кредитов и 10 запросов в минуту, проверить доступ именно к [поиску](https://www.olostep.com/apis/serp-api). У [Apify](https://apify.com/pricing) есть $5 бесплатного использования в месяц, стоимость конкретного Actor и прокси проверять отдельно. [Tavily](https://www.tavily.com/pricing) даёт 1000 кредитов/месяц на бесплатном плане. Включать только при исключённом перерасходе и наличии бесплатного ключа. Exa и crt.sh не нужны для первого сценария. [urlscan](https://docs.urlscan.io/pages/visibility) может публиковать отправленные URL, поэтому новые сканирования запрещены.

### 9 · `prune_or_tag_node`

SQLite хранит состояние ветки, карточка в UI показывает причину. Отдельно хранить наблюдение, доверие к метке и решение оператора. Пул обмена разбирается по выходам, а число транзакций ограничивает раскрытие. Метка биржи не доказывает вывод наличных. Проверить конфликт меток, недоступность источника и два прохода через тот же роутер.

### 10 · `compile_case_dossier`

Предпочтение локальным JSON и HTML с [печатным CSS](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing) для PDF. Один проверенный снимок даёт хронологию, гипотезы, ограничения, источники, граф и черновик обращения. WeasyPrint и Typst потребовали бы отдельного рендера. Печатный HTML без внешних запросов достаточно проверить на длинном хеше и кириллице. Ограничить ссылки на эксплореры известными хостами.

## 4. Готовые агенты, MCP и инфраструктура

| Решение | Как использовать |
|---|---|
| [Etherscan MCP](https://docs.etherscan.io/build-with-ai/mcp) | 17 инструментов без ключа по документации. Полезно для ручной сверки. Для автоматики HTTP позволяет хранить ответ и учитывать каждый запрос. |
| [Blockscout MCP](https://github.com/blockscout/mcp-server) | Есть готовые `get_transaction_info`, `get_contract_abi`. Сервер требует PRO API key для данных. Бесплатное покрытие нужных вызовов не подтверждено. Не подключать универсальный `direct_api_call`. |
| [Manteclaw](https://github.com/manteclaw/mcp-server-onchain-forensics) | В README 15 бесплатных вызовов/сутки, среди заявленных сетей нет AVAX и BTC. Не закрывает выбранный путь. |
| [MistTrack Skills](https://github.com/slowmist/misttrack-skills) | Открытый код обёртки, доступ к сервису через подписку или платежи x402. Исключить оба варианта. |
| [Dune Sim](https://dune.com/blog/sunsetting-sim) | Сервис закрылся 01.08.2026. Обычный Dune SQL не заменяет синхронный API адресной истории. |
| [Helius](https://www.helius.dev/blog/parsed-events-scan), [TronGrid](https://developers.tron.network/docs/api), [TonAPI](https://docs.tonapi.io/tonapi/rest-api/events) | Другие модели исполнения. Enhanced Transactions у Helius в режиме поддержки. Сети не включены, нет проверенных бесплатных фикстур и правил подсчёта. |
| [Grok tools](https://docs.grok.com/developers/tools/function-calling), [модели](https://docs.grok.com/developers/models) | Единственный LLM. [Кредиты мероприятия](https://luma.com/spacexai-vienna) требуют проверки доступа к API. [Billing](https://docs.grok.com/console/billing) — лимит выставления счёта $0, автопополнение выключено, только выданный баланс. Не проверял ключи и не вызывал модель. |
| [SQLite WAL](https://www.sqlite.org/wal.html), [FK](https://sqlite.org/foreignkeys.html), [FastAPI SSE](https://fastapi.tiangolo.com/tutorial/server-sent-events/), [React Flow](https://reactflow.dev/learn/layouting/layouting) | Один писатель, короткие транзакции, проверка FK на подключение. SSE публикует сохранённые события. Dagre для небольшого графа, плоские узлы без вложенных групп. |
| [Langfuse Hobby](https://langfuse.com/pricing), [SDK](https://langfuse.com/docs/observability/sdk/instrumentation) | 50000 единиц/месяц. Локальный журнал обязателен. Экспорт только с разрешения, `capture_input=False`, `capture_output=False`, редактирование ошибок и проверка метаданных по разрешённому списку. |

## 5. Как подтвердить выбор перед демо

Проверить сначала локальный повтор примера §1, затем один проход с отключённым кэшем по тому же txid. Сравнить точные суммы, блоки и получателя. Воспроизвести 429, пустой `out`, отменённый перевод, повтор страницы, разрыв SSE и конфликт меток локально. Для каждого адаптера записать покрытие методов, количество вызовов, CU, задержку, ошибки, версию и дату. При расхождении источников сохранить обе версии и вернуть `conflict`. Не выбирать самый быстрый неполный ответ. Эти испытания приложения ещё предстоит выполнить.
