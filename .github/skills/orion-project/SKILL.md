---
name: orion-project
description: 'Контекст Orion, стек, карта кода и план развития. Использовать перед улучшением, рефакторингом, исправлением или тестированием игры, чтобы начать с проверенных фактов без повторного общего аудита.'
---

# Orion: быстрый вход в проект

## Н20: частичная интеграционная проверка (2026-12-07)

**Н20 остаётся «В процессе».** Диагностический runner baseline15 исполняет
и повторяет 28 сценариев: 24 P=2 на трёх ручных картах с direct/mirror и
четырьмя расписаниями, плюс generated P=3/8. Результат —
[`n20-integrated-acceptance.json`](../../../reports/2026-12-07/n20-integrated-acceptance.json):
28 timeout, 0 executor-error, все28 repeat/round-trip passed, 16 тактических
боёв и 0 боевых timeout. Это ограниченные бюджеты, не доказательство поражения
или универсального баланса. `current-ai` — ориентир общей политики с военной
целью, не отдельный гарантированный military rush.

Матрица выявила, что после устранения остальных участников нельзя предлагать
голосование с единственным живым электоратом: `canConveneCouncil` требует
минимум двух участников, command boundary возвращает
`DIPLOMACY_VOTE_INELIGIBLE`; регрессия в
[`campaignVictory.test.ts`](../../../tests/campaignVictory.test.ts).
Для close-ring culture-first direct 21 `turnsExecuted` включает пропущенный
слот выбывшего участника: успешно выполнено20 команд endTurn и10 ownEnds на
каждую сторону. Читайте оба счётчика; контракт зафиксирован в
[`CONQUEST_BASELINE.md`](../../../docs/CONQUEST_BASELINE.md) и
[`conquestBaseline.test.ts`](../../../tests/conquestBaseline.test.ts).

Полный suite 86/4111, strict typecheck и build180 прошли; известное
предупреждение bundle >500 kB сохраняется. Browser-проверка частичная:
desktop CSS1280×720 и mobile CSS390×843 дали по одному canvas; при reload
ошибок не было, тестовый localStorage восстановлен. Полные paid-пути
побед/операций и точный mobile CSS390×844 не приняты. Также не исполнена
отдельная проверка CLI/browser parity всех профилей/границ; соответствующие
unit tests остаются покрытием, не новым browser acceptance. Статус и следующий
шаг см. в [`task-status.md`](../../../plans/tasks-2026-10-09/task-status.md).

## Н18: выполнен по решению пользователя; full browser paid-paths waived (2026-12-07)

**Н18 закрыт по прямому решению пользователя с явным ограничением:**
[контракт](../../../docs/CAMPAIGN_CONQUEST.md),
[отчёт](../../../reports/2026-12-07/05-n18-victories.md). Цели
`science-final-project-v1`, `diplomatic-council-v1` и `military-targets-v1`
выбираются в новой партии и все включены по умолчанию. Научный проект требует
engineering/applied/scientific-method/capital, лабораторию и оплаченный FIFO
(900 credits/450 minerals, 12 000 production points); 20 собственных ходов
срока продолжают идти при паузе проекта. Захват передаёт проект, не технологии.
Дипломатический совет принимает явные yes/no/abstain от фиксированного
электората; кворум и порог «за» — `ceil(2N/3)`, результат после полного круга,
выбытие отменяет голосование. Военная цель фиксирует исходные habitable/toxic
миры карты, barren исключены; unlock и terraform знаменатель не меняют.
Одновременные победные условия на одной успешной границе `endTurn` дают ничью.
Outcome вычисляется из state; save21/rules18/rulesSnapshot13, старые версии без
миграции отвергаются.

Полный suite — 84 файла/4090 тестов; `yarn typecheck` и `yarn build`
(178 модулей) прошли, сохранено предупреждение chunk >500 kB. Actual Chromium
проверил CSS1280×720 и390×844, policy round-trip save/reload/load, один canvas и
отсутствие page errors. **Полные browser-прохождения оплаченных побед не
проводились.** Пользователь явно разрешил закрыть Н18 без них; это ограничение
не скрывать и сохранять для Н20/отдельной приёмки. На момент закрытия Н18
следующим этапом был Н19; его принятый результат см. ниже, текущая точка —
частичный Н20 выше.

## Н19: принят 2026-12-07

Н19 добавил сценарные seeded anomalies/rewards, сохранённые mission IDs/claims,
политики `per-participant` и `global-first-claim`, двухходовые оплачиваемые
экспедиции, резервированную science-награду, `sensor-calibration` для
установленного scanner и конечное платное logistics-снабжение стратегического
топлива. Актуальны save22/rules19/rulesSnapshot13/tree12; старые военные
сохранения отвергаются без миграций. При включённой цели `military` AI
пропускает необязательные anomaly missions: иначе baseline
`6-98765-current-ai-direct` воспроизводимо зависал на 200 ходах; с guard тест
проходит при неизменном критерии победы.

Предыдущий прогон текущей реализации: `yarn test` — 86 файлов/4105 тестов,
`yarn typecheck`, `yarn build` — 180 модулей; сохранено предупреждение chunk
>500 kB. Actual Chromium desktop подтвердил завершение `anomaly-world-003` с
наградой 593 science, оплаченный logistics-модуль/запас, передачу 90 топлива и
save/reload/load с сохранением mission claim и operational state. На CSS390×844
проверены мобильная вкладка кораблей, маршрутный quote и один canvas размером
390×844. Это UI-smoke, не второй полный оплаченный цикл и не физический touch.
Полная 54-run P=2 baseline-матрица и универсальный AI-баланс не проверялись
до Н20; текущую ограниченную матрицу см. выше.
Детали: [контракт](../../../docs/CAMPAIGN_CONQUEST.md),
[отчёт реализации](../../../reports/2026-12-06/05-n19-missions-supply.md),
[интегрированная приёмка](../../../reports/2026-12-06/06-n19-integrated-browser-acceptance.md).
Н20 начат; текущий статус и оставшиеся критерии приведены выше.

## Историческая точка Н17.8: сводная приёмка Н17 (2026-12-07)

**Н17 принят целиком:** [контракт](../../../docs/CAMPAIGN_MULTI_FACTION.md),
[отчёт](../../../reports/2026-12-07/04-n17-8-integrated-acceptance.md).
Полный suite — 83 файла/4078 тестов; `yarn typecheck` и `yarn build`
(177 модулей) прошли, предупреждение chunk >500 kB сохраняется. Actual
Chromium проверил P=3 local и несколько AI на desktop 1280×720/mobile
390×844: дипломатическую вкладку и адресный диалог, pointer/Escape,
отмену новой партии, повреждённое сохранение, save/reload/load и длинное
имя в валидном save fixture. Исправлен перенос статуса участника на mobile,
добавлен regression в `tests/conquestScene.test.ts`; финальный mobile smoke
прошёл без page/console ошибок и с одним canvas.
Полная 54-run P=2 baseline-матрица не запускалась: Н17.7 проверил шесть
выборочных сценариев, это ограничение явно сохранено. Следующий допустимый
этап — Н18, но не полный balance/FPS/quota acceptance.

## Историческая точка Н17.7: многосторонняя диагностика и контроль AI (2026-12-07)

**Н17.7 выполнен:** [контракт](../../../docs/CAMPAIGN_MULTI_FACTION.md),
[отчёт](../../../reports/2026-12-07/03-n17-7-diagnostics-ai-control.md).
Baseline14/trace2 и development schema2 используют participant IDs/metadata;
`ownEnds` считает успешные собственные `endTurn`, а слот расписания учитывает
также пропуски выбывших. P=3/8: direct+mirror, 40 миров, 100 собственных ходов
на участника (до300/800 слотов); P=2 сохраняет cutoff200 и прежнюю матрицу.
P=8 mirror выявил no-colony + ships + active coop сбой: бонус не входит в
научный выпуск без колоний, хотя собственный лимит договора расходуется.
Регрессия находится в `tests/campaignDiplomacy.test.ts`; договор науки без
колоний описан в `docs/CAMPAIGN_DIPLOMACY.md`.
P=3 оба timeout300, по100 ownEnds; P=8 оба timeout800 без executor errors,
выбывшие player-05/39 ownEnds и player-04/64, остальные достигли100.
P=2 выборочно проверены шесть 40-world current-ai direct/mirror случаев на
трёх seed-парах, все timeout200 и repeat/save round-trip passed; это не полная
54-run матрица. Полный suite83/4077, `yarn typecheck`, `yarn build` 177 модулей
прошли; chunk warning >500 kB сохраняется. UI не менялся, браузер не запускался.
Сводная приёмка Н17 выполнена позднее в Н17.8 (актуальное состояние см. выше).

## Историческая точка Н17.6: старт многосторонней кампании P=2..8

**Н17.6 реализован:** браузерный диалог выбирает P 2..8, нижняя граница миров
`max(6, 3×P)` повышается при выборе P и не опускается ниже лимита профиля.
`generateBrowserGalaxy(worldCount, seed, participantCount)` передаёт P в общий
генератор; кандидат карты и кампании создаются до записи latest-map. UI сохраняет
metadata имен/цветов и cycle observer по `schedule.order`; `conquestSchema`
проверяет human-control на принадлежность участникам карты.
Тесты: P=2/3/8 в генераторе, P=3/8 старта сцены, P=3 save/load без генерации,
отдельные дома и две ближайшие цели. Полный suite: 83 файла/4069 тестов,
`yarn typecheck` и `yarn build` прошли; build сохраняет chunk-warning.
На Н17.6 реальная browser-приёмка ещё не проводилась; её выполнил Н17.8
(отчёт в актуальном разделе выше). Physical touch, полный FPS/quota не измерялись.

## Н17.5: контроллеры и последовательность AI (2026-12-07)

**Н17.5 выполнен:** [контракт](../../../docs/CAMPAIGN_MULTI_FACTION.md),
[отчёт](../../../reports/2026-12-07/02-n17-5-controllers-ai.md).
`getConquestAiTurnSegment` определяет AI-слоты текущего круга до человека или его
конца; сцена выполняет их отдельными cancellable ticket’ами, по одному bounded
пакету на участника, с паузой на границе круга. Наблюдатель независим от активной
стороны и control; команды доступны человеку только в собственный слот, takeover
переводит всю кампанию в local без хода. Persisted-состояние не менялось:
save20/rules17/snapshot13. Regression coverage: campaignControl, conquest,
conquestAi и conquestScene; P=2 browser-проверка AI-хода и takeover выполнена
на CSS1280×720 и390×844. Полный suite: 83 файла/4062 теста; typecheck/build
прошли, осталось известное предупреждение о чанке >500 kB. На момент Н17.5
P>2 ещё не был включён; затем Н17.6 расширил старт, а Н17.8 принял родительский
этап (текущее состояние — в верхнем разделе навыка).

## Н17.4: попарная дипломатия (2026-12-07)

**Н17.4 выполнен:** [контракт](../../../docs/CAMPAIGN_MULTI_FACTION.md),
[отчёт](../../../reports/2026-12-07/01-n17-4-pair-diplomacy.md).
`diplomacy.pairs` хранит отношения каждой неупорядоченной пары; влияние общее
на участника. Команды задают `recipient`/`counterpart`, ID предложений локальны
для пары; round продвигается при завершении круга, включая пропущенные слоты.
Бонусы coop суммируются с отдельным пределом на договор; перемирие блокирует
только свою пару. Совместный захват разрешён при перемирии со всеми остальными
присутствующими и без перемирия с владельцем, tie — по расписанию.
Save20/rules17/snapshot13, без миграций старых save. Проекция не раскрывает
чужие пары; desktop/mobile выбор адресата покрыт сценовыми тестами.
`tests/campaignDiplomacy.test.ts` проверяет P=2/3, обмен, лимиты, сроки,
пропуски, бонусы, захват и реальные timeout-встречи; оплаченные checkpoints
20/17 находятся в reports/2026-12-07/n17-4-pair-diplomacy/replays.
Браузерная UI-приёмка дипломатии не проводилась; P>2 в публичном старте
остаётся выключен до Н17.6.

## Историческая точка Н17.3 (2026-12-06)

**Н17.3 выполнен:** [контракт встреч](../../../docs/CAMPAIGN_MULTI_FACTION.md),
[план этапа](../../../plans/n17-3-encounter-policy-2026-12-06.md),
[отчёт](../../../reports/2026-12-06/02-n17-3-encounter-policy.md).
Conquest использует `encounterPolicy: 'conquest-encounters-v2'` отдельно от
`battlePolicy` и `tacticalRules`; текущие форматы save19/rules16/rulesSnapshot13,
без автоматической миграции. Resolver проводит по одному реальному двухстороннему
BattleManager-бою на уникальную присутствующую пару за encounter в порядке
участников; timeout не даёт победителя, не повторяет пару, но не останавливает
остальные пары. HP/боезапас и потери сохраняются между боями; отчёт создаётся на
каждую реально сыгранную пару, операции/группы/флоты и захват разрешаются по
итоговому состоянию системы. P>2 пока не включён в игровой границе; Н17 остаётся
«В процессе» до Н17.8; после Н17.5 следующий этап — Н17.6.
Проверки: `yarn test` — 83 файла/4044 теста; targeted 21/21;
`yarn typecheck`; `yarn build`. Сборка прошла с предупреждением о чанке >500 kB.
Браузерная проверка не выполнялась.

## Историческая отправная точка Н15/Д16

**Н15 принят2026-11-06:** [контракт зданий](../../../docs/CAMPAIGN_OUTPUT.md),
[правила snapshot12](../../../docs/CAMPAIGN_RULES.md), [дерево v11](../../../docs/CAMPAIGN_RESEARCH.md),
[отчёт](../../../reports/2026-11-06/01-n15-implementation.md).
Каталог rules.buildings: science-lab/factory/cultural-center (unlock applied/automation/
cultural-practices через building-unlock), цена/productionCost/содержание/maxLevels2/worlds
habitable+toxic; colonyBuildingSlots=4 (установленные+строящиеся). Проект kind:'building'
в общем FIFO с кораблями/terraform/refit (MAX_COLONY_QUEUE3, лимит100, общий lastOrderId);
уровни хранит только колония, derived output не персистится. Вклад здания — до одного
прохода эффектов Н09; завершённое в T действует со следующего own endTurn; содержание
после населения/флота, неоплаченное здание детерминированно неактивно (прогноз показывает
buildingPaid/Shortfall и активность); демонтаж уровня за floor(½ цены); захват/среда не
чинят save. Commands startBuilding/demolishBuilding; UI «Здания колонии…» в Работы мира
(места/содержание/маржинальный выпуск); AI строит после флота и terraform в пределах
слотов и pending. Версии save17/rules14/rules-snapshot12/tree11/baseline13; мирные кодеки
6/4, 7, 8 не тронуты. Приёмкой исправлены: предсуществующий подсчёт очереди без
workProjects в AI (QUEUE_FULL) и предел мест без pending. 3989/80 тестов (включая доменные регрессии campaignBuildings 10/10 — негативные ветви приёмки), strict/build;
диагностики Д13–Д16 перебазированы на текущую схему (новые чекпоинты 40-41 before-199/200
в reports/2026-11-06/n15-ai-development). Actual Chromium CSS1280×720 и 390×844: 28/28
на каждом профиле (платный build→FIFO→завершение→save/reload/load oracle→демонтаж→отмена;
0 pageerrors, 0 console-ошибок приложения, 1 canvas). Каталог/цены — начальный баланс, не
утверждены пользователем (прецедент Н08). Далее Н16; нижние записи Н14/Д16 — история.

**Д16 выполнен2026-10-26:** [результаты и проверки после Н15–Н19](../../../reports/2026-10-26/02-ai-development-and-post-n15-n19.md).
Исправлены две неэффективности: чистый прирост industry без головы FIFO
не расходует AI-команду; colonizer предпочитает видимую свободную цель,
затем новые unknown-направления, а не повторные ближайшие визиты.
Known-unsurveyed остаётся fallback, type knowledge не означает свободного
owner. Общий hasColonizationAccess у основания/AI сохраняет toxic unlock.
Цены/200/24/48/4/8/100/no auto-refit/форматы прежние.3928/77,
strict/build173 прошли;18 paid6 completed53–143, repeat/early/late равны.
44 парных продолжения старых состояний160→200: idle assignments25739→0,
основания101→321 (37 лучше/3 равно/4 меньше), все replay/repeat/save равны.
Все44 всё ещё cutoff200, но в каждом наблюдается новая разведка/экспансия.
Это не свежие large openings и не приёмка темпа/универсальной завершаемости.
CLI: `yarn baseline:conquest --development --archive <case.run.json.gz> --output-dir <new-dir> --from-window 160`; replay настоящих команд/strict
saves, не второй симулятор. SSR helper без WS/client optimizer.
Actual Chromium40/256 на CSS1280×720/390×844: pointer paused-load/Resume/
save/reload/full next oracle,1canvas/14px/44px/0pageerrors, storage restored.
Не новый paid E2E/FPS/quota. На момент Д16 Н15–Н19 не были реализованы; текущие статусы этапов указаны выше.

**История Д15/Р2:** [контракт миссий](../../../docs/CAMPAIGN_AI.md),
[основная матрица](../../../reports/2026-10-25/d15-ai-missions/baseline/summary.json).
18 paid6 завершились75–113:0 timeout/0 executor-error, сохранены4 контроля,
repeat/early4/late60 равны. Цель фиксированной выборки выполнена, не
обещана завершаемость любого симметричного save. Форматы/боевые числа
прежние. Чистые миссии из own-view: защита наблюдаемой своей колонии,
покрытие альтернатив уже отправленными ships, ограниченная наступательная
сборка разнесённых отрядов у своего наиболее многочисленного отряда.
Ожидание только фактических own combat transit; после arrival продолжается
наступление, последняя цель не задерживается ради сборки. Колонизатор
покрывает разведку, но не заменяет боевую поддержку. Группы используют
createFleet/sendFleet и общий min speed/jump/индивидуальные баки.
Полезная группа не расформировывается ради одиночной логики; исключения —
несовместимость состава, избыточная концентрация либо отсутствие общего
возвращения при законном пути участника. Derived canCreateFleet проверяет
лимиты20/ID без выдачи глобального счётчика. Refit-lock/depleted ammo
исключаются из боевого состава. Р3 не понадобился;4/8/100 и no auto-refit
прежние.26 новых миссионных регрессий включают7 реальных Д14 saves;
3912/75, strict/build173 прошли. Actual Chromium CSS1280×720/390×844:
2 диагностических paid checkpoint, pointer load/Resume/save, настоящий
reload/full next-state oracle,1canvas/14px/44px/0pageerrors; storage
восстановлен, временные сервер/браузер остановлены. Это не новый paid E2E,
не FPS/quota/physical touch. Нижние Д14/Н14 результаты — история приёмок.
Полная58:18 completed/40 timeout (36 paid40/256 до200 и4 boundary до8),
0 executor-error. Дополнительные12:4 paid6 completed85–139/8 large
timeout200; bounded40/25616 окон повторены. Все72 repeat/save-checks
прошли; тогда причины44 large timeout ещё не разбирались. Результат Д16
выше не является основанием молча менять баланс/Р3. Н15 не начинался.

**Н14 принят2026-10-25:** [travel-контракт](../../../docs/CAMPAIGN_TRAVEL.md),
[аудит17](../../../reports/2026-10-25/17-n14-readiness.md),
[исходная приёмка19](../../../reports/2026-10-25/19-n14-strategic-travel.md),
[доработка Д12/21](../../../reports/2026-10-25/21-n14-ai-fuel-fixes.md).
ShipDesign5/library5/key orion_shipyard_v5, Conquest16/rules13,
snapshot11/rules11/tree10/baseline12, map4/rules4/generator-v4/
balanced-start-v4; мирные codecs6/7/8 rules4. Current-only, без миграций.
Обязательный strategicEquipment: независимые drive/jump/tank, policy
project-travel-v1. Base100/200/3000; fuel в целых тысячных, расход
ceil(distance×5), turns=ceil(distance/speed), без округления distance.
Fast200/+75, jump400/800/1500 за50/100/150, tank9000/+60;
fast/tank science3000 после engineering. Цена в общих stats/quotes,
тактика/масса/объём прежние. Scanner отдельно по научной дальности стороны.
Unlock не меняет snapshots; refit не заправляет и запрещает бак ниже fuel.
Военная и мирная ship schemas раздельны; мирные fuel3/arrival1 прежние.
Own-end countdown, min speed/jump группы и индивидуальные баки,
однократное списание, pinned transit, в пути нет mining/присутствия/служб.
Forecast mining считает только arriving этим own-end; факт — после arrival.
UI/AI/generator/checker используют campaignTravel; CLI не импортирует
корабли/Phaser. AI48 candidates/24 commands, заказывает дальние замены
без auto-refit; deploy уважает100 ships, не старый скрытый предел8.
Д12: существующий колонизатор учитывается по настоящему fuel, месту
прибытия и достижимой своей заправке; queued/completed имеют стартовый бак.
Из поля неизвестная цель требует реальный резерв от цели до своей колонии,
включая jump; тот же predicate используется для готовности колонизатора.
Прибытие к ранее обнаруженной, но неизученной цели не дублирует корабль.
Новые18 регрессий в conquestAiFuel, без изменения форматов/чисел.
3853/72, strict/build173; повтор24 baseline/checkpoint после Д12:18 paid6 дают
4 completed65–66 и14 timeout200,4 boundary и bounded40/25616 окон.
Это существенное ограничение AI/баланса, не все партии завершены.
Actual headless Chromium CSS1280×720/390×844: paid editor/refit/build/
single/fleet/refuel/real battle, actual reload/full next oracle,
latest-map256 не меняет saved40; pointer/ESC/14px/44px/1canvas.
AI-red paused/load/Resume oracle, free library5 и мирный paid save8/reload
проверены при Н14. Д12 отдельно проверил3 диагностических strict-save
в настоящем Chromium, pointer AI/Resume/save/reload/full next oracle,
CSS1280×720/390×844,1canvas/14px/44px; это не новое paid E2E.
Полные58/quota/FPS/physical touch не измерены.
Д13 исторически разобрал14 timeout: [доказательства23](../../../reports/2026-10-25/23-d13-timeout-analysis.md).
**Д14/Р1 исправлен:** [отчёт24](../../../reports/2026-10-25/24-ai-recon-and-bounds.md).
Unknown отвергается только по подтверждённому barren, а не known без survey;
visible hostile colony не требует изучения среды для военной атаки.
Основание нейтрального мира и real fuel/return не ослаблены; own-only прежний.
Новые18 paid6:11 completed52–80/7 timeout200,4 контроля сохранены.
Тогда оставшиеся7 имели6/6 surveys у обеих сторон,0 боёв после100 и периоды
военной проекции20/22/24 с ростом экономики. Этот остаток исправлен Д15 выше:
[план устранения остатка](../../../plans/ai-timeout-remediation-2026-10-25.md).
Opt-in `yarn baseline:conquest --trace-timeouts --output-dir <new-dir>`
даёт18 paid6, repeat/early4/late60, для короткой партии late до остановки.
Ongoing-окно без turn+1 явно отклоняется; терминальный colonize без end
разрешён. BattleScene catch-up≤2400 steps/update, сверх120 sim seconds
отбрасываются с warning; replay игнорирует invalid delta/исчезнувшие frames.
3886/74, strict/build173,24 выбранных repeat/checkpoints и настоящий
browser diagnostic catch-up/replay/6 paid checkpoint oracle прошли.
Это не новый paid E2E/FPS/full58/large200. Н15 не начинался; формальные
Н-зависимости прежние. Нижние версии/«далее» — история своих приёмок.

## История отправной точки Н13

**Н13 принят2026-10-25:** [боевой контракт](../../../docs/CAMPAIGN_COMBAT_TECHNOLOGIES.md),
[приёмка16](../../../reports/2026-10-25/16-n13-combat-technologies.md).
ShipDesign4/library4/key orion_shipyard_v4, Conquest15/rules12,
snapshot10/rules10/tree9/baseline11, мирные codecs5/6/7 rules3.
Обязательный design-combat-v1 в design/Conquest/battle report;
campaign-v2 по-прежнему инициатива/RNG. Только текущие readers, без миграций.
Шесть paid ветвей: high-thrust/focused/rapid/composite/capacitor/reinforced.
Numeric bands исходные, calculateComponent даёт effective один раз,
compact независим. Проектный разгон a=тяга/полная масса, vNext×dt после
оплаты; retarget сохраняет скорость, stop без инерции, legacy прежний.
Refit сохраняет абсолютный HP/fuel и только effective-equal ammo; unlock
не меняет snapshots. AI≤47 combat+colonizer/24 commands, shield/hull роли,
общий energy bound и quantized cooldown; auto-refit нет.
3818/70, final targeted70/4 и30/2, strict/build173;18 paid6 repeat/checkpoint
27–35 окон,4 boundary и bounded40/25616 окон. Actual CSS1280×720/390×844:
paid editor/build/refit/battle/reload/full next oracle,1canvas/14px/44px;
long80/refit quote, pointer/ESC, free library4/reload и мирный paid save7/
rules3/reload проверены. Browser zoom1.5: viewport1920×1080/585×1266 даёт
именно CSS1280×720/390×844; setViewport1280×720 дал853×480, не целевую
CSS-приёмку. Полные58/quota/FPS/physical touch не измерены.
Далее Н14/Н15. Нижние прежние «актуально/далее/не реализован» — история
своих приёмок, а не отправная точка новой задачи.

## Назначение

**Н11/Н12 приняты2026-10-25:** [terraform](../../../docs/CAMPAIGN_TERRAFORMING.md),
[equipment/refit](../../../docs/CAMPAIGN_EQUIPMENT_REFIT.md).
Актуальны save14/rules11/snapshot9/rules9/tree8/baseline10,
ShipDesign3/library3 и мирные codecs4/5/6 rules2. Только текущие readers,
без миграций/fallback; library пишет orion_shipyard_v3, старые ключи не удаляет.
Map3/rules3/generator-v3 и военные цели прежние.
Общий FIFO ship orders/tagged colonyOutput.projects по одному ID:
3/колонию,100/сторону, один head/no spillover. Terraform toxic→habitable
300/150/12000points; refit того же корпуса, ship-lock с постановки,
старый design в бою, применение завершений после encounters.
Refund unused BigInt, capture/destruction без возврата. Никаких бесплатных
HP/ammo/fuel. Миниатюризация4000 после engineering: V×0,8/cost×1,25;
масса/тактика прежние. Все пресеты проходят общие research/physical caps.
AI строит compact≤48 candidates, auto-refit намеренно нет.
3791/69, strict/build173,18 baseline repeat/checkpoint и bounded40/256;
actual CSS1280×720/390×844 paid editor/refit/reload/real battle,
long names/pointer/ESC/1canvas/14px/44px/0pageerrors, отдельная free yard
library3 и мирный paid save6/reload/full next oracle. Полные58/quota/FPS
не измерены. [Итог13](../../../reports/2026-10-25/13-n12-equipment-refit.md).
Далее доступны Н13/Н14/Н15; нижние записи прежних приёмок исторические,
их слова «актуально/далее» не переопределяют эту отправную точку.

Браузерный прототип 2D-стратегии в духе Master of Orion. S2 принят для канонического проекта корабля; S3 завершён в минимальных границах: мирная карта и отдельная военная кампания с исследованиями, AI-производством, присутствием/боем и службами. Н17 расширил Conquest и общий генератор на 2–8 участников; попарная дипломатия и control/scheduler приняты. Н18 реализует три выбираемые цели и принят по решению пользователя без полной browser acceptance paid-путей; Н19 (научные миссии/снабжение) реализован, но остаётся в процессе до интегрированной browser-приёмки.

**Решение для дальнейшей разработки от 2026-10-09:** [общий контракт заданий](../../../plans/tasks-2026-10-09/00-execution-contract.md) требует только одну актуальную версию каждого формата. После Н10 актуальны save12/rules9, rules snapshot7/rules7/tree6/baseline8, map3/rules3/generator-v3/balanced-start-v3. Иные версии отвергаются без миграций/readers/fallback. Мирные API прежние.

**Н10 принят2026-10-25:** [контракт](../../../docs/CAMPAIGN_PLANETOLOGY.md), [отчёт09](../../../reports/2026-10-25/09-n10-planetology.md). `worldEnvironment` задаёт каталог/строгий query, корень Conquest хранит environment на каждый world ID и собственные surveys с observedType. Начальный map неизменен; ownership/population валидируются по runtime, военная цель — исходные habitable+toxic. Неизвестный/видимый/изученный мир и legal colonize различны. Survey мгновенный10/5, стоящий свой корабль либо scanner в радиусе дальности, без врагов; повтор отвергается без оплаты. Вне обзора остаётся snapshot собственного изучения, текущие owner/enemies скрыты; ранее изученная среда в обзоре обновляется. Добыча требует изученного фактического barren, чтобы income не раскрывал неизвестный тип.

Toxic K6000/absolute12000, обычный рост/выпуск; корневой toxic-adaptation3000 открывает только основание. Colonize требует выбранный расходуемый colonizer, перенос1000 и20/10; занятую колонию вооружённый корабль захватывает без адаптации с сохранением P/остатка/управления. Низкий military-session вход отвергает map-only colonize/explore. Все пять Н09 modifiers используют worldTypes=['habitable','toxic']; biosphere даёт toxic K8000, прочие бонусы+20%, caps/S0/precision прежние. Current Conquest явно передаёт environment в все расчёты, отсутствие env/surveys в save не заменяется начальной картой.

Дополнительные E миров: C=floor(70E/100), T=0 при E<2, иначе min(C,max(1,floor(20E/100))); T toxic, C−T habitable, E−C barren. Дома/две ближайшие цели habitable вне E;6 миров без toxic допустимы. Приняты3561/67, final75/5, strict/build174,18 шестимировых repeat/checkpoint, bounded40/256 и paid AI8. Настоящий Chromium CSS1280×720/390×844: paid survey/earned range+adaptation/consumed colony,1canvas/14px/44px, три reload с full state/next oracle после survey/unlock/FIFO. Нового browser-боя/quota/FPS/full58 нет. Далее Н11/Н12; полный Н14 не закрыт. Записи Д08/Н09 ниже — история; их прежние версии и «далее» не текущие.

**Д08 принят2026-10-25:** [контракт](../../../docs/CAMPAIGN_TRAVEL.md), [отчёт08](../../../reports/2026-10-25/08-distance-and-colonizer.md). Перед Н10 исправлена завершаемость по выбранной пользователем модели: в карте/Conquest-view нет линий, `campaignTravel` даёт общие прямые distance/range queries. Дальности200/400/800/1500 открываются typed effects engineering/ordnance/capital, scanner использует этот радиус. Fuel3/расход1/own-end arrival прежние; нижний military-session send требует явную дальность. Источник жителей — Euclidean/ASCII. Hull colonizer130/350/500HP/cost8000/energy2000/cargo100×100; проект182т/229кр/19мин/23points. Каждому дома ship1/2, lastOrderId2. Только явный colonize с shipId расходует корабль и operations/membership; вооружённого автооснования нет. Завершение кампании colonize прекращает AI-пакет без лишнего endTurn, baseline считает только реальные завершённые окна. AI≤47 combat candidates+colonizer/24 commands. Историческая пригодность до Н10 — собственные exploredBy, актуальные owner/enemies только по наблюдению. Приняты3548/66, strict/build173,18 шестимировых repeat/checkpoint и bounded40/256; настоящий Chromium CSS1280×720/390×844,14px/44px/1canvas, мышью полёт/основание, paid новый colonizer и save/reload/full next oracle. Полные58/quota/FPS не измерены. Н10/survey/toxic ещё не реализованы; полный Н14 не закрывать. Этот раздел имеет приоритет над ниже оставленной историей линий/автооснования/save10.

**Н09 принят2026-10-25:** [контракт](../../../docs/CAMPAIGN_COLONY_TECHNOLOGIES.md). Согласованы biology2000/+20% роста, biosphere4000 после biology/+2000 K, automation3000 после engineering/+20% промышленности, scientific-method3000 после applied/+20% науки, cultural-practices2000/+20% культуры. Node colony-effect ссылается на исполнимый ID rules; worldType обязателен, scope own-colonies, phase on-turn-start. `campaignColonyEffects` даёт общий тип мира и breakdown; до Н10 тип из карты. Всё развитие читает completed S0, включая рост после научного открытия. Ставка в bps:2%=200; remainder0..<100 с точностью0,01, BigInt-числитель; без технологии прежний рост сохранён. Рост/выпуск≤2×base, ставка≤100%, K≤absolute, резерв10×P прежний. `researchJournal` хранит ход каждого completed; derived K/output не сохраняются. Own UI показывает разбивки/журнал, AI учитывает реальную пользу/caps, baseline суммирует derived K. Приняты3540/65, strict/build172,18 repeat/checkpoint и bounded40/256; отдельный настоящий Chromium CSS1280×720/390×844,7 paid openings,1canvas/14px/44px, журнал/разбивки, reload и полный next oracle. Полные58/quota/FPS не измерены; далее Н10/Н12, Н11 ждёт Н10.

**Н08 — историческая приёмка:** [научный контракт](../../../docs/CAMPAIGN_RESEARCH.md), [отчёт03](../../../reports/2026-10-25/03-n08-research-points.md). Сохранены activeId/progress, бесплатные выбор/смена/пауза, старый резерв→выпуск→cap остатка и максимум одно завершение. Без колоний пауза, нулевой выпуск допускает резерв; import request guards защищают оба исхода. Прежние цены Н08 — выбранный базовый баланс при недоступном ответе, не подтверждение пользователя. Приёмка3520/64 и browser трёх root/paid frigate относятся к Н08. Tree3 и запрет effects=[] заменены текущим Н09; подробную историю не принимать за актуальные версии.

**Н07 принят2026-10-25:** [контракт выпуска](../../../docs/CAMPAIGN_OUTPUT.md), [отчёт01](../../../reports/2026-10-25/01-n07-output-acceptance.md). `campaignOutput` хранит назначения, point-FIFO и резервы; `session.production.orders/completed` в Conquest всегда пусты, общий счётчик остаётся там. Default:3 credits/1 mineral на единицу P, содержание1 credit/P +1/ship,1 point/worker, цена `ceil(credits/10)`, cap науки/культуры10×P. Выпуск по исходному P до роста; prepay, один head/колония, no spillover, точный BigInt refund; waiting progress=0. Quote принимает snapshot rules явно; own-view даёт правила выпуска/прогноз, не весь rules snapshot. AI сохраняет receipt и notices сокращения. Историческая приёмка3490/63, strict/build171,18 шестимировых вариантов и actual browser paid progress→save/reload→completion/deploy→battle→save/reload/next oracle. До Н08 резерв не ускорял дерево; актуальная наука описана выше.

При переносе production-контракта обновлять также `campaignProjects.test.ts`/`galaxyCampaign.test.ts` и demographic fixtures P/назначений. Их ожидания ограничены числом раундов с явной ошибкой. Vitest timeout не прерывает синхронный бесконечный цикл: длительные suite/CLI ограничивать внешним wall-clock deadline. Полный baseline делает repeat/checkpoint для каждой партии и записывает JSON лишь в конце; timeout200 означает игровые окна, не секунды.

## Стек и команды

- TypeScript strict, production target ES2020; Phaser 3, WebGL/Canvas; Vite8; Yarn Classic1.22.22.
- Актуальный проверенный runtime: Node24.22.1; TypeScript6.0.3, Vite8.3.3, Vitest5.0.3, `@types/node`24.19.1, Phaser3.90.0. Диапазоны в package.json, resolutions — только в yarn.lock; npm/pnpm lockfiles нет. TypeScript7 не принят: его package удалил compiler API, который используют static dependency-graph regression tests. `tsconfig.test.json` добавляет ES2022 lib для существующих `.at()` в тестах; приложение остаётся target/lib ES2020. Vite config использует `import.meta.dirname` для native loader.
- `yarn install --frozen-lockfile` — установка; `yarn dev` — порт3001, strictPort без автоматического перехода; при занятом IPv4 и свободном IPv6 явно `yarn dev --host ::1`. `yarn build` — TypeScript и production-сборка; `yarn preview` — просмотр сборки.
- Browser diagnostics должны получать существующий game через точный URL script[src*="/src/main.ts"], включая Vite query `?t=...`. Импорт другого URL main создаёт второй canvas и ложную приёмку скрытой сцены. Проверять один canvas и game.canvas===показанному canvas; доменные pure modules можно импортировать отдельно.
- При ошибках запуска Node/Yarn до JS, Snap/cgroup и различии обычного терминала и агента использовать [orion-runtime-environment](../orion-runtime-environment/SKILL.md): сначала проверять настройки среды агента Copilot/VS Code, не обновлять игру ради сбоя launcher.
- `yarn test` — однократный Vitest run, `yarn test:watch` — наблюдение, `yarn typecheck` — strict browser+CLI+tests, `yarn build` — TypeScript и Vite production build. После Н06 на2026-10-24 прошли3469/62, strict typecheck и build170 модулей; chunk warning >500 kB сохраняется. CLI: `yarn generate:galaxy --world-count 40 --participants 2 --seed 12345 --output ./maps/galaxy.json` (каталог должен существовать). При Snap/cgroup startup failure до JS сравнить обычный терминал и среду агента, исправить разрешённое окружение, затем повторить запуск в новой shell. Не переустанавливать зависимости и не обходить sandbox; VS Code tasks использовать только при фактической доступности.
- Профиль Conquest: schema разрешает100 стратегических кораблей на сторону. На Node24.21.0 реальный resolver для одинаковых fighter100v100 завершился за median78.3ms (пять прогретых замеров, один seed); безоружный100v100 timeout на2400 fixed steps — median459.8ms. Browser replay реальных100v100 frames: 200 ships/frame, максимум256 events, 300 принудительных Phaser `game.step`; median0.6ms, p95 1.2ms, max21.3ms. Это диагностический renderer-step, не естественный RAF/FPS benchmark; оптимизаций не вводили. [Отчёт](../../../reports/2026-10-08/26-s4-fleet-performance-profile.md).
- Бэкенда и БД нет. ShipDesignManager подключён к верфи: localStorage, JSON импорт/экспорт, Zod 3.25.76 для проверки схемы и миграции.
- Arcade Physics настроена, но движение ручное. Не добавлять физику для исправления формул движения.

## Карта кода

- src/main.ts — Phaser и канонический canvas1280×720. MenuScene: «Новая кампания» → ConquestScene и «Демонстрации»; свободная верфь, MainScene и испытания находятся только в демонстрациях. Н02 адаптирует MenuScene/ConquestScene через `ui/CampaignViewport`: свежие parent bounds до FIT resize; `index.html` задаёт полный parent, block canvas и отсутствие document-scrollbars. Shutdown возвращает1280×720 старым сценам. Menu render generation/cleanup сохранены; регрессии маршрутов и lifecycle — `tests/menuScene.test.ts`, `campaignViewport.test.ts`, `conquestScene.test.ts`.
- Н02: `ui/ConquestWidgets` задаёт текст≥14/кнопки≥44 и измеренное сокращение имён, адаптивный picker и пять страниц справки без IO. Conquest mobile имеет шесть отдельных вкладок и списки по одной записи; desktop сохраняет обзорную мини-карту/четыре вкладки. На CSS1280×720 и390×844 canvas совпадает с viewport, масштаб1 и пороги14/44 выполнены, включая resize в обе стороны. Нативный мост передаёт host-consumed ESC только активному keyboard и дедуплицирует тот же DOM event; справка отменяет AI-ticket, не выполняет ход. Resize отменяет открытый диалог с сообщением. [Руководство](../../../docs/CAMPAIGN_UI.md), [отчёт](../../../reports/2026-10-10/06-n02-onboarding-ui.md): реальные mouse/touch-like/ESC, оплаченные40/6 циклы до боя, save5/reload/load/next oracle, победа6, выбор256/четыре соседа и мирный save3. Paused AI/длинные имена/ошибка port дополнены диагностикой, не выданы за обычное прохождение. Произвольные меньшие viewport/landscape, physical touch hardware/quota/FPS не приняты; legacy-demo UI остаётся фиксированным.
- **Д18 — выбранный мир:** `ConquestScene.selectSystem` объединяет карту/окно/список/стрелки/смену стороны: сброс ship/group/page и прежнего сообщения, свежая own-view при render. Мировые population/workforce/FIFO/work/effects/ships не смешивать с общими treasury/research/reserves/battles/all-trips. New сразу выбирает blue-home; load прежний: first-own в порядке state у Conquest, static definition у MainScene, иначе home-ID без grants; AI blue/red-paused. Мирная сторона сохраняет выбранный мир. Регрессии в обеих scene suites: различающиеся A→B→A, local/global, startup6/40/256, deploy/workers/terraform, fog/old callbacks/load.474/3 с widget, strict/build175; actual Chromium CSS1280×720/390×844 diagnostic40 pointer/panels/reload/full next oracle,6/256 first/last, paid-work fixture и AI-paused load; мирный paid-colonize/panels/reload. Не full suite/AI baseline/новый бой/physical touch/FPS/quota. [Контракт](../../../docs/CAMPAIGN_UI.md), [отчёт Д18](../../../reports/2026-10-26/05-selected-world-panels.md).
- src/scenes/ConquestScene.ts — отдельная военная сцена и единственный Conquest; domain/conquest.ts — полный state/команды/видимость/исход, conquestAi.ts — реальный конструктор и ограниченная policy с `calculateConquestDesignScore`, conquestBattle.ts — мост настоящего BattleManager. Не подменять этим мирные MainScene/Match API.
- **Д17 — текущая навигация карт:** `ui/GalaxyMapViewport` — pure fit/project/unproject/zoom/pan/clamp, `ui/GalaxyMapWidget` — общий projection-only renderer для Conquest и мирного CampaignPanel. Wheel к указателю, +/− к центру,100–1600%/×1,25, «Вся карта», перенос≥5px подавляет выбор; маркеры generated256 кликабельны. Размеры UI не масштабируются. Conquest desktop имеет обзор/развёрнутое окно, mobile — отдельное modal-окно из «Мир», перенос одним пальцем без pinch; picker сохранён. Сцены владеют несохраняемым mapState: redraw/панели/ход сохраняют его, new/load сбрасывают; выбор вне области фокусируется без сброса zoom. Resize сохраняет центр/zoom с clamp, но отменяет modal. Не пересоздавать сцену при wheel/drag. Phaser Container вызывает destroy после preDestroy: освобождение handlers/mask идёт из destroy-event без повторного root.destroy. Справка теперь6 страниц; прежняя обзорная-only карта Н02 — история. [Регрессии viewport](../../../tests/galaxyMapViewport.test.ts), [widget](../../../tests/galaxyMapWidget.test.ts), обе scene suites и viewport/menu:468/6, strict/build175; actual Chromium CSS1280×720/390×844,40/256 transformed click,6 control, touch emulation, save/reload и мирная карта прошли. Не physical touch/FPS/full suite/AI baseline; форматы/доменные координаты прежние. [Отчёт Д17](../../../reports/2026-10-26/04-galaxy-map-zoom.md).
- src/domain/campaignResearch.ts — единственное strict tree4/points state/access/source, calculateResearchTurn для own forecast и endTurn; versions1/2/3 отвергаются. Colony-effect IDs проверяются по поддерживаемому каталогу, значения сохранённых effects автономны. Все4 bands монотонны; hull и каждое family проверяются перед preset exemption. getResearchProgress использует own-key, включая ID constructor. utils/ResearchTreeYaml.ts и docs/research-default.yaml — актуальный импорт/пример. campaignOperations.ts — HP/ammo и общие quotes.
- src/domain/campaignColonyEffects.ts — тип мира и единый capped breakdown. [Регрессии Н09](../../../tests/campaignColonyEffects.test.ts) проверяют пять earned nodes, precision/caps/S0/FIFO/rollback/save и точный выбор AI; conquestScene.test.ts — обе раскладки и journal без начисления хода.
- src/domain/seededRandom.ts — общий xorshift32 RNG с проверкой seed1..uint32; `createSeededRandomStream(seed,id)` создаёт изолированный поток. CombatShipFactory принимает optional `{random,randomForShip,idPrefix}` для флота; CombatSeries и Conquest `campaign-v2` используют seeded initiative/alternating sides и независимые потоки на корабль. Актуальный военный save требует явный `battlePolicy`, без default отсутствующего поля.
- src/domain/combatSimulation.ts — общий тактический шаг0.05с/лимит120с. `combatSeries.ts` запускает до100 одиночных боёв; paired API зеркалит lineup на30–100 уникальных seed, сохраняет common random streams по lineup, возвращает score/side bias и95% approximate CI по seed-парам. CI normal approximation для выборки, не оценка неопределённости самой модели. `tests/combatSeries.test.ts` дополнительно проверяет три equal-cost role matchups на100 common seeds: actual production quotes <1% apart in credits/minerals, paired CI distinguishes near-parity, dreadnought advantage and escort counter. Результат ограничен этими factory compositions, не balance guarantee для всех designs.
- BattleScene принимает optional seed1..uint32, раздаёт отдельные streams по faction/index, использует fixed-step accumulator по общему шагу0.05с, показывает seed в HUD/результате и позволяет повторить тот же бой. Segmented controls1×/2×/4× меняют только simulation accumulator; pause останавливает симуляцию, Phaser tweens/particles остаются real-time. Regression сравнивает полный результат при render deltas25/50мс и проверяет 4× как 8 fixed steps за100мс; это не equal-cost анализ или mouse E2E.
- BattleScene HUD sampling выполняется каждые100ms реального времени; две Phaser Text строки вызывают `setText` только при изменившемся содержании. Conquest replay держит фон отдельным постоянным Graphics объектом, динамический layer перерисовывает позиции/события; ShipSprite корпус уже рисуется при создании, а не каждый frame. `tests/visuals.test.ts` проверяет cadence/text gating; `tests/conquestScene.test.ts` — один backdrop fill и dynamic clear per frame. Browser diagnostic за100 принудительных BattleScene steps записал info text8 раз/stats2; Conquest replay за10 шагов background fills не повторялись. Это не natural RAF/FPS или multi-device benchmark; отчёт [S4 UI/cache](../../../reports/2026-10-08/30-s4-ui-render-cadence.md).
- BattleManager принимает optional `IBattleConfig.targetPriority`: `nearest` остаётся default, `lowest-hull-ratio` выбирает противника с наименьшей долей текущего корпуса, ties по расстоянию и ID. BattleScene/conquest конфиги не менялись и продолжают старый nearest default.
- `ICombatant.getPreferredCombatRange?()` — optional; `DesignedShip` возвращает минимум range среди оружия с ammo>0. BattleManager только для mixed-range проектов передаёт целевую долю дальности в movement; legacy и однотипные designs оставляют прежний вызов. У `TacticalShip.moveToTarget` retreat threshold адаптирован для выбранной близкой дистанции, default0.8 сохраняет прежний порог. Проектиль без ammo больше не удерживает formation-range.
- `IBattleConfig.formation='line-abreast'` — opt-in: живые faction members задают симметричный lateral approach offset с шагом60; slot ranks после потери центрируются по оставшимся живым кораблям. Внешний faction array не мутируется. Без опции `moveToTarget` вызывается по старой сигнатуре. BattleScene/Conquest не выбирают formation.
- `IBattleConfig.cover='line-of-fire'` — opt-in: ближайший живой корабль целевой стороны в20-unit corridor между атакующим и назначенной целью перехватывает попадание. Attack event и учёт урона указывают перехватчик; стратегическая цель остается прежней. Без опции сохраняется обычный путь. Это не mitigation/shield bonus, collision или симуляция снаряда; BattleScene/Conquest не включают правило.
- `IBattleConfig.retreatHullRatio` — optional порог `[0,1]`; если `currentHull / maxHull <= threshold` при положительном maxHull, `BattleManager` передаёт retreat intent в `moveToTarget`. `TacticalShip` направляет движение от цели на50 тактических единиц; атаки продолжаются, если цель в дальности. Значения вне `[0,1]` не активируют опцию, отсутствие сохраняет прежнюю сигнатуру/поведение. Это не удаление корабля/побег за пределы поля; сценами не используется. Регрессии в `BattleManager.test.ts` и `DesignedShip.test.ts`.
- src/scenes — меню, карта стратегии MainScene, верфь, демонстрация кораблей, бой. MainScene владеет единственным CampaignMatch; run/campaign/outcome — производные getter. CampaignPanel получает только SessionView/UI-флаги/scenario/минимальный outcome/callbacks, не полный match/run/control. AI-mode всегда blue, без red-summary.
- src/domain/campaignControl.ts и campaignRun.ts — строгие control/run и прежние API, внутренние примитивы match-границы, не прямой игровой вход MainScene. Local helper обеих сторон сохранён, публичной local→AI конверсии нет.
- src/domain/campaignMatch.ts — чистый strict Match={run,scenario}, create/query/manual/AI/takeover и производный outcome. MainScene использует эту границу для игровых операций; completed запрещает dispatch после проверки прав. tests/campaignMatch.test.ts —182 регрессии.
- src/domain/campaignMatchSave.ts — отдельный чистый кодек3/rules1, encode полного match/decode strict1/2/3, legacy только в sandbox. tests/campaignMatchSave.test.ts —193 регрессии.
- src/utils/CampaignMatchSaveManager.ts — действующий репозиторий MainScene, тот же orion_campaign_v1, write3/read1/2/3;96 регрессий. Legacy1/2 только sandbox без записи, outcome не сериализуется.
- src/domain/campaignRunSave.ts и src/utils/CampaignRunSaveManager.ts — прежние совместимые API write2/read1/2; legacy CampaignSaveManager остаётся1/1. Старые readers отвергают3; не использовать их вместо match-reader сцены.
- src/entities — Ship, CombatShip, фабрики, BattleManager; визуализация отдельно в visuals/ShipSprite.
- src/domain/shipDesign.ts — ComponentDefinition с kind, ShipDesign, ShipStats, чистые формулы, корпуса и единый валидатор нового пути. `ShipStats.dps` — номинальный ожидаемый damage rate с accuracy до исчерпания снарядов, без critical/защиты цели; не метрика длительного боя или AI-баланса.
- `ShipBuilderPanel` показывает отдельно draft/flight/battle readiness через тот же `validateDesign` по каждому режиму. Полётный безоружный дизайн может быть разрешён для ShipTestScene и запрещён для BattleScene; обе кнопки сохраняют собственную повторную валидацию.
- `ComponentBuilderPanel` редактирует числа компонент относительными шагами 1% и 10%; при zero используется descriptor step, schema-int боекомплект округляет минимум до1, component schema остаётся верхней границей. Это не Conquest research cap.
- В ShipSprite цвет задаётся явным `hullColor` от стороны; legacy fallback не читает имя. Общий ShipBlueprint масштабирует корпус по HullDefinition и маркирует hardpoint по ComponentKind; контракт проверяется в `tests/visuals.test.ts`.
- В ShipSprite цвет задаётся явным `hullColor` от фракции; legacy fallback не классифицирует имя. Общий ShipBlueprint масштабирует силуэт по HullDefinition и маркирует hardpoint по ComponentKind.
- src/domain/campaign.ts — чистая неизменяемая мирная галактика S3.1 и адаптация проверенного map snapshot P=2..8 для Conquest; `getGalaxyDefinition(state.galaxy)`/`areSystemsAdjacent(from,to,state.galaxy)` используют карту партии, без module-global current map. CampaignState.map optional для мирного фиксированного сценария; generated snapshots принимаются conquestSessionSchema, но отвергаются campaignSessionSchema. Никаких Phaser/кораблей/RNG/часов/localStorage.
- src/domain/campaignSession.ts — CampaignSession{galaxy,turn,treasuries,production,ships,fleets}, строгие executeSessionCommand/getCampaignSessionView. Команды карты достигают session через match→run. campaignSession.test.ts —60 регрессий; campaignScene.test.ts —379 контрактов fake Phaser/clock/StoragePort (+37 S3.39), campaignAiIntegration.test.ts —21 (MainScene→match→run→executor→planner).
- src/ui/FleetPanel.ts — own проекция свободных кораблей/групп/участников, постраничный выбор и create/disband callbacks. ProductionPanel владеет destroy; MainScene хранит только draft выбора и страницы, не дубликат membership.
- src/ui/FleetTravelPanel.ts — дочерняя FleetPanel, собственные группы колонии/соседние цели/все own group trips по страницам, топливо и captured sendFleet. Не копирует маршруты в UI state.
- src/domain/campaignFleets.ts — строгие группы по ID кораблей, отдельный монотонный счётчик, лимиты, isShipInFleet/getFleetTransit/isFleetAtColony для проверенного state/view. tests/campaignFleets.test.ts — 94 регрессии; campaignFleetTravel.test.ts — 66. Cross-state membership/одинаковые ship.transit и createFleet/disbandFleet/sendFleet в campaignSession.
- src/domain/campaignShips.ts — строгие стратегические записи, лимит100 на сторону; deployProduction переносит completed в ships, sendShip начинает transit, advanceShipTravel завершает own trips на успешном endTurn. isShipAtColony исключает transit из обеих колоний. tests/campaignShips.test.ts — 41 регрессия, campaignTravel.test.ts — 63; без Phaser/runtime/тактических формул.
- src/utils/ProductionCatalog.ts — read-only снимок семи пресетов и библиотеки ShipDesignManager; tests/ProductionCatalog.test.ts — 5 проверок. src/ui/ProductionPanel.ts — вкладка своей колонии, получает только SessionView/каталог/callbacks; CampaignPanel владеет её destroy.
- src/domain/production.ts — S3.5: strict productionStateSchema, getProductionQuote/Refund, advanceProduction FIFO без Phaser/runtime/часов. Обязательное session.production; enqueueProduction/cancelProduction и интеграция endTurn в campaignSession. campaignEconomy.ts — общие ресурсы, реэкспорт старых символов сессии сохранён. tests/production.test.ts — 58 регрессий.
- src/domain/shipState.ts — общее тактическое состояние всех Ship: движение, энергия, HP/щит, задержка регенерации, уничтожение, состояния орудий и партии груза. getState() возвращает независимую копию; это не формат сохранения боя.
- src/domain/cargo.ts — проверка новых партий, независимые ограничения массы/объёма, атомарная загрузка и FIFO-выгрузка; никакого Phaser. legacy/cargoCompatibility переводит старый weight в mass явно, без угадывания полей.
- src/domain/runtimeNumbers.ts — конечные численные аргументы и атомарная запись энергии; flightEstimate.ts — discriminated union оценки полёта по энергии, чистой мощности и текущей скорости. ЭЕ, ЭЕ/с, секунды симуляции и тактические расстояния; не межзвёздное топливо.
- src/entities/ShipRuntime.ts — единственный владелец ShipState, нейтральные движение/энергия/груз. Операции используют getEnergyCapacity/getEnergyGeneration/getMovementPower/getCargoLimits, а не component-shaped views. loadCargoLot принимает mass; getCargo возвращает копию. Legacy Ship расширяет эту базу собственными компонентами/refit.
- src/entities/TacticalShip.ts — withTactics добавляет state-accessors/навигацию без legacy-формул. DesignedShip → TacticalShip → ShipRuntime, без Ship/CombatShip; CombatShip → withTactics(Ship) → Ship → ShipRuntime, поэтому старый instanceof Ship сохранён. Единственный any — обязательная сигнатура конструктора generic mixin, не данные оборудования.
- src/legacy/DesignCompatibilityViews.ts — выходные проектные powerSource/engine/cargoHold. Конфигурация Object.freeze, currentEnergy — live-accessor; energy-only замена powerSource допустима, изменение конфигурации отклоняется. DesignedShip создаётся из createDesignState(stats), не из синтетических компонентов; операции читают stats/state.
- src/entities/interfaces/CombatSystem.ts — структурный ICombatant для IFaction/BattleManager; interfaces/ShipView.ts — readonly-срез для ShipSprite/ShipInfoPanel без команд симуляции и equipment. Оба слоя не импортируют конкретные модели; не возвращать CombatShip[] в менеджер. Readonly действует на уровне TypeScript, не замораживает runtime.
- src/entities/interfaces/FlightShip.ts — команды для ShipTestScene без конкретного Ship; тестовая руда загружается через loadCargoLot с mass. Старый loadCargo(weight) остаётся только совместимым входом моделей.
- src/domain/combatPresets.ts и civilianPresets.ts — четыре боевых и три гражданских ShipDesign, включая добытчик. Campaign exemption требует полного совпадения текущего пресета либо целого исторического dreadnought snapshot; изменение параметра снимает numeric exemption. Используются фабриками и кнопкой «Готовые проекты» верфи; нет отдельного расчёта характеристик пресетов.
- src/entities/ShipFactory.ts — createFromDesign(design, factionId = neutral) валидирует flight, обслуживает гражданские пресеты и полёт из верфи. CombatShipFactory сохраняет отдельную battle-проверку.
- src/legacy — LegacyShipFactory, LegacyShipComponentFactory и схемы проверяемых старых селекторов. Старые createCustomShip/ShipComponentFactory — deprecated wrapper/реэкспорт, сохраняют числа и импорты, не преобразуют legacy в проект. Прямая установка legacy IEquipment остаётся прежним mutable API.
- src/ui — компактные панели, общие ShipyardWidgets и ShipBlueprint; каталог и установленные копии разделены.
- src/domain/shipDraft.ts — сравнение черновика с сохранённым снимком (кроме updatedAt/порядка слотов). ShipBuilderPanel хранит baseline после чтения/успешного save, новый проект dirty. ShipyardModal — один Phaser-modal на сцену, ESC отменяет, shutdown очищает; замена/меню защищены, испытания сохраняют черновик.
- src/utils/ShipDesignManager.ts — библиотека v2, явная миграция шестислотовых v1 и поддерживаемых unversioned данных; ключи v1 сохраняются, повреждённый v2 не вызывает откат к старым данным.
- docs/SHIP_DESIGN.md — новый путь проекта; SHIP_MODEL и часть VISUALIZATION описывают также legacy-пресеты.
- [План2026-10-09](../../../plans/plan-2026-10-09.md) — актуальная дорожная карта: Н01–Н19 приняты; Н20 частично выполняется. Ограниченная baseline15 матрица28: 28 timeout, 0 executor-error, 28 repeat/round-trip passed, 16 боёв/0 тактических timeout; см. `docs/CONQUEST_BASELINE.md`. Н19 прошёл оплаченный desktop browser-путь и save/reload/load; Н20 не закрыл paid-пути побед и полный browser matrix. Для Н18 пользователь waived полную browser acceptance paid-побед. Полная 54-run P=2 baseline-матрица, universal balance, FPS/quota acceptance не заявляются.
- [Задания Н01–Н20 и Н05а](../../../plans/tasks-2026-10-09/README.md) сверены с кодом 2026-10-10; запускать с общим контрактом. Н05/Г04 — одна реализованная интеграция. Н06 требует Н04/Н05 и вводит вместимости; Н10 вводит runtime-среду отдельно от неизменной начальной карты, Н11 меняет её без изменения военных целей. В map нет линий по решению Д08: Н14 расширяет прямую метрику проектными speed/jump/fuel и обновляет обязательный CLI/browser generator/checker; Н17 принят на диапазон P=2..8; Н18 реализует цели победы; Н19 добавляет missions/supply и принят после browser acceptance. Н20 требует Н02/Н03/Н18/Н19 и транзитивно остальные этапы. Н03-runner не является скрытой предпосылкой независимых задач; обновляется только после принятого Н03. Граф 21 этапа согласован в заданиях/README/плане; это документальная проверка, не реализация будущих механик.
- [Н05а — кампанийный конструктор](../../../plans/tasks-2026-10-09/n05a-campaign-shipyard.md) принят 2026-10-10: [контракт](../../../docs/CAMPAIGN_PROJECTS.md), [отчёт10](../../../reports/2026-10-10/10-n05a-campaign-shipyard.md). Root `Conquest.projects`:25 записей/сторона, отдельные монотонные ID1..1e9. Полные rights/expectedTurn/completed и draft/research gates, own-view; свободная верфь в демонстрациях, Production не читает общую библиотеку. Save6/rules3 с обязательным каталогом, baseline2 с фактическими codes; мирные session/run/match/save неизменны. `campaignProjects.test.ts`:18 регрессий; full3427/61, strict/build167 прошли через VS Code tasks. Browser1280×720/390×844: оба собственных проекта→оплаченный FIFO→deploy→перелёт→настоящий бой, actual save/reload на FIFO/в пути/после боя и полный next-command oracle. Save после правки, dirty-resize и mobile-overlap исправлены с тестами и browser-retest. Кнопочные события/scene-команды без инъекции state, отдельно mouse smoke; не полный mouse E2E/quota/FPS. Н12 требует Н08/Н05а и расширяет этот же путь.
- Общий формат/checker/codec: `src/domain/galaxyMap.ts`; единственный pure generator: `src/domain/galaxyGenerator.ts`; CLI: `src/cli/generateGalaxy.ts`; browser wrapper: `src/utils/BrowserGalaxyGenerator.ts`. balanced-start-v4: CLI/browser P=2..8, по одному дому и двум ближайшим доступным пригодным целям на участника, максимум256 миров; JSON UTF-8 без byte cap. [Контракт генератора](../../../docs/GALAXY_GENERATOR.md).
- Browser «Новая кампания» показывает настройки6–256/default40, участников2..8 и local либо человек+AI. Минимум миров `max(6,3×P)`. Seed создаётся Web Crypto один раз. Кандидат проверяется до одного setItem latest-map-слота `orion_galaxy_map_v1`; ошибка не запускает игру/не заменяет старое состояние. `GalaxyMapRepository` save/load допускает Promise; сцена принимает порт конструктором, `LocalGalaxyMapRepository` — текущий адаптер. Нет backend/автозагрузки карты. Полный canonical snapshot `session.galaxy.map` отдельно от меняющегося ownership/knowledge. Conquest save22/rules19/rulesSnapshot13 хранит участников, расписание, controller, snapshot, выбранные victory policies и состояние миссий; иные военные версии отвергаются без миграций, load не читает latest-map и не запускает AI scheduler.
- `tests/galaxyCampaign.test.ts`: CLI/browser алгоритм, независимые карты, оплаченные fleet-перелёты, AI-победы6, mining/scanner и независимый от координат настоящий бой. Н17 добавил проверку P=2..8, desktop/mobile multi-faction start/save/load; [отчёт Н17.8](../../../reports/2026-12-07/04-n17-8-integrated-acceptance.md) содержит фактические acceptance-шаги. Н02 ранее проверил40/6/256 и mobile save/reload/next бой; это история. Реальная quota/FPS/универсальный AI-баланс не измерены.
- tests — регрессии legacy-боя, доменной модели, хранилища, DesignedShip и контракта представления. Phaser в visuals.test.ts подменён, это не браузерный тест.

## Порядок работы

Подготовка Н11/Н12 от2026-10-25: [аудит10](../../../reports/2026-10-25/10-n11-n12-readiness.md)
подтвердил360/16 и strict/build174. Д09 исправляет безопасную проверку
невместимых кандидатов редактора, не реализует Н11/Н12.

На2026-10-25 Н01–Н10/Н05а и подготовка Д08 приняты; доступны Н11/Н12. Граф Н-этапов не закрывает будущие механики автоматически. Блокировка Node/Yarn снята ранее пользователем; точная настройка неизвестна. Приёмки ниже исторические, актуальные форматы/queries задаёт Н10 в начале навыка.

Н06: [контракт демографии](../../../docs/CAMPAIGN_POPULATION.md), [отчёт04](../../../reports/2026-10-24/04-n06-population.md). `campaignPopulation` — чистая integer-модель: единица1000 жителей, дом5000, settlers1000, minimumSource2000, рост2% с остатком0..99, K10000/absolute20000; barren0/0. Записи для всех habitable, neutral0, без второго owner. Рост после session/до encounters только исходно own; P=0/K/>K без роста/убыли, cap поглощает остаток. Общие quote/transfer для manual/auto: ближайший own источник по hop/ASCII, цена20/10. Manual отказ атомарен, auto даёт own-filtered notice без блокировки хода; capture сохраняет P/остаток без платы/второго роста. Own-view предоставляет P/K/delta/reason/quotes, не полные rules/чужое P. AI основывает по own quote и разводит равные nearest targets по ship ID без скрытой памяти. До Н07 доход10/5 и FIFO прежние.

Н06 проверен3469/62, strict/build170; настоящий browser paid обеих сторон→основание→рост→захват, два reload и full state/next oracle, storage восстановлен/server остановлен. Host853×480; логические1280×720/390×844 в Phaser не выдавать за новую нативную CSS-приёмку. Регрессии: `campaignPopulation.test.ts` (38, включая настоящий бой/захват/codec/next growth), `conquestScene.test.ts`, `conquestBaseline.test.ts`.

Н04: [контракт и матрица schemas](../../../docs/CAMPAIGN_RULES.md). После Н09 fixture/API дают strict snapshot5/rules5, research-tree-v4/research-points-v1, campaign-tables-v2 и population/colonyOutput. Colony-technologies-v1 активирует только пять связанных с узлами колониальных targets; Conquest отвергает библиотечные примеры и dangling refs. Библиотечные arithmetic/activation/ledger сохранены.

Н03: [baseline](../../../docs/CONQUEST_BASELINE.md). Полный runner:54 paid6/40/256 до200 окон+4 boundary до8; Vite SSR loader, не публичный all-AI. После Н09 schema6/save10/rules7/tree4, science receipt, checkpoint4 и derived K. Проверены18 шестимировых full repeat/checkpoint и40/256 по16 окон. Current-ai9–11/research-first9–10/production-first9–11; полные58 не измерены, универсальный баланс не утверждён.

Н01: [время, единицы и транзакция](../../../docs/CAMPAIGN_TIME.md). Согласованы S0/однократный выпуск, эффекты со следующего own-end, исходное содержание до потерь, добыча прибывшего до боя, захват без refund, раунд без повторного развития. Н06 добавил рост, Н07 — выпуск и неперсистентную turnReceipt; runtime-среда/полный будущий round pipeline не внедрены.

1. Прочитать [актуальный план развития](../../../plans/plan-2026-10-09.md) и профильный навык: orion-ship-design или orion-combat; для стратегии — раздел ниже и текущий docs/CAMPAIGN_CONQUEST.md (docs/CAMPAIGN.md содержит историю).
2. Проверить git status и только затронутые реализации/тесты. Навыки экономят общий анализ, но не заменяют проверку текущего кода.
3. Выбрать ограниченную задачу, определить ожидаемое поведение и регрессионную проверку.
4. При старте, до изменений задания, поставить `В процессе` в [журнале заданий](../../../plans/tasks-2026-10-09/task-status.md); прочитать результат и комментарии предыдущей работы. Для отдельной задачи вне Н-этапов добавить собственную строку, не закрывая ею игровой этап.
5. Выполнить изменение, проверки и обязательное закрытие через orion-skill-maintenance и orion-task-report. После каждого выполнения обновить строку журнала: результат, фактические проверки, ошибки и необходимые действия для устранения, ссылку на отчёт и комментарии следующему заданию. `Выполнено` ставить только при выполненных критериях приёмки; при частичном результате/блокировке оставить `В процессе` с причиной. Не начатые задания имеют статус `---`.

Журнал ведётся исполнителем вручную; наличие таблицы и навыков не является автоматическим hook. Документационное уточнение задания не означает реализацию его игровой механики.

## Текущее состояние

Повторный аудит 2026-10-08 на ревизии `ccab30d`: граф78 TS-файлов/262 локальных статических связей без отсутствующих модулей и циклов, [отчёт39](../../../reports/2026-10-08/39-project-integrity-and-calculation-audit.md). A1/A2 исправлены: общий устойчивый cooldown у обеих моделей/AI, token/disposed guards обоих исходов импорта верфи,35 постоянных регрессий. Настоящий Phaser на IPv6 loopback:3001 проверил240 попыток/120с и late resolve/reject после reentry; File.read управляемый, StoragePort временный, реальный storage не изменился. По решению пользователя нет ветки сохранения прежних cooldown/seed-исходов. [Отчёт40](../../../reports/2026-10-08/40-cooldown-and-import-lifecycle-fixes.md).

2026-10-08: **S3.40–S3.49 и S4.1–S4.18 приняты в согласованных границах**, затем выполнены R1–R6 из [плана](../../../reports/2026-10-08/32-orion-review-fix-plan.md) и A1/A2 из отчёта40. Исторический прогон3267/52 и browser-приёмка ниже относятся к этому этапу; последующие Н05/Г04 и Н05а/save6/rules3 описаны выше. Новые Conquest используют `campaign-v2`, обе внутренние policy используют исправленный cooldown без сохранения прежних точных исходов. Актуальные исследования/доступность проектов описаны в [контракте](../../../docs/CAMPAIGN_CONQUEST.md).

- Conquest отдельный от CampaignMatch: scenario/policy conquest-v1, victory all-planets-v1. Владение всеми пригодными мирами snapshot завершает игру; столица отдельно не завершает. Мирные sandbox/joint-survey-v1/expansion-v1 и прежние API сохранены. Без колоний исследование приостановлено, оставшиеся корабли могут действовать; timeout не даёт победу.
- Исследования используют научные points/reserve/progress и бесплатное переключение/паузу. Н09 расширил дерево колониальными ссылками и журналом. Внешний strict tree4 YAML/JSON до256000 UTF8 bytes без aliases/дубликатов/циклов; только последний import request актуален. Snapshot автономен; DB только port. Hull/family/bands проверяются доменом и UI; свободная верфь прежняя.
- EndTurn: исходный бюджет → session доход/содержание/arrivals → выпуск/FIFO/science/reserves по S0 → рост → mining → встречи/потери/основание/capture → visibility/full validation/outcome. Поздний отказ откатывает и науку. HP/ammo сохраняются, щит/энергия/cooldown нового боя сбрасываются.
- AI получает own-view, конструирует≤48 кандидатов, выделяет научный труд и выбирает utility/cost с own marginal utility колониальных effects,≤24 commands/one-end без retry. Ticket/captured source, red-load paused, blue-only и completed сохранены. Save10/rules7 только военная сцена; мирный MainScene прежний, общий ручной слот без конверсии.
- Историческая browser-приёмка S3/S4 (2026-10-08): мышью paid research/FIFO/deploy/travel/battle, local-red25/blue26 и AI-red27; save/reload/load на3/5/7/8/27 равны state/next oracle, post-battle HP8 не восстановился. YAML file chooser, moving replay/pause без мутации, desktop1280×720/mobile390×844. Мирный save3/reload и отказ прежнего4 проверялись тогда. Не все controls mouse-E2E/physical ESC/quota/perf; библиотечный цикл и fault-порты отдельно в тестах. Scale.FIT остаётся мелким на телефоне.

### Мирный этап S3.39: сохранённый контракт и история проверки

2026-10-08: **S3.39 реализован: match/выбор цели/результат/readonly/save3/scheduler в MainScene**, [контракт](../../../docs/CAMPAIGN_COMPLETION.md).37 новых сценовых регрессий; всего3140/44 файла, strict/build77 модулей main-af6bd364/1698.24 kB/gzip401.62 kB прошли, прежний chunk warning. Сервер localhost:3000 оставлен пользователю.

- Defaults local/sandbox без IO/AI; new-dialog отдельно выбирает режим/цель. Captured source/candidate/ticket теперь целый match: новый match с тем же run делает старый callback инертным. Единственный delayedCall(0), consume/pre-post guards/один commit прежние, но только для ongoing. Completed очищает operation/ticket/summary/панели, показывает «Экспедиция завершена» и запрещает команды/helper/Resume; просмотр/save/load/new/menu/takeover доступны.
- Панель считает только own progress из SessionView и получает минимальный публичный outcome; AI blue-only после конца. ReadOnly передан прежним Production/Travel/Fleet/FleetTravel-панелям без изменения их кода. Completed load без AI, ongoing red-load paused; save snapshot до IO, load candidate до confirm без reread; error/cancel сохраняет match/outcome.
- Новые тесты: local2 без red-income, AI11/пять пакетов/одна публикация; выбор/default/cancel, обе цели/режимы/паритеты load/takeover, readonly пяти панелей, privacy/late cap/identity guards/отказы completed.4 paid preset/library×manual/diagnostic-AI цикла save/shutdown/reentry/load равны непрерывным, включая write failure после completed; fake Phaser/Map-порты.
- Настоящий browser: mouse local2/AI11, actual save3/reload/load completed; diagnostic strict1/2/all-surveyed turn12→sandbox без записи, explicit save3, red paused→Resume13. Paid preset обычными scene-командами без подстановки state→manual completed46→actual save/reload/load равен полному oracle, red-группа в пути. Desktop1280×720/mobile390×844, скриншоты/геометрия/canvas pixels и mobile new/cancel; прежний мелкий Scale.FIT, не адаптивная раскладка. Reset local/sandbox1→menu:0match/0panel/0ticket/0ESC/1canvas, оба storage снова пусты после удаления только тестовых ключей. Не полный mouse E2E/physical ESC/реальная quota/perf/library-browser.

S3.39 остаётся мирным контрактом; военный остаток реализован отдельными Conquest API, указанными выше. Старая schema всё ещё ограничивает расположение своими колониями, новая conquestSessionSchema сохраняет общие ID/membership-инварианты без этого ограничения. BattleScene остаётся испытанием, кампанийный resolver вызывается из Conquest. Нижние этапные статусы исторические.

### Стабильные контракты S3.36–S3.38

- `CampaignMatchSaveManager` использует CampaignSaveManager.STORAGE_KEY; optional StoragePort импортируется только как тип. Import/constructor без IO, globalThis.localStorage разрешается заново внутри try каждой операции; injected port не обращается к host. load один get, null SAVE_NOT_FOUND, getter/read exception STORAGE_READ_FAILED, иначе готовый match-decoder. save(unknown) сначала полный encode до getter, затем один set; успех после возврата, getter/set exception STORAGE_WRITE_FAILED. LoadCampaignMatchResult/SaveCampaignMatchResult сохраняют codec errors, включая UNSUPPORTED_SCENARIO, storage error-типы реэкспортированы.
- Нет кеша/reread/read-before-write/remove/repair/rollback/fallback/автомиграции/AI. Strict1/2 load только sandbox без записи, explicit save3 может отказать при размере. Атомарность требует сам порт; last successful writer wins, не CAS. MainScene подтверждает перезапись занятого/повреждённого слота.
- Регрессии репозитория: реальные codec/new instances/ошибки port и getter/hidden invalid/independent copies/права completed/обычный AI-red2 load без запуска→явный AI3. Exact5MB/+1 и legacy5MB→upgrade3TooLarge без storage-access.4 paid preset/library×scenario ветки с FIFO31/routes45/46, manual completed46/red-transit и diagnostic AI47 равны непрерывным; отказ записи после принятого AI сохраняет match и прежние bytes. Это контрактные Map-порты, не browser/quota/reload.

- `encodeCampaignMatchSave(unknown)` → `{ok:true,json}`; `decodeCampaignMatchSave(unknown)` → `{ok:true,match}` либо code/message. CAMPAIGN_MATCH_SAVE_SCHEMA_VERSION=3 отдельно от run2/legacy1. Корень ровно format/schemaVersion/rulesVersion/session/control/scenario, outcome/receipt/summary не сериализуются. Строгий1/2 делегируется прежнему run-reader и становится только sandbox без IO/команд/ретрозавершения. Старые readers/менеджеры неизменны,3 отвергают.
- Decoder: string/UTF8 cap5MB до parse → base strict/own session → schema → rules → version-specific presence → control/policy → scenario → full match. ID сценария1..64 ASCII букв/цифр/дефисов, без trim/coerce; malformed INVALID_SAVE, well-shaped unknown UNSUPPORTED_SCENARIO. Policy раньше scenario. Nested refinement exceptions безопасны, encode invalid match INVALID_STATE; нет fallback/repair/default/counters repair.
- Codec-проверки: exact5MB/+1/Unicode и легальная длинная fractional datetime; strict1/2 ровно5MB читается, явный encode3 может дать SAVE_TOO_LARGE.400 snapshots/40groups, caps/MAX_TURN/fuel0/порядок/ID/скрытые ошибки, completed roundtrip без dispatch.4 paid preset/library×sandbox/survey ветки FIFO31→45→routes45/46→manual46 и отдельная diagnostic red-AI47 полностью совпадают с непрерывными после смены даты/удаления временной библиотеки; не repository/reload/browser.

- `createCampaignMatch(unknown control, unknown scenario)` требует оба явных значения, без default/coerce; возвращает `{ok:true,match,outcome}` либо code/message. Strict Match={run,scenario}, outcome не поле match. `getCampaignOutcome(unknown)` проверяет полное скрытое состояние до вычисления: sandbox всегда ongoing, joint-survey-v1 completed только при знании всех6 систем обеими сторонами. Нет winner/очков/даты/finish-turn.
- `executeMatchCommand`/`executeMatchAiTurn`: full match→strict payload→stale→active→controller→completed→один вызов прежнего run API. Завершённый authorized ввод даёт CAMPAIGN_COMPLETED без dispatch; права имеют приоритет. Итог повторно full-parse, scenario сохранён, receipt/summary отделены. Без IO/clock/RNG/планирования, старые run/session/AI API неизменны.
- Реальные регрессии: local завершает на2 последней explore без red-end/дохода; человек blue/AI red на11 после5 полных пакетов. Late cap обоих ресурсов откатывает и последнюю AI-разведку, принятый blue-end сохраняется. Manual explore при MAX_TURN может закончить цель. Takeover меняет только control, допустим после конца и идемпотентен; нет автодохода/refund/arrival/refuel/FIFO-дренажа.
- Paid preset/library local29→FIFO31→45→группы: ручное завершение46 сохраняет red-transit; отдельная диагностическая AI-конфигурация принятой оплаченной ветки заканчивает47/188/258 каждой стороне/fuel2. Это не AI-производство/публичная local→AI конверсия. Диагностические fuel0/FIFO/дефицит и fault-mocks отделены от достижимой приёмки.
- Историческая отметка на момент подключения S3.39: constructor требовал explicit scenario, UI default sandbox; тогдашний план содержал ещё не закрытые победу/бой. Мирный S3.39 и отдельная военная кампания позднее завершены, их текущие контракты указаны в начале навыка.

### История runtime S3.34

2026-09-10: **S3.34 реализован и проверен MAIN**, [текущий контракт и матрица](../../../docs/CAMPAIGN_CONTROL.md#13-фактические-проверки-s334). Entry/new default local без IO/AI; explicit new AI-mode human-blue/red expansion-v1, local helper сохранён. MainScene — один run/derived campaign getter, команды только run API, run-менеджер/save2 в том же ключе, strict legacy1→local без записи. Load AI-red paused, AI-blue idle; takeover меняет только control, session по значениям неизменна.

- AiPhase idle/scheduled/running/paused/failed; **один Phaser delayedCall(0)** только после успешного blue-end либо Resume-confirm. Ticket захватывает source run/generation/request/identity, consumed до синхронного executor; pre/post guards (включая active scene/pending/disposed) и один commit. Pause/ESC/save/load/new/menu/takeover отменяют до pending/IO; failure/cancel без auto-reschedule, blue-успех не откатывается. Нулевая задержка не обещает время реакции человека.
- AI-mode всегда own blue-view/readonly игровые controls на red, без red-summary/финансов/целей; нейтральный success/error. Captured snapshot/candidate без reread, все старые guards/панели/draft/lifecycle сохранены. Local helper публикует свою временную summary, не red-сводку в AI-mode.
- MAIN:2632 теста/41 файл,342 сценовых (+60 к адаптированным282), targeted363; typecheck/build75 модулей, main-7dd0bab9,1691.37 kB/gzip400.34 kB, прежний warning/diff clean. Fake Phaser/clock/ports: lifecycle/exception/cap/privacy/auth/save2/old1/paid preset/library diagnostic AI; проверка исходников без существенных замечаний.
- Настоящий browser: new AI/blue-end→3; same-tick события blue-end→4/Pause/save2, реальный reload→local1/load4 paused→mouse Resume-confirm→5 равен независимому executor-oracle. Mouse takeover/session unchanged/local helper→6; diagnostic legacy1 в actual slot→local-red load без записи→save2; Phaser ESC event на red2 paused. Отдельный paid preset LOCAL29→FIFO31→45/groups/send→46 и **только затем diagnostic red-control**→save2/reload/load46 paused/Resume→47, обе188/258/four ships fuel2/группы прибыли, полный run/oracle и snapshots равны. Не AI-production/публичная local→AI конверсия.
- Diagnostic clone48/red credits1e9→Resume failed без retry/summary, blue188/258 сохранены; выбор режима/ошибка помещаются на скриншотах. По [отчёту S3.34](../../../reports/2026-09-10/09-campaign-control-ui.md) финальные default-local/reset1/menu проверены:0panel/0ESC/0ticket/нет run,1canvas; удалены только тестовые ключи, оба storage пусты. Это историческая проверка, не новый браузерный прогон. Нет полного mouse E2E/physical ESC/реальной quota/perf/library-browser; Pause/save same-tick события, не human-reaction; browser turn/no-ticket/stability, не executor spy count.

### История этапов до S3.34 — не текущие статусы

Нижние этапные записи/старые «далее» и ограничения entry/save1/1/UI относятся только к своему шагу. **Текущая карта кода и S3.39 выше имеют приоритет.** Подробная история S3.33 уже в [отчёте](../../../reports/2026-09-10/08-campaign-run-save-manager.md); новые отчётные хроники в этот навык не накапливать. Стабильные доменные контракты ниже сохраняются, если явно не заменены новым этапом.

2026-09-10: **S3.32 реализован — чистый run-кодек2/1**, [campaignRunSave](../../../src/domain/campaignRunSave.ts), [отчёт](../../../reports/2026-09-10/07-campaign-run-save-codec.md).446 новых тестов415 codec/26 fault-only/5 integration, всего2449/39 файлов/282 сценовых. Strict/build71 модуль1678.14/gzip397.33 main-9990d074 проходят, прежний warning. Новые модули не подключены к entry; UI S3.29 и рабочий слот1/1 прежние, run-репозитория/scheduling нет. Браузер не запускался. Следующие записи исторические.

Run-кодек: encodeCampaignRunSave(unknown)→json, decodeCampaignRunSave(unknown)→detached run; CAMPAIGN_RUN_SAVE_SCHEMA_VERSION=2 отдельно от legacy1. Корень2/1 ровно format/schemaVersion/rulesVersion/session/control; encode только full campaignRunSchema, INVALID_STATE без частичного результата. Decode string/UTF-8 cap5MB до parse→base strict/own session→schema→rules→version-specific control→policy→fullrun. Base допускает только optional control, не валидирует его до версий.1/1 запрещает control, делегирует старому decodeCampaignSave после новых guards, добавляет local без IO.2/1 требует own control; unknown ASCII1..64 policy →UNSUPPORTED_AI_POLICY до session, неверная форма/control →INVALID_SAVE. Используется запрет любых символов вне A-Za-z0-9-дефис, не regex с допускающим newline концом. Unknownsession missing проверяется hasOwnProperty. Полная nested refinement catch, безопасные сообщения. Legacy encode/decode/manager неизменны и отвергают2, новый reader не наследует control прошлого вызова. Exact5_000_000/+1 UTF8, valid longfractiondatetime encode,400snapshot/40group и cross-state/ID/fuel/порядок/trim покрыты.4 paid preset/library×local/diagnostic-red-AI цикла LOCAL29→FIFO31→45→groups/codeccheckpoints31/45/46→47/188/258eachfuel2; после даты/изменения+удаления временной библиотеки полный run/summary равен непрерывному. Red назначен диагностически после оплаты, не AI-production или публичный local→AI.5-й тест обычного newAI run red2 roundtrip без запуска→явныйAI3/auth. Это кодек, не repo/reload/browser quota.

2026-09-10: **S3.31 реализован — чистый control/run API**, [модель управления](../../../src/domain/campaignControl.ts), [run API](../../../src/domain/campaignRun.ts), [отчёт](../../../reports/2026-09-10/06-campaign-run-api.md).210 новых регрессий:38 control/143 run/29 fault-only; всего2003/36 файлов/282 сценовых. Strict/build71 модуль1678.14/gzip397.33 main-9990d074 проходят, прежний warning. UI по-прежнему S3.29/save1/1: новые модули не подключены сценой, scheduling/формат2 отсутствуют; браузер не запускался. Следующие записи исторические.

Контракт S3.31: campaignControlSchema strict union local либо human-vs-ai/expansion-v1; getControllerKind — typed query проверенного control, red только ai во втором режиме. campaignRunSchema={session:полная прежняя schema,control}, без default/миграций. createCampaignRun/executeRunCommand/executeRunAiTurn/convertRunToLocal принимают unknown, возвращают detached run или безопасный code/message без частичного результата. Полная schema→strict payload→stale→active→controller→прежний executor. Ручной red запрещён FACTION_CONTROLLED_BY_AI; AI-blue в AI-mode запрещён AI_NOT_ASSIGNED; local helper обе стороны. Run-command переносит фактическую endTurnEconomy, run-AI отдельную summary; результаты заново full-parse, квитанции clone. Ошибка границы manual INVALID_STATE, AI AI_EXECUTION_FAILED; исходные schema/refinement errors INVALID_STATE, payload INVALID_COMMAND. runAiTurnRequestSchema явно factionIdSchema/целый1..MAX_TURN strict, не options[index]; тест совпадения endTurn-context. Takeover меняет только control→local без команд и идемпотентен. Новые API не делают IO/clock/RNG/catalog/scheduling; граф только domain/zod. Paid preset/library подготовка LOCAL29→31→45→groups/AI47/188/258/fuel2; red назначен диагностически после покупки, это не публичное переключение local→AI. Runtime parse checkpoints не save/reload. Полные реальные лимиты/дефицит/FIFO/transit/hidden invalid/frozen/авторизация всех kind и29 fault-тестов отдельно.

2026-09-10: **S3.30 завершён только как проектирование**, [контракт controller](../../../docs/CAMPAIGN_CONTROL.md), [отчёт](../../../reports/2026-09-10/05-campaign-control-contract.md). Runtime остаётся S3.29, save1/1; src/tests/зависимости неизменны. Повторно1793/33 файлов/282 сценовых, strict/build71 модуль1678.14/gzip397.33 main-9990d074, прежний warning. Браузер не повторялся; новые controller-тесты только специфицированы. Выбраны local либо human-blue/AI-red, чистый CampaignRun{session,control}, авторизация wrapper, один отменяемый ticket после blue-end/Resume, paused после load/red, ошибка без retry, takeover→local без хода. Наблюдение AI-режима только blue, red-summary не передаётся панели. Будущий save2/1 с control/aiPolicy expansion-v1, тот же ключ; новый run-кодек/менеджер явно мигрирует только строгий1/1 в local, старые state-only API не принимают2. Ничего из этого ещё не реализовано. Следующие статусы исторические.

2026-09-10: **S3.29 реализован — ручной AI UI**, [отчёт](../../../reports/2026-09-10/04-campaign-ai-ui.md). MainScene → executeAiTurn → planner;43 новых сценовых регрессии, всего1793/33 файлов/282 сценовых. Strict/build71 модуль1678.14/gzip397.33 main-9990d074 проходят, прежний warning. Mouse smoke подтверждения обеих сторон; отдельно настоящий localStorage/save→2 reload→load→AI при оплаченных preset-группах: turn47/188/258 каждой стороне,fuel2, полные state/summary равны непрерывной ветке. Подготовка scene API, сохранение/AI событиями кнопок, без подстановки игрового состояния. Проверочный sessionStorage только oracle, оба тестовых ключа удалены; reset/menu:0panel/0ESC/1canvas, оба storage пусты. Не полный mouse E2E/physicalESC/реальная квота/профилирование; library-цикл проверен тестами, не этим браузерным прогоном. Следующие записи исторические.

2026-09-10: **S3.27 завершён только как проектирование**, [контракт AI](../../../docs/CAMPAIGN_AI.md), [отчёт](../../../reports/2026-09-10/02-campaign-ai-contract.md). Исходники/тесты/зависимости не менялись; игра по-прежнему S3.26, AI ещё нет.1552 теста/29 файлов/239 сценовых, strict/build69 модулей1670.58/gzip394.87, main-2236be96 прошли; warning прежний, браузер не повторялся. Выбрано ручное поручение одной активной стороне, не постоянный AI-противник. Следующие записи — история.

2026-09-10: **S3.26 принят — ручной UI save/load**, [отчёт](../../../reports/2026-09-10/01-campaign-save-ui.md). MainScene/CampaignPanel подключают готовый менеджер;47 новых регрессий campaignScene, всего1552/29 файлов/239 сценовых. Strict/build69 модулей,1670.58 kB/gzip394.87 kB, main-2236be96; прежний warning. Настоящий localStorage: оплаченный preset обеих сторон, группы в пути→save→две реальные перезагрузки→явный load→own end, turn47/188/258 каждой,fuel2, совпадает с непрерывной веткой. Подготовка командами scene API, save/load событиями кнопок, не полный mouse E2E. Cancel load/overwrite не меняют данные;1panel/1ESC/1canvas. Исходно пустое хранилище восстановлено удалением только тестового слота/проверочного sessionStorage-ключа. Отдельно временный порт для read/quota ошибок и mouse smoke; реальная квота/physicalESC/производительность не подтверждены. Принят только ручной один локальный слот; S3/AI/победа открыты. Ниже исторические этапы.

2026-09-09: **S3.25 реализован — репозиторий одного слота**, [CampaignSaveManager](../../../src/utils/CampaignSaveManager.ts), [70 регрессий](../../../tests/CampaignSaveManager.test.ts), [отчёт](../../../reports/2026-09-09/23-campaign-save-repository.md). Переиспользует [кодек S3.24](../../../src/domain/campaignSave.ts) с299 регрессиями. Всего1505 тестов/29 файлов/192 сценовых; strict/build проходят,67 модулей/1665.95 kB/gzip393.48 kB, прежний warning. Менеджер ещё не импортирован игровой точкой входа: **API слота есть, UI нет**, родитель save+AI+победа/S3 открыты. Браузер: временный Map-порт, fresh→колонизация обеих→turn3→save/new manager load/следующий endTurn совпадают; внедрённый QuotaExceededError сохраняет слот, invalid save не пишет. Пользовательский localStorage/сцена неизменны; не реальная квота/reload/UI E2E. Далее история.

2026-09-09: **S3.23 — только проектирование завершено**, [контракт сохранения](../../../docs/CAMPAIGN_SAVE.md), [отчёт](../../../reports/2026-09-09/21-campaign-save-contract.md). Codec/storage/UI ещё отсутствуют; исходники/тесты/зависимости не менялись.1136 тестов/27 файлов/192 сценовых, strict/build67 модулей,1665.95 kB/gzip393.48 kB прошли заново, прежний warning. Браузер не повторялся. S3/родитель save+AI+победа открыты. Текущая работающая игра по-прежнему S3.22; следующие записи исторические.

2026-09-09: **S3.22 принят**, [отчёт](../../../reports/2026-09-09/20-economy-budget-acceptance.md). Расширены два существующих preset/library цикла независимым бюджетным oracle; добавлены6 диагностических интеграций обеих сторон (дефицит100ships с FIFO/free/group arrival, gross cap каждого ресурса и восстановление через refuel).1136 тестов/27 файлов/192 сценовых, strict/build67 модулей,1665.95 kB/gzip393.48 kB, прежний warning. Исходники игры не менялись. Браузер событиями кнопок повторил оба полных оплаченных групповых цикла без подстановки игрового state:168 проверок бюджета на источник, turn57=248/296 каждой стороне,4ships дома fuel2,groups0; snapshots/storage неизменны. Отдельная диагностика21ships: paid20/21, FIFO/прибытия продолжаются, cap обоих ресурсов атомарен. Reset/exit/reentry чистые. Не mouse E2E/physicalESC/профилирование. Экономический родитель закрыт **только в реализованных границах**, [матрица](../../../docs/CAMPAIGN_UPKEEP.md); S3 открыт. Следующие записи — история, не текущие числа/ограничения приёмки.

2026-09-09: S3.21 выполнен — [бюджетный UI](../../../reports/2026-09-09/19-campaign-budget-ui.md),36 новых сценовых случаев,1130 тестов/27 файлов/186 сценовых, strict/build67 модулей,1665.95 kB/gzip393.48 kB, прежний warning. Домен S3.20/схемы/библиотека не менялись. Браузер: открытие мышью, paid одиночный пресетный цикл обеих сторон событиями кнопок; отдельно диагностический100ships дефицит/лимиты. Не полный mouse E2E/физический ESC. Далее записи исторические, отсутствие бюджетного UI до S3.21 не текущий статус.

2026-09-09: S3.20 реализован, [отчёт](../../../reports/2026-09-09/18-campaign-upkeep.md). Содержание1 кредит/own ship/own endTurn, квитанция и own forecast работают по [контракту](../../../docs/CAMPAIGN_UPKEEP.md); полноценного UI бюджета ещё нет.72 новых доменных и3 сценовых проверки:1094/27 файлов,150 сценовых, strict/build66 модулей,1663.51 kB/gzip392.77 kB, прежний warning. Браузер: обычный paid single preset цикл обеих сторон через события кнопок до turn21/114/139, отдельно диагностический100ships дефицит25/100+75 без потерь с прибытием группы. Квитанция помещается в панель; storage/reset/exit чистые. Исторические записи ниже описывают свои этапы, не отсутствие содержания сейчас.

2026-09-09: S3.19 выполнен **только как проектирование**, [контракт содержания](../../../docs/CAMPAIGN_UPKEEP.md), [отчёт](../../../reports/2026-09-09/17-upkeep-contract.md). Игра/тесты не изменены:1019/26 файлов,147 сценовых, strict/build65модулей,1662.73 kB/gzip392.45 kB, прежний warning. Содержания в runtime ещё нет. Не выдавать следующие выбранные правила за работающую механику.

2026-09-09: S3.18 выполнен, [приёмка расширенного мирного цикла](../../../reports/2026-09-09/16-fleet-cycle-acceptance-tests.md).2 новых сквозных preset/library теста,1019/26 файлов,147 сценовых; strict/build65 модулей,1662.73 kB/gzip392.45 kB, прежний warning. Браузер программно повторил оба варианта для обеих сторон, без подстановки игровых данных: paid2→group→3перелёта→0/0→refuel одного→отказ3/0→refuel второго→4-й перелёт домой→disband. Turn57,4 ships fuel2,groups0,lastFleetId2,казны260/296 обеих сторон. Snapshot/storage сохранны, reset/exit/reentry чистые. Library использует временный StoragePort с настоящим save/load, не пользовательский localStorage. Правила игры и UI не изменены; физический ESC остаётся непроверенным ограничением браузерной автоматизации.

2026-09-09: S3.17 выполнен, [интерфейс групповых маршрутов](../../../reports/2026-09-09/15-fleet-travel-ui.md).17 новых сценовых регрессий:1017 тестов/26 файлов,145 сценовых, strict/build. Доменные правила S3.16 не менялись. Браузер: paid по2 каждой стороне, мышью send blue/red и отказ3/0; полный повтор через события после правки подписи, заправка второго→send2/2→arrival, snapshots/storage сохранны. Диагностически20groups/100ships/10members/ID1e9/2цели/20маршрутов. Не полный mouse E2E; физический ESC не подтверждён интегрированным браузером, обработчик/cleanup проверены отдельно. Предыдущие записи — история соответствующих шагов.

2026-09-09: S3.16 выполнен, [модель группового перелёта](../../../reports/2026-09-09/14-fleet-travel.md).66 новых доменных+3 сценовых теста, всего1000/26 файлов,128 сценовых; strict/build64модуля,1657.91 kB/gzip391.67 kB, warning сохранён. Браузер программно: paid2 каждой стороны→группы→sendFleet API→arrival, blue три перехода до0/0→refuel одного→отказ без изменений при3/0→refuel второго→send2/2→arrival. Проекты/localStorage неизменны, reset/exit/reentry чистые. Без подстановки игрового state и ручного game.step; не mouse E2E. Исторические ограничения «группа всегда стоит» ниже заменены новым контрактом.

2026-09-09: S3.15 выполнен, [интерфейс групп](../../../reports/2026-09-09/13-fleet-ui.md). 29 новых сценовых тестов, всего931/25 файлов,125 сценовых, strict/build64модуля,1656.40 kB/gzip391.25 kB, прежний warning. Браузер mouse create обеих сторон/member/disband/send refusal/inactive refusal; paid подготовка обычными кнопками программно, snapshot/storage сохранны. Диагностически100 ships/20groups/10selected/длинные имена/ID1e9/pending/stale; reset/exit/reentry чистые. Не полный mouse E2E. Доменные правила S3.14 не менялись.

2026-09-09: S3.14 выполнен, [модель групп](../../../reports/2026-09-09/12-campaign-fleets.md). 94 новых доменных+1 сценовый тест; всего902/25 файлов,96 сценовых, strict/build63модуля,1650.82 kB/gzip389.81 kB, прежний chunk warning. Настоящий Phaser программно: обычные оплаченные два корабля→группа→отказ send→расформирование→туда/обратно→новая группа→refuel участника; без подстановки игрового state, проекты/localStorage неизменны. Reset/exit/reentry чистые. Групповые команды через API, прочие действия событиями кнопок, не mouse E2E. Предыдущие статусы ниже — история.

2026-09-09: S3.13 выполнен, [интерфейс заправки](../../../reports/2026-09-09/11-refuel-ui.md). TravelPanel показывает запас/ёмкость, полный quote и refuel выбранного стоящего корабля.19 новых сценовых тестов,807/24 файла,95 сценовых; strict/build62модуля,1647.69 kB/gzip388.91 kB, warning сохранён. Браузер обычным paid→deploy→send→arrival обеих сторон, mouse refuel blue/red и inactive refusal, прочие кнопки событиями. Диагностически нехватка средств/длинное имя/pending/stale; reset/exit/reentry, storage/snapshot неизменны. Доменные правила не менялись. Исторический статус S3.12 ниже описывает прежний API-only шаг.

2026-09-09: S3.12 выполнен, [стратегическое топливо](../../../reports/2026-09-09/10-campaign-fuel.md). 55 новых доменных тестов campaignFuel.test.ts и1 сценовый; всего788/24 файла,76 сценовых, typecheck/build. JS1647.11 kB/gzip388.67 kB,62 модуля, предупреждение chunk сохранено. Браузер: обычный blue paid→deploy→три перелёта3→2→1→0→отказ→refuel API→send; без подстановки игрового state, первая отправка мышью, остальные событиями/командой. Snapshot/localStorage неизменны, reset turn1/0ships/1panel/1ESC/1canvas. Не полный mouse E2E; красная заправка и границы проверены тестами, не новым браузерным прогоном. Приёмка мирного цикла S3.11 сохранена в регрессиях, теперь после одного перелёта у каждого корабля fuel2.

S2 закрыт для канонического проектного цикла; [приёмочная сверка](../../../reports/2026-09-08/11-s2-acceptance.md). Разделение Definition/Design/Stats/State/View, общий валидатор, сохранения, испытания и защита черновика приняты. Legacy ShipComponents/IEquipment сохраняются как совместимость; топливо/AI-конструктор/службы ещё не реализованы. Изменение модулей предсказуемо меняет расчёт/отдельные атаки, не гарантирует одинаковый исход случайного боя. Прежние браузерные проверки S2 — в отчётах, в S3.1 они не повторялись.

Этап S3.39, описанный выше, завершён; следующий пункт ниже — историческая запись ранних шагов. Текущие границы мирной/военной кампаний приведены в начале этого навыка и в контракте Conquest.

### Ручной AI UI — S3.29

Историческая реализация: сейчас это **local-only helper через executeRunAiTurn**, source — CampaignRun, save2/1. Описания прямого executeAiTurn/save1/1 ниже относятся к S3.29. Автоматический red и его запрет summary заданы текущим S3.34 выше.

- CampaignPanel: campaign-ai «AI: один ход» x1050/y526, доступен только наблюдаемой активной стороне без pending. Inline confirm/cancel/Phaser ESC; до confirm нет planner/executor/IO. Pending блокирует фон. MainScene захватывает factionId/expectedTurn и source/generation; identity операции и disposed отсекают поздние/повторные/same-turn callbacks.
- Confirm вызывает executeAiTurn ровно один раз и принимает только весь успешный state одной заменой. Не вызывать scene.execute для промежуточных команд. Cancel/отказ сохраняют state/UI draft; успех закрывает панели/страницы/каталог/маршруты/черновик. Наблюдение остаётся за действовавшей стороной; нет следующего автоматического хода, переключения или запуска при entry/load/reset.
- aiSummary только в сцене, справа вместо деталей системы: выполненные команды и фактическая квитанция, не следующий forecast. Только своей стороне. Сбрасывается при выборе системы/стороны/production/ручной команде/load/reset/shutdown; budget сохраняет для сравнения. Save не сериализует summary, версии1/1 не менялись.
- campaignScene +43: pending во всех панелях, отмена/ESC/noIO, inactive/stale/same-turn/lifecycle, один executor/planner/state commit, cleanup/сохранность draft, обе стороны/late cap/дефицит/paid preset+library FIFO/groups save-load. campaignAiIntegration проверяет новую границу MainScene→executor→planner. Mouse summary с3командами175×126 заканчивается y466 до controls478; paid red summary175×110 до450. Браузерные ограничения выше и в отчёте.

### Реализованный чистый AI v1 — S3.28, подключён к UI S3.29

- Одно ручное поручение активной blue/red. Фиксированный исходный план:≤1 colonize известной свободной пригодной системы у own колонии →≤1 explore неизвестной у любой own explored →ровно1 endTurn. Минимальный ASCII ID, не localeCompare/имя/порядок массивов. Все кандидаты по исходному наблюдению; новое знание/соседство не переоцениваются в пакете.≤3 dispatch, один planner, без retry/fallback/следующей стороны.
- Реализованы отдельные planAiTurn(AiObservation,context) в campaignAiPlanner и executeAiTurn(unknown state,unknown request) в campaignAiExecutor. Request strict{factionId,expectedTurn}; observation DeepReadonly Pick SessionView galaxy/turn/activeFactionId/economyForecast: executor явно копирует только эти поля на всех уровнях и рекурсивно freeze, включая context. Planner имеет только type-imports, typed query не внешний JSON boundary. Executor проверяет полную schema→request→stale→active→forecast, затем весь внутренний план до первого dispatch (strict sessionCommandSchema,1..3,allowedkinds,rankorder,samecontext,terminalend); parsed команды отделены и frozen. Все действия только executeSessionCommand.
- Весь пакет атомарен на detached candidate: первая ошибка отбрасывает даже уже выполненные внутри разведку/колонизацию, без state/summary/лога скрытого знания. Успех только после endTurn с квитанцией и turn+1, summary{factionId,turn,commands,endTurnEconomy} без скрытых данных. SessionErrorCode плюс AI_PLAN_INVALID/AI_EXECUTION_FAILED, фиксированные безопасные сообщения. Никаких кастомных planner callbacks от caller.
- Полный state/definition/другая view/storage/каталог/глобальные счётчики планировщику запрещены. Unknown system не имеет ownerId/habitable; topology публична. Explore от explored соседа не требует own colony/ship/ресурсов. SessionView не содержит lastOrderId/lastFleetId. Парные валидные состояния с одинаковой own view должны давать равный весь план/outcome/summary, даже при разном скрытом владельце explore-цели; после успеха новое знание допустимо. Это не сетевой античит.
- Исходный forecast-error блокирует пакет; колонизация может увеличить доход и вызвать конечный gross cap — отклонить весь пакет, не пропускать колонизацию тайно. Дефицит не блокирует FIFO/arrivals. Предложенный старт1..4 даёт на начале5 казны130/65 обеим сторонам. Производство/deploy/fleet/refuel/бой/победа вне v1; существующие очереди/маршруты продолжаются обычным endTurn. createDesign/newId/installComponent зависят от часов/счётчика; не вызывать фабрики внутри будущего planner.
- Save1/1 остаётся: нет persisted controller/config/plan/summary/seed, политика не меняет механику. No IO/clock/RNG/автодействия при entry/load. Executor после всех команд проверяет final session/turn+1/strict receipt; пересчитывает ожидаемую оплату существующими calculateEndTurnEconomy/getUpkeepQuote по treasuryBeforeEnd и final own income/ships (endTurn не создаёт/удаляет размещённые ships). Сверяет квитанцию и final treasury, не следующий forecast. Summary/commands/receipt отделены от state и captured результатов.
- tests/campaignAiPlanner22, Executor85, Faults70, Integration21; общие диагностические helpers tests/fixtures/campaignAi.ts. Реальные pre/postcolonization exact/+1 caps обоих ресурсов, maxturn/IDs/fullcaps, дефицит25/100/75 и FIFO/free+group arrivals, freeze/deepcopies/contaminated-view allowlist/парные validhiddenstate, deterministic/noIO. Старт4AI-запроса→turn5/130/65each. Paid preset/library ручная подготовка31→45→sendgroups, AI end47/188/258each fuel2; checkpoint31/45/46 через codec и save/newmanager/load после смены даты/изменения+удаления временной библиотеки совпадает с непрерывной веткой.70 fault-only проверок валидируют недоверенные результаты/исключения, не подменяют настоящие схемы/команды. Матрица/детали в контракте; UI и браузерная приёмка S3.29 описаны выше.

### Ручной UI S3.26

История подключения state-only слота: **с S3.34 владелец/снимок/candidate — CampaignRun, менеджер CampaignRunSaveManager**. AI-load наблюдает blue, red paused; local-load active. Прочие capture/confirmation/lifecycle правила сохраняются.

- MainScene владеет CampaignSaveManager; создание/вход/reset без IO. campaign-save/campaign-load в CampaignPanel x475/675, y24; подтверждение встроено справа в существующую панель, без второго modal/ESC-handler. Пустой слот сохраняется сразу; занятый (включая corrupt/future/oversized) требует подтверждения. Presence через manager.load, STORAGE_READ_FAILED отменяет запрос. Manager API не менялся; его save сам не читает слот.
- PendingOperation{action,generation,source,candidate?}, identity операции+generation+source session+disposed: reset/shutdown/load инвалидируют, старые панели disposed защищают и same-turn callbacks. При pending все фоновые действия/reset/повторные операции заблокированы. Save фиксирует structuredClone до чтения; confirm пишет этот snapshot, не live state. Load сначала читает/валидирует candidate, confirm применяет тот же объект без перечитывания. Ошибка/Cancel сохраняют партию и UI draft; показывается только ошибка. ESC pending отменяет, прежний порядок панелей сохранён.
- Успех load очищает production/budget/travel/groups/pages/draft/catalog/квитанцию, наблюдает active side, выбирает первую own систему в статическом порядке или home ID без выдачи владения. Не вызывает команды/доход/расход/fuel; каталог затем читается лениво. При входе всегда новая партия, загрузка только явно; inactive observation не запрещает полный save.
- campaignScene47 новых: noIO/ошибки/overwrite/cancel/PhaserESC/pending/same-turn и lifecycle/независимый snapshot/кандидат/нет reread/первая own и fallback/кап/дефицит/черновик. Paid preset/library оба через настоящие команды UI и временную библиотеку: FIFO31 checkpoint→45→группы в пути checkpoints перед own end→47/188/258fuel2, shutdown/reentry/load без повторной оплаты. Физический ESC интегрированным браузером не подтверждён, его программный Phaser event проверен; не выдавать это за mouse E2E.

### Кодек S3.24 и репозиторий S3.25

- Корень строго format='orion-campaign',schemaVersion=1,rulesVersion=1,session=полная CampaignSession. Без часов/UUID/checksum, library/view/receipt/forecast/UI. Самостоятельные ShipDesign v2 в каждой записи, не ссылки на каталог; чужие данные в полном локальном save не являются безопасной own проекцией.
- Реализованы encodeCampaignSave(unknown)→ok/json или code/message; decodeCampaignSave(unknown)→ok/state или code/message. Decode: string/UTF-8 size→JSON→строгая форма конверта и обязательное наличие session→schemaVersion→rulesVersion→campaignSessionSchema. INVALID_SAVE/SAVE_TOO_LARGE/UNSUPPORTED_SAVE_VERSION/UNSUPPORTED_RULES_VERSION/INVALID_STATE. Никаких fallback/missing fuel/fleets default/миграций библиотеки. Четыре константы/типизированные result unions экспортированы; envelopeSchema/readSession приватны. readSession перехватывает исключения refinement, encode — stringify/size; INVALID_STATE без сырого exception/partial state.
- Byte cap5_000_000 через TextEncoder, не string.length; проверять до parse и до записи после stringify. Возможно400 полных design copies; даты datetime без max, UTF-16 лимиты имени80/id128 не означают столько UTF-8 bytes. Гарантии вместимости любого runtime-valid состояния/localStorage quota нет; oversized — явный отказ. Не менять shipDesign schema ради искусственной оценки размера. Существующий trim имён сохраняется, дополнительных нормализаций нет.
- Проверять исходник, а не приблизительное резюме: ship.id **<=** production.lastOrderId, непересечение с production; счётчики не пересчитывать по оставшимся ID. Completed/ships не сортировать. Группа допускает согласованный transit всех участников; systemId в пути — source. Колонии проверяются по владению, неизменность home-ownership/историческая достижимость не гарантируются schema. Правила FIFO/refund зависят от текущих формул → отдельная rulesVersion обязательна.
- Реализован CampaignSaveManager.STORAGE_KEY=orion_campaign_v1, optional providedStorage?:StoragePort (type-only импорт из ShipDesignManager). Конструктор без операций; globalThis.localStorage разрешается лениво внутри try на каждой операции, injected порт не обращается к global getter. load():один get→null SAVE_NOT_FOUND/исключение STORAGE_READ_FAILED/иначе decode. save(unknown):encode до доступа к storage→один set→{ok:true} только после возврата; getter/set exception STORAGE_WRITE_FAILED. Типы CampaignStorageErrorCode/Failure, LoadCampaignResult, SaveCampaignResult; ошибки короткие русские без сырых исключений. Нет чтения перед save/кеша/remove/rollback/fallback/библиотечных операций. Атомарность set или throw без изменения — требование порта, не транзакция менеджера. Подтверждение перезаписи в будущем UI; multiple tabs last-successful-writer-wins, не CAS.
- CampaignSaveManager.test.ts70: реальный кодек/все отказы/ровно5MB и+1/UTF8, ошибки getter/методов (SecurityError/QuotaExceededError/Error/строка), сохранность всех ключей и frozen state, detached snapshots/alias, два менеджера без кеша, terminal/cap/дефицит. Два оплаченных preset/saved-library цикла через команды: частичный FIFO31→save/load→completed45→deploy/group/send→save/load перед каждым own end→47/188/258 каждой,fuel2; результаты целиком равны непрерывной ветке. Никакой реальной записи localStorage в тестах, атомарность проверена на контрактном Map-порте. Браузерный smoke использует тот же вид временного порта, не доказывает реальную квоту/persistence.
- Load ничего не начисляет/не продвигает/не заправляет; допустимые terminal/cap/дефицит сохраняются. Реализованный UI S3.26 использует detached candidate/confirmation и lifecycle выше. Квитанция не восстанавливается. Подробная матрица регрессий/браузера и границы приёмки в контракте.
- campaignSave.test.ts299: реальные envelope/cross-state/лимиты/Unicode/trim/deepcopies, exact5MB/+1 encode с длинной допустимой fractional datetime и decode whitespace;200ships+200production+40groups отдельно диагностически. Nonfinite encode и буквальный JSON1e400 reject; два fault-mock теста покрывают только exception-ветви, не подменяют реальную проверку. Spy подтверждает отсутствие parse на oversized и обращений к часам/storage/каталогу/командам. Paid preset/library обеих сторон через реальные команды: turn29→два заказа→FIFO45→deploy/group/send→round-trip перед own end→47/188/258 каждой. Ветви restored/uninterrupted совпадают целиком/квитанциями, fuel2; библиотечный snapshot выдерживает изменение и удаление временной библиотеки. Это не UI/save→reload→load приёмка.

### Приёмочные контракты S3.22

- `expectBudgetOracle` в campaignScene.test.ts использует заданные сценарием число кораблей/колоний и независимую арифметику, не production/upkeep calculator. Сравнивает own view и поля BudgetPanel, квитанцию завершённого хода и следующий прогноз; inactive preview не разрешает повторный endTurn.
- Расширять существующий оплаченный цикл, не дублировать его и не подставлять казну/корабли. Открытие бюджета сбрасывает production/routes: helper сохраняет только productionOpen, после смены стороны восстанавливает оболочку production; прежний side switch сам сбрасывает вложенные страницы. Контрольные turn29/45/47/55/57, по6 платежей2 у каждой стороны, snapshots/FIFO/fuel/storage/старые callbacks сохраняются.
- Диагностические сценарии явно отделены от оплаченных:100own+3enemy, два заказа FIFO, free/group transit; платёж25/100 и следующий20/100 без накопления долга. Gross+1 каждого ресурса отклоняет весь ход; refuel стоящего четвёртого корабля за15/6 возвращает допустимость расчёта. Успешная квитанция сохраняется даже при ошибке следующего forecast. Границы max turn/точного cap остаются в прежних регрессиях.

## Бюджетный UI S3.21 — текущий контракт

- [BudgetPanel](../../../src/ui/BudgetPanel.ts) получает только CampaignSessionView, не полную сессию; отображает treasury/income и готовый economyForecast без пересчёта по ships/тарифу. CampaignPanel владеет destroy отдельной дочерней панели campaign-budget-panel. Кнопка campaign-budget x440/y114 переключает левую область вместо карты/производства, не загружая каталог.
- Поля budget-title/context/treasury/income/ships/due/paid/shortfall/after/rule/note. Активная сторона — прогноз текущего хода; неактивная — явно условный собственный прогноз, не право команды. RESOURCE_LIMIT/TURN_LIMIT в budget-error вместо всех чисел результата; текущая казна и валовой доход остаются. Старые success поля уничтожаются, не показывать нули вместо ошибки.
- MainScene хранит только budgetOpen: toggle закрывает production и resetTravel (включая draft/страницы групп), сохраняет последнее сообщение команды для сравнения квитанции с прогнозом. Production/выбор системы закрывают бюджет; side switch оставляет открытым, но очищает сообщение как раньше. EndTurn и отказы обновляют открытый бюджет. Pending блокирует переключатель, старые callbacks инертны; ESC pending→budget→map→menu. Reset/shutdown закрывают, каскад destroy; reentry1panel/1ESC.
- Числа не смешивать: при100ships/казне5/доходе20 квитанция paid25/short75, новый forecast paid20/short80. Обе суммы одновременно проверены скриншотом. Caption/after line max443/531px, resource error679×42px, terminal642px в750px области. Browser paid обеих сторон forecast114/139→receipt1/1→nextforecast133/149 на21; storage неизменен. Диагностические state восстановлены/удалены, reset/exit чистые. Physical ESC не проверялся; только Phaser event.
- tests/campaignScene.test.ts +36: projection verbatim (synthetic view отдельно), приватность/selectedenemy/unknown,0/2/100ships, receiptvsforecast, реальные команды deploy/refuel/colonize/group/transit, cap/turnerror/удаление staleполей, pending/oldcallbacks/exclusivity/ESC/reset/reentry. Исходные150 сценовых и доменные контракты сохранены. Первый прогон поймал только регистр статической подписи «Группы» против ожидаемого «груп», правило уточнено без изменения механики.

## Содержание S3.20 — текущий контракт

- [campaignUpkeep](../../../src/domain/campaignUpkeep.ts): UPKEEP_CREDITS_PER_SHIP=1, getUpkeepQuote(unknown ships,unknown faction) проверяет campaignShipsSchema/factionIdSchema, считает own размещённые ships ровно один раз. Любой корпус/группа/transit/fuel равны; deploy до endTurn учитывается сразу, orders/completed нет. Нет цены в ShipDesign или сохранённого upkeep/debt/receipt.
- calculateEndTurnEconomy принимает уже проверенные Treasury/income/UpkeepQuote; проверяет валовой A=T+I через treasurySchema до списания P=min(A.credits,U). Возвращает ok+income/upkeep/treasuryAfter или RESOURCE_LIMIT, без мутации/alias. Это typed calculation, не дополнительный unknown boundary. Session economyFor проверяет MAX_TURN и вызывается командой/проекцией.
- Сохранён state→command→stale→active→MAX_TURN→gross cap. D=U−P не ошибка/долг/потеря; FIFO/arrival/turn продвигаются атомарно. Расход не спасает переполнение, предварительное резервирование не добавлено. Мягкий дефицит позволяет держать большой флот без потерь — явное ограничение, не баланс/банкротство.
- Только успешный endTurn добавляет неперсистентный endTurnEconomy{factionId,turn:завершённый,income,upkeep{shipCount,dueCredits,paidCredits,shortfallCredits},treasuryAfter}; остальные успехи без поля, отказы без state/receipt. SessionResult сохраняет ok/state, receipt optional для типизированного сужения. MainScene использует эту квитанцию для сообщения, не прогноз нового state.
- Обязательный own economyForecast: ok+income/upkeep/treasuryAfter либо TURN_LIMIT/RESOURCE_LIMIT; inactive сторона видит гипотетический прогноз без права команды. income остаётся валовым, все объекты независимы, чужая казна/число ships/дефицит не раскрываются. С S3.21 подключён бюджетный UI выше.
- Valid state S3.18 структурно совместим, следующий endTurn уже платит; нет ретродолга/миграции/save. Два ships платят по2: blue45/47/49/51/53/55 и red46/48/50/52/54/56. Оба реальных preset/library тестовых цикла теперь47=188/258,55=230/286,57=248/296; старые260/296 — история. Не путать начало окна57 с завершением57. Однокорабельный цикл turn21=114/139.
- [campaignUpkeep.test](../../../tests/campaignUpkeep.test.ts):72 регрессии quote/invalid/frozen/лимитов/дефицита/FIFO/free+group arrival/strict/приватности/совместимости/независимости. Прежние147 сценовых сохранены с точными новыми суммами и oracle платежа; +3 квитанции0/2/100ships, receipt25 отличается от следующего forecast20. Браузер отдельно подтвердил реальные кнопочные события и диагностический дефицит; не полный mouse E2E/повтор группового цикла в браузере. Физический ESC остаётся вне этой проверки.

## Приёмка группового мирного цикла S3.18

- Два it.each preset/library в campaignScene.test.ts используют настоящий каталог/ShipDesignManager/session API, spies наблюдают без mock return. Только fake Phaser и временный StoragePort, никаких записей campaign/turn/treasuries/ships. Проверять hullId проекта, не legacy hull.size. После смены стороны выбрать свою колонию перед открытием панели.
- Накопление по20/10 до380/190 на turn29 → два fighter185/11 каждой стороне → FIFO completed1/3/2/4, без переноса прогресса во второй заказ → turn45 казны170/248. Deploy/create и их завершающие ходы → turn47, groups1[1,2]/2[3,4]. Четыре перехода каждой группы (3-й оставляет0/0, перед4-м два refuel по15/6), два атомарных отказа при0/0 и3/0. Turn55 дома fuel2, казны240/286; после disband/двух endTurn turn57 казны260/296,groups{lastFleetId2,items[]},ships1/2sol и3/4vega. Числа фиксируют предварительные коэффициенты, не баланс.
- Каждый command проверяет input immutability/result identity/expectedTurn, отсутствие изменений чужой проекции кроме публичного turn/active, snapshot через FIFO/deploy/group/transit/refuel/disband, отсутствие storage writes; отдельный oracle endTurn для FIFO/групп/ships/дохода. Old callbacks инертны, каталоги не перечитываются на маршрутах. После disband проверена доступность single send, но пятый перелёт не исполнен.
- Браузерная приёмка событий кнопок отдельно подтвердила оба источника и обе стороны до того же turn57. Для library настоящий repository сохранил fighter во временный port; подмена global storage ограничена синхронной подготовкой каталога и снята в finally. Реальный localStorage сохранён. Нет игровых инъекций/game.step/mouse E2E. Keyboard down/up Escape не отменил pending в видимой вкладке; программный keydown-ESC работает, причина доставки физического ввода не установлена, не считать исправлением/успешным E2E.

## Интерфейс групповых маршрутов S3.17 — текущий контракт

- Своя колония → Производство → Группы → Маршруты (fleet-travel x650,y216). FleetPanel владеет FleetTravelPanel/destroy; вместо состава показывается отдельный экран, не перегружать прежнюю панель. Кнопка «← Группы» возвращает к составу. production-travel остаётся одиночными перелётами/заправкой.
- Только SessionView: верх — isFleetAtColony выбранного source, fleet-travel-prev/next и current. Цели — explored own соседи по projected lanes, destination-prev/next, send. Минимальный бак/число пустых участников вычисляются из view, расход1 каждого и own endTurn явно подписаны. Empty group/target/pending disabled; inactive/empty fuel дают настоящий доменный отказ, UI не списывает и не предсказывает успех.
- Низ — все own группы с getFleetTransit независимо от выбранного source, transit-prev/next, ID/число участников/source→target/1 свой ход; totals20/100 включают travelling. После arrival список маршрутов исчезает, группа появляется в новой колонии с остатком fuel; локальные controls не возникают в пути. Поля/маршрут группы не дублируются. Названия систем display-only нормализуются/сокращаются по text.width, цель400px, остальные строки745px, заголовки590px.
- MainScene: fleetTravelOpen/fleetDestinationIndex/fleetTransitPage плюс общий fleetPage. Render ограничивает group/transit pages; send успех сбрасывает destination/member page и выбирает новый transit по ID. Смена выбранной группы сбрасывает цель. Только ok принимает state. Panel capture fleet.id/destination.id, scene capture side/system/expectedTurn, старые callbacks после redraw инертны.
- Toggle routes очищает черновик membership, сохраняет выбранную группу, сбрасывает destination/transit. resetFleets вызывает resetFleetTravel; смена стороны/колонии/карты/travel/reset/shutdown очищает всё. Pending блокирует controls, отмена сохраняет выбранную группу/цель. ESC сначала pending, затем routes→groups→queue→map→menu. Каскад destroy освобождает вложенную панель; 1panel/1ESC при reentry.
- tests/campaignScene.test.ts +17: captured second group/target/одно списание/snapshot, pages/all trips/arrival, обе стороны/privacy, empty/no-target, каждый empty member/refuel, stale/missing/moving/lost-target/moved-source, overflow endTurn, pending/old/ESC/reset/reentry,20groups/100ships/maxID. Подготовка этих локальных тестов диагностическая, Phaser fake; обычный оплаченный UI цикл отдельно повторён браузером. Первое падение — неверное имя MAX_RESOURCE в тесте, исправлено без изменения модели.

## Групповой перелёт S3.16 — текущий контракт

- sendFleet строго kind/factionId/expectedTurn/systemId/fleetId/destinationId. Порядок state→command→stale→active→own source→свой ID именно в source (FLEET_NOT_FOUND)→не в пути (FLEET_IN_TRANSIT)→own target→adjacency→fuel каждого≥1 (INSUFFICIENT_FUEL). Только после всех проверок каждому fuel−1 и отдельный ship.transit{destinationId,remainingTurns:1}. Казна/turn/группа/ID/проект не меняются. Нулевой остаток валиден; ёмкость/цена топлива прежние, общего бака нет.
- Единственный persisted маршрут в ship.transit, на CampaignFleet нового transit/status нет. Сессия требует одинаковые factionId/systemId всех участников и либо отсутствие transit у всех, либо одинаковые destinationId/remainingTurns у всех. Каждый endpoint свой/смежный по существующей ship-схеме. Частичный вылет/прибытие, разные валидные маршруты, потеря ownership/member — INVALID_STATE. systemId группы и ships в пути означает источник, не присутствие.
- getFleetTransit(fleet,ships) выдаёт detached маршрут первого участника; isFleetAtColony исключает группу в пути из обоих endpoints. Только проверенный state/own view, не самостоятельные unknown-входы: согласованность гарантирует session boundary. Общий лимит20 групп/100ships включает путешествующих. Проекция по-прежнему own fleets+ships, без второго route/counter/чужих данных.
- Успешный own endTurn после проверки ресурса/turn обновляет fleet.systemId по прежнему маршруту, затем advanceShipTravel всех own members/free ships, атомарно с доходом/FIFO. Чужой ход не двигает группу; отказ не меняет ни group, ни ships, не возвращает топливо уже успешного send. Membership/порядок/ID сохраняются, автозаправки нет. MAX_TURN допускает отправку, но блокирует arrival; MAX_ORDER_ID/MAX_FLEET_ID не блокируют send.
- Disband в пути получает FLEET_IN_TRANSIT до удаления; повтор send/redirect тоже. Single send/refuel/create с участником в пути — прежний SHIP_IN_TRANSIT; stationary member refuel разрешён, single send требует disband. После arrival группа расформировывается/летит обратно только из новой колонии и в свою очередь. Нет отмены/изменения состава в пути.
- Старые валидные стационарные S3.15 state совместимы без новых обязательных полей/default/миграции. Без fleets/ships/fuel по-прежнему INVALID_STATE; это не save-формат. FleetPanel и scene pages используют isFleetAtColony: группа в пути не получает местные controls, общий count учитывает её. TravelPanel показывает участников как отдельные transit; S3.17 добавляет отдельный групповой UI выше, generic command callback карты не расширен.
- tests/campaignFleetTravel.test.ts66: atomic fuel/arrival/refusals, обе стороны/направления/несколько групп/free ships, schemas/partial/divergent routes, own/stale/active, caps/frozen/replay/privacy/paid цикл. S3.16 добавил3 scene tests: source/target hidden→arrival, stale disband in transit, clamp/reset. Старые membership/UI регрессии сохранены.

## Интерфейс групп S3.15

- В своей колонии Производство → production-fleets (x350,y216) открывает FleetPanel вместо очереди/TravelPanel; повтор — очередь. production-travel переключает на перелёты, группы закрываются. Заголовок производства ограничен290px, не перекрывает новые controls. S3.15 — подпись версии CampaignPanel; группового движения нет.
- FleetPanel получает только SessionView, source и UI-state/callbacks. Верх — собственные свободные стоящие ships этой колонии (isShipAtColony && !isShipInFleet), одна запись/страница fleet-candidate-prev/next, fleet-select добавляет/убирает ID. Выбор между страницами сохраняется, показывает выбранность/топливо и count0..10; fleet-clear очищает draft, fleet-create доступен при2+. На10 нельзя добавить11-й, убрать выбранный можно. Лимит20/ID/inactive остаются доменными отказами по доступной кнопке, не дублируются в UI.
- Низ — группы выбранной колонии fleet-prev/next, fleet-current с ID/числом участников, fleet-disband немедленно расформировывает без дополнительного подтверждения; это бесплатно и оставляет корабли. fleet-member-prev/next показывает каждого участника по ID/имени/топливу, не редактирует состав. Общий счётчик только своих групп/20. Заправка — прежняя TravelPanel; её travel-limit для участника указывает группу и вкладку расформирования.
- Имена display-only нормализуются/сокращаются по реальной text.width: candidate745px, member590px, current540px; кнопки не перекрываются. Показаны правила бесплатности/без хода и отсутствие group travel/member editing. Нет чужих групп/кораблей/глобального счётчика в проекции и нет обращения к каталогу при навигации групп.
- MainScene хранит fleetsOpen/fleetShipIds/fleetCandidatePage/fleetPage/fleetMemberPage. Render удаляет невалидные для выбора ID и ограничивает страницы; кнопка create замыкает независимый показанный массив, disband показанный ID, сцена показанные factionId/systemId/expectedTurn. Поздний callback не подставляет текущую выборку. Только ok меняет сессию; create очищает draft/выбирает последнюю новую группу, disband сбрасывает member page, успешный endTurn очищает draft. Отказ сохраняет ещё допустимый выбор.
- Смена стороны/колонии/карты/travel, закрытие групп/reset/shutdown очищают draft и страницы (resetTravel также вызывает resetFleets). Pending блокирует все controls, отмена сохраняет draft; disposed после redraw делает старые callbacks инертными. ESC: pending cancel → группы в очередь → очередь на карту → запрос меню. Панели уничтожаются каскадно; одна панель/ESC после reentry.
- 29 регрессий campaignScene.test.ts: empty/2..10/clear/deselect, ordered payload/однократность, обе стороны/колонии/приватность, group/member pages/clamp, missing/moved/transit/grouped/stale/inactive/caps, send/refuel/disband, pending/old callbacks/reset/cleanup/длинные имена. Fake Phaser не hit testing; настоящие mouse/диагностические проверки в отчёте.

## Стационарные группы S3.14

- Session.fleets обязательно: {lastFleetId:0,items:[]} в новой партии; запись CampaignFleet{id,factionId,systemId,shipIds}. Только ссылки на2–10 уникальных ships, без design/fuel/runtime копий и без fleetId на корабле. До20 групп на сторону/40 вместе; прежний лимит100 ships включает участников. ID групп1..1e9, отдельная от production последовательность, items строго возрастают; после disband ID не переиспользуется. Порядок shipIds сохраняется как в команде.
- Сессия требует одну свою колонию для группы и каждого участника: тот же владелец/systemId, ship существует, нет transit. Один ship максимум в одной группе. Незавершённый/готовый/чужой/исчезнувший ship или иная колония недопустимы. Schemas strict, лишние поля не игнорируются. Старые сессии без fleets INVALID_STATE, даже пустые; default/миграции/save нет, после HMR новая партия.
- createFleet принимает только kind/factionId/expectedTurn/systemId/shipIds; disbandFleet — вместо shipIds fleetId. Общие state→command→stale→active, затем own colony. Create проверяет каждого участника по входному порядку: SHIP_NOT_FOUND→SHIP_IN_TRANSIT→SHIP_IN_FLEET; затем FLEET_LIMIT→FLEET_ID_LIMIT. Disband требует собственный ID именно в указанной колонии, иначе FLEET_NOT_FOUND. До всех проверок ничего не записывается. Бесплатны, не меняют turn/казны/production/ships; disband оставляет счётчик. MAX_TURN/MAX_ORDER_ID не блокируют операции, MAX_FLEET_ID блокирует только create.
- Одиночный send участника после own/source/transit проверок, но до target/adjacency/fuel, получает SHIP_IN_FLEET; сначала disband. Refuel участника разрешён по прежним ценам/проверкам, membership не меняется. EndTurn не перемещает/расформировывает группы; свободные ships продолжают летать. Нет group transit/общего бака/редактирования состава/тактического флота.
- SessionView.fleets — только свои глубоко независимые записи и массивы shipIds, без lastFleetId. Пропуски собственных ID не multiplayer security. MainScene имеет сообщения двух новых команд; S3.15 подключает кнопки/списки групп (выше), прежний travel показывает всех ships и refuel/отказ send. Generic callback карты не расширять без payload.
- Регрессии: схемы/несогласованность state, оба владельца/колонии, caps2/10/20/40/100/ID/turn, frozen/replay/deep copies/privacy, оплата двух проектов FIFO→deploy→group→disband; сцена с fake Phaser проверяет send/refuel/reset при диагностическом membership. Браузер отдельно описан в отчёте.

## Интерфейс заправки S3.13

- TravelPanel получает только SessionView; fuel/ёмкость отдельной строкой travel-fuel (y336), getRefuelQuote(selected.fuel) в travel-refuel-quote (y364,max570px), travel-refuel(x650,y356). Строка ship остаётся y306/max745, длинное имя не скрывает топливо/цену. Цель/send перенесены на y410/401, правило449, transit title490/list530/route563, count598/limit628. Списки остаются по одной записи, схема панели прежняя.
- TravelPanelActions.refuel(shipId) замыкает показанный ID; MainScene добавляет показанные factionId/systemId/expectedTurn. Нет передачи quote/fuel/amount. Результат принимается только ok, казна и бак перерисовываются; позиция страницы/выбранная цель остаются, каталог не перечитывается. Новое состояние не дублируется в UI.
- Полный бак/нет стоящего корабля/pending отключают refuel. Нет соседней цели не мешает заправке. Нехватка ресурсов/неактивная сторона остаются кликабельны для доменного сообщения; изменившиеся fuel/ID/позиция/transit/turn отклоняются моделью. Старые callbacks инертны после любого redraw через существующий disposed. Transit не получает кнопку; после arrival новый fuel виден в целевой колонии.
- tests/campaignScene.test.ts: цены0/1/2/3, captured payload/одно списание, snapshot/без чтения каталога, обе стороны/приватность, недостаток каждого ресурса, empty/in-transit/no-target, stale/moved/vanished/full, страницы/long names, pending/ESC/reset/exit/reentry. Fake Phaser не hit testing; реальные browser clicks описаны в отчёте. Правила S3.12/ShipDesign/библиотека не менялись.

## Стратегическое топливо S3.12

- campaignShips.ts: обязательный fuel — целое0..3, CAMPAIGN_FUEL_CAPACITY3, TRAVEL_FUEL_COST1; одинаково для всех flight-проектов, не масса/батарея/груз/скорость. Capacity не хранится в ship/design. Deploy добавляет полный бак3 без дополнительной оплаты (начальный комплект постройки), ID/snapshot прежние. Production-записи топлива не имеют.
- sendShip после прежних own/location/transit/destination/adjacency проверяет топливо; INSUFFICIENT_FUEL при0. На успехе fuel−1 и transit атомарно, без списания казны/смены turn. Последняя единица допускает вылет с fuel0; own endTurn только прибывает, никогда не расходует/возвращает/пополняет топливо. Отказ endTurn не возвращает ранее потраченное отдельной успешной командой.
- getRefuelQuote(fuel) — strict query, полное пополнение3−fuel по5credits/2minerals за единицу, независимый объект. refuelShip принимает только kind/factionId/expectedTurn/systemId/shipId; state/command→stale→active→own colony→свой ID именно там→не transit→FUEL_FULL→достаточность обоих ресурсов→одновременное списание и fuel3. Нет частичной/автоматической заправки, нового ID или turn. Недостаток — INSUFFICIENT_RESOURCES. Цена/amount/fuel/capacity от caller запрещены. MAX_TURN/MAX_ORDER_ID/100ships не блокируют refuel; MAX_TURN по-прежнему блокирует arrival.
- SessionView содержит только own fuel в detached ships; в пути fuel тоже обязателен, ноль валиден. Старые записи с ships без fuel теперь INVALID_STATE, без default/автомиграции; пустая новая партия совместима, ShipDesign v2/library не меняются. После HMR начать новую партию.
- S3.13 подключает запас/цену/refuel controls (выше); пустой бак продолжает показывать доменный отказ через send. MainScene имеет отдельное сообщение refuel, generic callback карты не расширять.
- tests/campaignFuel.test.ts55: фиксированные цены/разные корпуса, schemas/compatibility, обе стороны, точная/недостаточная оплата, own/active/stale/transit/empty/full, caps/frozen/replay/snapshot/privacy и no-auto-refuel. Старые фикстуры получили fuel, их прежние инварианты сохранены. Числа предварительные, не проверенный баланс партии.

## Приёмочный сценарий S3.11

- campaignScene.test.ts: два варианта preset/library, каждый с настоящими ProductionCatalog, ShipDesignManager и session API. Fake Phaser и временный global localStorage-port — только границы среды; стартовое состояние/казны/владение/заказы/ships не подменяются. Глобальный stub снимается в finally, записи storage запрещены проверкой.
- Обе стороны explore/colonize свою соседнюю колонию, получают одинаковый отказ покупки185/11 на старте100/50, затем обычными endTurn накапливают200/100 к turn11. Blue оплачивает ID1 в sol, red ID2 в vega; по4 собственных шага дают completed к turn19. Refresh не меняет оплаченные snapshot; чужой endTurn не двигает очередь.
- Deploy→send каждой стороны сохраняют номер хода/казны/ID/проект; до прибытия цель пуста, собственный endTurn переносит туда ровно один корабль. Старый callback инертен, попытка обратного send неактивной стороной отклоняется. На turn21 по одному own ship, lastOrderId2, пустые orders/completed, казны115 credits/139 minerals. Это проверка текущих предварительных коэффициентов, не баланс или законченная партия.
- Принят только уже реализованный мирный цикл; S3 требует ещё угрозу/технологии/бой/победу. Браузер не заменять fake-тестами; конкретные проверки/ограничения в отчёте.

## Интерфейс перелётов S3.10

- В своей колонии Производство → production-travel открывает отдельную TravelPanel вместо очереди, не поверх неё. Дочерняя панель принадлежит ProductionPanel; destroy цепочки делает старые callbacks инертными. Только SessionView, собственные ships и projected lanes, без full state/definition/storage.
- Верхний список стационарных ships выбранной колонии: travel-ships-prev/next, travel-ship. Цели — только explored own соседи по lanes: travel-destination-prev/next. travel-send замыкает показанные ship.id/destination.id; MainScene добавляет показанные factionId/systemId/expectedTurn. Нет корабля/цели — disabled; неактивная сторона/сменившееся состояние дают доменные отказы. Новый клик после redraw может отправить следующий корабль, старый callback не может.
- Нижний список travel-transit-prev/next показывает ВСЕ собственные transit, не только выбранного источника: ID/имя, source→destination,1 свой ход. Повторной отправки transit нет. MainScene ограничивает страницы кораблей/маршрутов; успешная отправка выбирает новый маршрут, исчезновение всех маршрутов после endTurn возвращает страницу0. Имена сокращены реальной text.width до745 px, цель400 px, snapshot неизменен.
- travelOpen/destinationIndex/transitPage принадлежат сцене; shipsPage общий со списком размещённых. Выбор другого корабля сбрасывает цель. Смена стороны/колонии/карты, reset/shutdown очищают travel state; каталог повторно не читается. Toggle возврата к производству сбрасывает цель/маршрут. Pending блокирует controls; ESC: отмена pending → перелёты в производство → производство на карту → подтверждение меню.
- 22 новых регрессии в campaignScene.test.ts проверяют captured payload, обе стороны/направления, страницы/цели, no-target/no-ship, ошибки/stale/ownership/overflow, приватность, длинные имена, pending/reset/cleanup. Fake Phaser не hit testing; браузерные результаты в отчёте S3.10. Модель S3.9/стоимость/топливо не менялись.

## Ограниченный перелёт S3.9

- CampaignShip содержит id/factionId/systemId/design/fuel и optional transit{destinationId,remainingTurns:1}. Нет transit — стоит в systemId; есть — systemId означает исходную колонию, не физическое присутствие. Не добавлять второй status/sourceId. Прибытие меняет systemId на destinationId и удаляет transit; ID/flight-snapshot/порядок/число ships неизменны.
- areSystemsAdjacent из campaign.ts переиспользует двусторонние lanes. Ship schema требует прямой переход в другую систему; session проверяет собственные колонии на обоих концах. Потеря любого endpoint делает state недопустимым; захвата ещё нет. Общий предел100 включает transit.
- sendShip строго kind/factionId/expectedTurn/systemId/shipId/destinationId. После schema/turn/active: own source → собственный ID в source → не transit → own target → adjacency → fuel. SHIP_NOT_FOUND/SHIP_IN_TRANSIT/INVALID_ROUTE; чужая/нейтральная цель NOT_OWN_COLONY до проверки маршрута. Нельзя отправить completed или перенаправить transit. Казна/turn/ID не меняются, fuel−1 с S3.12; MAX_ORDER_ID и MAX_TURN не блокируют саму отправку.
- Успешный свой endTurn завершает все собственные transit, включая отправленные в этом окне действий; чужой не продвигает их. Отказ ресурса/MAX_TURN не начисляет доход, не продвигает производство и не меняет перелёты. advanceShipTravel валидирует/копирует список, но ownership/turn — ответственность session, не отдельный публичный обход правил.
- SessionView выдаёт только свои независимые ships/transit, даже после разведки чужих endpoints. В UI использовать isShipAtColony, а не один ship.systemId===colony; общий счётчик остаётся по всем своим ships. В S3.9 нет controls/списка маршрутов: лишь фильтрация существующих страниц, отдельное сообщение sendShip и честные подписи границ.
- Transit остаётся optional, но fuel обязателен с S3.12 (совместимость выше). Сессии без ships по-прежнему INVALID_STATE; версия save/миграция не добавлены. Нет тактической скорости/батареи, маршрутов через несколько систем, отмены перелёта, боевого runtime. tests/campaignTravel.test.ts покрывает схемы, own/active/stale, обе стороны/направления, atomic endTurn, caps, frozen/replay, snapshot/privacy и производство/колонизацию.

## Интерфейс размещения S3.8

- Нижняя часть ProductionPanel переключается production-toggle-ships между готовыми и размещёнными в выбранной своей колонии. Готовые: production-deploy, страницы production-completed-prev/next; размещённые: production-ship, страницы production-ships-prev/next. Обе страницы по одной записи, ID/имя. Счётчики колонии отдельно от общего own ships/100, чужие записи не передаются.
- Deploy замыкает показанный record.id, MainScene замыкает factionId/systemId/expectedTurn и вызывает session-команду. Нет completed — disabled; неактивная сторона/SHIP_LIMIT остаются доменными отказами по доступной кнопке. Повтор старого callback после redraw инертен, новое нажатие может разместить следующую запись.
- MainScene хранит showShips/shipsPage отдельно от completedPage; render ограничивает обе страницы текущими списками, после deploy готовые остаются открыты, shipsPage указывает новый корабль. Выбор колонии/стороны сбрасывает страницы/режим; reset/shutdown очищают их. Переключение режима не меняет игру/каталог.
- Pending блокирует deploy/toggle/страницы; ESC сначала отменяет pending, иначе закрывает всё производство на карту. Destroy родителя освобождает дочернюю панель и callbacks. Длинный completed имеет570 px до кнопки, ship745 px; реальный text.width+многоточие без изменения snapshot. Счётчик лимита в начале подсказки не теряется при обрезке.
- UI явно говорит: размещение бесплатно, в этой колонии, без смены хода. S3.10 добавляет кнопку «Перелёты» над очередью; боя нет. Библиотека и зависимости не менялись. Сценовые тесты с fake Phaser не являются hit testing.

## Стратегическое размещение S3.7

- Session.ships обязателен, старт[]; CampaignShip{id,factionId,systemId,design,fuel,transit?} без HP/энергии/боезапаса/груза/скорости/runtime. Общий flightDesignSchema из production, гражданский без оружия допустим. При размещении экземпляр стационарный с fuel3, не флот/тактический ShipState; последующий transit описан выше.
- deployProduction строгие factionId/expectedTurn/systemId/orderId. Общие schema/turn/active проверки, затем своя колония, собственный completed именно там, затем лимит100 ships на сторону. Новые COMPLETED_NOT_FOUND/SHIP_LIMIT. До успешного переноса ничего не удалять; казны/turn/галактика/pending/чужие записи неизменны.
- ID наследуется от заказа, дополнительного счётчика/sourceOrderId нет. ships уникальны между собой и не пересекаются с orders/completed, ≤production.lastOrderId. Размещение не меняет счётчик и возможно на его пределе/при MAX_TURN (только активной стороне). Повтор на новом state — COMPLETED_NOT_FOUND; старый expectedTurn — STALE_TURN. Это не network authority/dedup.
- До100 ships на сторону отдельно от100 pending+completed. Перенос освобождает production-место; при SHIP_LIMIT completed остаётся. Порядок ships — размещения, не возрастание ID; разные completed разрешено размещать в любом порядке. Удаления кораблей пока нет.
- Session проверяет own colony для стационарных ships, с S3.9 для обоих концов transit. Вся вложенная структура копируется Zod на session boundary; query выдаёт только свои ships и не раскрывает чужие даже после разведки. ID gaps не multiplayer-защита.
- Старые runtime-сессии без ships INVALID_STATE, миграции/save нет. После HMR начать новую партию. S3.8 вызывает deployProduction отдельным callback с orderId и показывает свои ships; generic command панели не расширять до union без payload.

## Интерфейс производства S3.6

- campaign-production переключает левую карту на ProductionPanel. Только своя выбранная колония имеет controls; чужие/неизвестные очереди не передаются. Для выбора другой системы вернуться на карту. Наблюдение не меняет active; доступная кнопка неактивной стороны показывает доменный отказ.
- Каталог лениво читается при открытии и явно по production-refresh, не каждый render. Семь общих пресетов + сохранённые проекты, индексный выбор; общая локальная библиотека не фракционные технологии. load не пишет/не чинит storage; при отказе явное сообщение и пресеты. Неполный draft имеет причину и disabled enqueue. Refresh сбрасывает выбор, не меняет оплаченный snapshot.
- MainScene захватывает expectedTurn/factionId/systemId и отдельную копию выбранного design; cancel получает orderId. disposed у обеих панелей блокирует старые callbacks после любого redraw/reset/выхода, даже в том же ходу. Не заменять payload на generic kind.
- Показаны цена/срок, до3 своих заказов выбранной колонии, выполненные/оставшиеся ходы, сумма возврата на кнопке немедленной отмены. completed по одной записи на страницу; S3.8 добавляет их размещение и просмотр ships. Длинные имена нормализуются только для показа и сокращаются с многоточием по фактической text.width; wordWrap+maxLines скрывал имя после ID, не возвращать эту комбинацию. Полный проект в команде неизменен.
- Pending блокирует также вкладку/выбор/refresh/заказ/отмену/пагинацию. ESC отменяет pending, иначе сначала закрывает производство, затем запрашивает menu. Reset/shutdown очищают каталог/выбор/страницу/дочернюю панель. Сцена остаётся единственным владельцем сессии; библиотека и кампания не сохраняются действиями производства.

## Производство S3.5

- production{lastOrderId,orders,completed} обязательно, старые runtime-сессии без него INVALID_STATE, save/migration нет. После HMR старой схемы начать новую партию. ID глобальный для партии1..1e9 без часов/RNG, не переиспользуется после отмены; cap блокирует enqueue, но не cancel/endTurn.
- Заказ{id,factionId,systemId,design,remainingTurns}, готовый тот же без remainingTurns. Независимый schemaVersion2 flight-проект; validateDesign/calculateShipStats переиспользуются, цена/статы не сериализуются. Готовый — запись, не DesignedShip/флот/боевое состояние. Изменение формул потребует будущего versioning; live refit не меняет snapshot.
- Quote: credits=ceil(stats.cost/100), minerals=ceil(stats.mass/10), turns=max(1,ceil(credits/50)); полный prepay. Отмена только queued своего ID в своей колонии: floor(cost*remaining/total) каждого ресурса, overflow отменяет всё. Доход/старт прежние10/5 и100/50. Нет содержания/развёртывания, баланс предварительный.
- До3 pending на колонию, до100 pending+completed на сторону (резервирует готовность, без переполнения при finish). Pending ID строго возрастают; IDs уникальны между списками и ≤lastOrderId; remaining1..quote.turns, waiting за head не имеют прогресса. Сессия проверяет owner колонии для всех записей, захвата нет. S3.7 удаляет completed при успешном размещении в ships; UI команды подключён S3.8.
- Только первый queued каждой своей колонии прогрессирует на own endTurn; новая колония и новый заказ могут сразу получить шаг, spillover нет. Доход/turn проверяются до прогресса, отказ откатывает всю команду. MAX_TURN блокирует только endTurn, остальные команды по прежним правилам. advanceProduction — чистый detached helper, caller сессии уже проверил turn/owner.
- enqueueProduction поля factionId/expectedTurn/systemId/design, cancelProduction вместо design содержит orderId. Доп. ошибки NOT_OWN_COLONY/INVALID_DESIGN/INSUFFICIENT_RESOURCES/QUEUE_FULL/PRODUCTION_LIMIT/ORDER_NOT_FOUND/ORDER_ID_LIMIT. INVALID_DESIGN для structurally-valid не-flight, malformed→INVALID_COMMAND. cost/refund/progress лишние поля запрещены.
- View production только свои orders/completed без global counter; nested detached. Это не multiplayer security, собственные глобальные ID могут иметь пропуски. Повтор enqueue того же дизайна в одном ходу — новый оплаченный заказ, не network dedup. Повтор cancel исчезнувшего ID отказывает; stale endTurn не платит/не завершает второй раз.
- Общий command callback CampaignPanel остаётся explore/colonize/endTurn (явный union); производство подключено отдельными payload-callbacks в S3.6.

## Пошаговая сессия S3.3

- campaignSession.ts хранит одну galaxy (CampaignState), turn и казны blue/red. Нечётный turn — blue, чётный — red, отдельного mutable activeFactionId нет. Один turn — окно действий стороны, не полный раунд. Старт turn1, каждой стороне 100 credits/50 minerals без дополнительного дохода.
- Доход каждой текущей своей колонии 10/5 при собственном endTurn, включая основанную в этом ходу; чужие/нейтральные даже разведанные не учитываются. Ноль колоний = ноль дохода, не поражение. Запрос income не начисляет его. Расходы/возврат производства добавлены S3.5; населения/содержания нет, минералы не груз/служба mining.
- executeSessionCommand unknown→strict schema→expectedTurn→active side→доменный action. Explore/colonize переиспользуют campaignCommandSchema и executeCampaignCommand; бесплатны/без лимита действий, не меняют turn/treasuries. EndTurn начисляет только ending side и увеличивает turn. Базовый API остаётся географическим слоем и тестовым контрактом, но MainScene не должна вызывать его напрямую в обход session-проверок.
- Ресурсы целые0..1e9, turn целый1..1e9; строки/null/NaN/Infinity/дроби отвергаются. При превышении любого ресурса или MAX_TURN весь endTurn отклоняется до записи. Точное достижение resource cap допустимо, clamp нет; resource cap может остановить ход до расходов на производство.
- expectedTurn обязателен у всех команд: stale повтор endTurn на возвращённом state не платит снова, даже через круг сторон. Повтор на старом снимке детерминированно повторяет результат — caller обязан принимать новый state. Это не ID партии/request-id/сетевая дедупликация, не revision каждой команды внутри хода и не multiplayer authority.
- getCampaignSessionView даёт galaxy projection + public turn/activeFactionId + только собственные treasury/income/production, всё detached. Query invalid→ZodError, command invalid→typed error. Ошибки карты сохраняются; дополнительные STALE_TURN/NOT_ACTIVE_FACTION/RESOURCE_LIMIT/TURN_LIMIT и коды производства выше. Schemas runtime, не versioned save.

## Карта S3.4

- MenuScene: «Галактика», кнопка start-campaign → MainScene. Каждое create создаёт CampaignSession turn1/blue/sol, обе казны100/50. MainScene принимает result.state только при ok; правила в campaignSession.ts/campaign.ts, не UI.
- CampaignPanel получает CampaignSessionView: galaxy projection + собственные treasury/income + публичные turn/activeFactionId. Named labels campaign-turn/turn-hint/treasury/income/side, button campaign-end-turn. После endTurn наблюдаемая сторона сохраняется для просмотра начисления; для следующей команды нужно переключиться на активную. Переключение не меняет turn/казны; неверные действия доступны и показывают отказ модели, не обходят очередь.
- render захватывает expectedTurn/factionId/systemId для команды; не подставлять текущие mutable поля поздним callback. disposed-guard старой панели блокирует callback после redraw/reset/restart даже при совпадении turn1. Несоответствие захваченного хода актуальному отдельно отклоняется доменом. tests/campaignScene.test.ts покрывает stale/overflow/terminal/inactive/privacy, без настоящего hit testing.
- Выбор кнопкой system-ID (название под звездой); campaign-explore/colonize вызывают сессию. Цвет/маркер/детали не раскрывают неизвестного владельца/пригодность. campaign-side-switch сохраняет выбор и очищает сообщение/ошибку; старая казна/доход не остаются в UI.
- campaign-new/menu открывают inline-подтверждение потери партии. Пока pending, все фоновые кнопки, включая endTurn, без input; campaign-cancel/confirm активны. ESC отменяет pending, иначе закрывает производство, а на карте запрашивает menu. Сброс восстанавливает blue/sol/turn1/казны100/50; нет автоматического save/beforeunload.
- Panel пересоздаётся по действиям, не каждый кадр; destroy удаляет display list и делает stale callbacks инертными. Shutdown снимает ESC, освобождает панель/state/pending; повторный вход один handler/одна панель. Верстка рассчитана на логический canvas1280×720/FIT. Локальное управление обеими сторонами, не AI/multiplayer.

## Стратегическая модель S3.1

- campaign.ts задаёт шесть систем sol/eden/rift/nexus/dust/vega, двусторонние lanes, две стороны blue/red с домами sol/vega. Rift/dust непригодны, остальные пригодны. Координаты — раскладка, не тактическая/полётная дальность; карта не сбалансированный генератор.
- getGalaxyDefinition возвращает независимую ПОЛНУЮ карту для доверенной модели. createCampaignState — новые вложенные объекты каждой партии: системы с id/ownerId/exploredBy. Нет runtime-кораблей/боя/стоимости/времени/ресурсов.
- campaignStateSchema строго проверяет точный уникальный набор известных систем, стороны без дубликатов, owner⇒explored+habitable. Это runtime-инварианты, не versioned save. Не подключать это к ShipDesignManager как сохранение кампании.
- executeCampaignCommand принимает unknown state/command, проверяет схемы, возвращает ok/state либо ok:false/code/message. Никаких мутаций входа; успех — полностью отделённый state, содержательно меняется только цель. UI должен принять state лишь при ok, не менять его до команды.
- explore: цель неизвестна действующей стороне, сосед хотя бы одной её разведанной системы. Владение/пригодность не требуются; разведка может пройти через чужие/нейтральные/непригодные системы. colonize: разведана, свободна, пригодна, сосед собственной колонии. Порядок отказов: видимость перед владельцем/пригодностью; повторные команды отказывают. Действия мгновенные/бесплатные, без флотов/ходов; будущие миссии требуют отдельной реализации.
- getCampaignView возвращает независимые systems/lanes: неизвестные только id/name/x/y/visibility, разведанные ещё ownerId/habitable. Не раскрывать полный state/definition в UI. Имена/топология публичны; exploredBy скрыт. Знание постоянно, владелец актуальный, не last-seen snapshot. Проекция не является multiplayer-авторизацией; локальный caller задаёт factionId.
- Query getCampaignView бросает ZodError при неверном state/faction; команды возвращают типизированный отказ. Тесты проверяют ошибки, frozen-вход, независимость вложенных объектов, обе стороны, неизменную чужую проекцию, локальность результата и детерминированный replay команд; это не детерминизм тактического боя.
