---
name: orion-combat
description: 'Боевая симуляция Orion, CombatShip, BattleManager, BattleScene и ShipSprite. Использовать для исправления оружия, движения, потерь, времени боя, эффектов, производительности и регрессионных тестов.'
---

# Orion: бой и визуализация

## Н17.4: treaty gate (2026-12-07)

`resolveConquestBattle` принимает предикат допуска пары; `settleEncounters`
запрещает только бои сторон с активным перемирием. Остальные пары и timeout
разрешаются независимо. Захват требует вооружённого претендента без перемирия
с владельцем и перемирия со всеми остальными присутствующими сторонами; при
нескольких претендентах выбирается первый по расписанию. P=2 сохраняет прежний
исход. `tests/conquestBattle.test.ts` и `tests/campaignDiplomacy.test.ts`
проверяют реальные пары, timeout и совместный захват; браузер не проверялся.
На момент Н17.4 форматы были save20/rules17/snapshot13; с Н19 актуальны
save22/rules19/snapshot13. Н17.6 включил публичный старт P=2..8:
диалог выбирает P, требует минимум `max(6, 3×P)` миров и передаёт P в общий генератор.

## Актуальная отправная точка Н17.3 (2026-12-06)

**Н17.3 принят:** [контракт встреч](../../../docs/CAMPAIGN_MULTI_FACTION.md),
[отчёт](../../../reports/2026-12-06/02-n17-3-encounter-policy.md).
Текущие Conquest save19/rules16/rulesSnapshot13. Строгий
`encounterPolicy: 'conquest-encounters-v2'` — отдельный контракт от
`battlePolicy: 'campaign-v2'` и `tacticalRules: 'design-combat-v1'`.
За одно разрешение encounter resolver делает ограниченный проход уникальных пар
участников по порядку расписания, каждый бой отдельно запускает настоящий
BattleManager; пары без живых кораблей пропускаются. Timeout оставляет пару без
победителя, сохраняет фактические потери/состояние и не мешает остальным парам,
но сыгранная пара в том же encounter повторно не запускается. Инициатива
детерминирована seed и ID пары; корабельные RNG-потоки используют
`campaign-ship:participantId:shipId`. Между парами переносятся HP/боезапас;
отчёты фиксируют только реально сыгранные пары, лимит последних12 сохранён.
Погибшие/operations и группы/флоты обновляются по последовательным результатам,
захват проверяется после всей серии по конечному присутствию и прежнему условию
наличия вооружённого победителя. Тактические правила/лимит боя 120с не менялись.
Полный набор: 83 файла/4044 теста, targeted 21/21, strict typecheck и production
build прошли; сборка вывела предупреждение о чанке >500 kB. Браузерный запуск
не проводился, P>2 остаётся выключенным на игровой границе.

## Историческая отправная точка Н14/Д16

**Д16:** [результаты и контроль Н15–Н19](../../../reports/2026-10-26/02-ai-development-and-post-n15-n19.md).
Resolver/120с/2400/HP/ammo/fuel/цены прежние. AI не расходует команды на
unused industrial growth и не путает изученную среду со свободным owner:
colonizer предпочитает новые unknown-направления, known-unsurveyed — fallback.
18 paid6 completed53–143;44 paired suffix160→200 прошли replay/repeat/save,
но остаются cutoff. Основания101→321, idle25739→0;4 ветви дали меньше
оснований — не обещать безусловного улучшения/баланса.3928/77 и strict/build173
прошли. Browser40/256 CSS1280×720/390×844: pointer/paused AI/save/reload/
full next oracle,1canvas/14px/44px/0pageerrors, storage restored/helpers stopped.
Это не новый paid E2E/FPS/quota. Гипотеза лишнего защитного отряда отвергнута:
более быстрое подкрепление может быть полезно; защита не переписана.

**История Д15/Р2:** наступательный AI исправлен без изменения resolver/урона/
120с/HP/ammo/fuel/экономики.18 paid6 completed75–113,0 timeout/
executor-error,4 контроля сохранены, repeat/early4/late60 равны.
[Миссии](../../../docs/CAMPAIGN_AI.md) вычисляются из own-view:
защита при наблюдаемом враге в своей колонии, покрытие альтернатив,
сборка разнесённых готовых ships у своей колонии и ожидание только
действительно летящей боевой поддержки. Последнюю цель сборка не задерживает.
CreateFleet/sendFleet сохраняют полезные группы, min speed/jump и
индивидуальные баки. Р3/auto-refit не включались,4/8/100 прежние.
26 новых регрессий в conquestAiMissions, включая7 настоящих paid Д14 saves;
3912/75 и strict/build173 прошли. Настоящий headless Chromium:
CSS1280×720/390×844,2 diagnostic checkpoints, pointer paused-load/
Resume/save, reload/full next-state oracle,1canvas/14px/44px/0pageerrors;
storage восстановлен, helpers остановлены. Это не новый paid E2E/FPS/quota.
Нижние матрицы Д14/Н14 — история, а не текущий остаток.
Полная58:18 completed/40 timeout (36 paid40/256 до200 и4 boundary8),
дополнительные12:4 paid6 completed85–139/8 large timeout200.
Bounded40/25616 окон, все72 repeat/save-checks прошли, executor-error0.
Большие timeout не разобраны и не выданы за победу/отсутствие прогресса.

Н14 не меняет design-combat-v1, fixed step/инициативу/RNG или тактику.
Текущие ShipDesign5/library5/Conquest16/rules13/snapshot11/tree10/
baseline12/map4, мирные6/7/8 rules4. resolver принимает военные
strategicShipsSchema с fuel в тысячных, не мирную fuel0..3 schema.
В пути нет присутствия/боя; реальный resolver включается только при
последнем own-end arrival. Paid combat leg/codecs дают одинаковый
arrival/бой после midway load; полный suite3835/71, strict/build173
и настоящий desktop/mobile paid arrival-бой/reload проверены.
Стратегическое оснащение меняет цену, не тактические ratings; refit
сохраняет HP/ammo и не добавляет fuel. [Контракт](../../../docs/CAMPAIGN_TRAVEL.md),
[приёмка19](../../../reports/2026-10-25/19-n14-strategic-travel.md).
Baseline18:4 completed65–66/14 timeout200, все repeat/checkpoint равны.
Не переносить старые темпы Н13 и не выдавать timeout за победу.
Полные58/quota/natural FPS не измерены.

Д13: [разбор14 timeout](../../../reports/2026-10-25/23-d13-timeout-analysis.md)
исторически не менял resolver/AI/правила.18 paid6 воспроизводили4 completed/14 timeout,
repeat/early4/late60 равны;10 trace-регрессий, полный3863/73, strict/build173.
В этих трассах нет projectile/ammo0: нельзя объяснять их нехваткой снарядов.
Current/direct после94 не имеет боёв и повторяет20-оконную операционную
проекцию с экономическим ростом. Удержание фронтира4 own-end вызывает
новый бой112; одна пауза не помогает. Это эксперимент, не принятая доктрина.
В mirror120 изолированный resolver точно воспроизводит реальный endTurn;
три встречи с переносом HP без промежуточных служб дают потери на третьей.
Shield0, оплаченный ремонт в основной трассе и лимит120 — не баг
бессмертия/сброса щита. Эти числа не являются новой матрицей Д14.

Д14/Р1: [отчёт24](../../../reports/2026-10-25/24-ai-recon-and-bounds.md).
Фильтр разведки исправлен;18 paid6 дают11 completed/7 timeout200,
повтор/early/late,4 boundary и bounded40/256 проходят. Все7 остатка
тогда без боёв после100: циклы20/22/24 с полной изученностью6/6,
а не прежняя ремонтная война. Этот остаток исправлен Д15
по [отдельному плану](../../../plans/ai-timeout-remediation-2026-10-25.md).
BattleScene догоняет максимум2400 fixed steps/update и хранит≤120 sim
seconds долга; сверхлимитное время отбрасывает с warning. Обычные
1×/2×/4× и trial120 прежние; demo не получает новую автоматическую победу.
Replay clock игнорирует invalid delta, ограничен последним кадром,
исчезнувшие frames безопасно снимают replay.3886/74, strict/build173.
Actual browser: два real unarmed DesignedShip/manager, huge finite delta,
HUD продолжает работать;121 real replay frames и6 paid checkpoints
проверены без изменения storage. Это диагностика, не paid E2E/FPS.

## История отправной точки Н13

[Контракт](../../../docs/CAMPAIGN_COMBAT_TECHNOLOGIES.md),
[приёмка16](../../../reports/2026-10-25/16-n13-combat-technologies.md).
design-combat-v1 обязателен: ShipDesign4/library4/Conquest15/rules12,
snapshot10/tree9/baseline11, мирные5/6/7 rules3. Initiative campaign-v2,
fixed step0,05/120с, sequential damage и opt-in правила прежние.
Engine/beam/projectile/armor/shield/hull variants исполняются реальными
stats/runtime, compact независим, генерация не растёт от high-thrust.
Проект a=thrust/полная масса, vNext=min(v+a×dt,vMax), сдвиг vNext×dt
после оплаты; retarget сохраняет скорость, stop без инерции. Legacy прежний.
No research reads в tactical update; refit сохраняет абсолютный HP/fuel,
ammo только при effective-equal same slot.
Paired series принимает также массивы design snapshots, тот же resolver,
common lineup streams и real quotes. Три technology пары30 seed имеют
equal credits/minerals385/22,381/23,385/29; scores0,433/1/0,467,
side-bias0 и timeout0. Не универсальный баланс.
Прежняя factory matrix100 seed изменилась от разгона:0,67/0,49/0,755,
CI[0,586;0,754]/[0,398;0,582]/[0,677;0,833], bias0,02/−0,04/−0,01.
Нельзя возвращать старые seed-исходы ослаблением новых формул.
3818/70, strict/build173, новые effective/range/HP/energy/paid/refit/series
регрессии в campaignCombatTechnologies; visuals проверяет advanced design
на deltas25/50мс и1×/2×/4× полным result.18 paid baseline repeat/checkpoint,
4 boundary, bounded40/256 и actual CSS1280×720/390×844 real campaign battle/
reload/next oracle приняты. Browser zoom учитывать по фактическому innerWidth.
Полные58/quota/natural FPS/physical touch не измерены.
Нижние версии/статусы — история, не текущая отправная точка.

## История отправной точки после Н12

Н11/Н12 приняты: [refit/compact](../../../docs/CAMPAIGN_EQUIPMENT_REFIT.md).
ShipDesign3/library3, save14/rules11, snapshot9/rules9/tree8/baseline10;
мирные codecs4/5/6 rules2, только текущие readers без миграций.
Refit использует общий FIFO; до post-encounter completion сражается
старый design. Текущие HP/ammo/fuel не лечатся; destroyed/captured работа
отменяется без refund. Compact меняет объём/цену, не тактику.
Последующие старые номера форматов/приёмок — история.
[Аудит Н13](../../../reports/2026-10-25/14-n13-readiness.md):
724/20 и отдельный143/9, strict/build173; нового browser/full baseline нет.
Н13 ещё не реализован: разгона и отдельных tactical variants нет,
AI-score пока не ограничен общим энергобюджетом.

## Карта и ограничения

Н03: [диагностика Conquest](../../../docs/CONQUEST_BASELINE.md) и `src/diagnostics/conquestBaseline.ts` не меняют симуляцию/AI. Утверждённые58 входов:54 paid6/40/256 и4 boundary; separate map/campaign seeds, canonical mirrored homes, lineup→faction, команды/метрики/state/current save. Все58 full repeat и save suffix/final совпали;19 регрессий включают intermediate save перед настоящим boundary-боем и rollback реального executor rejection (fault delivery отдельно). Symmetric1v1 даёт одну потерю, не гарантированную ничью; supply100v100 ammo0/fuel0/treasury0 —16 tactical timeouts без потерь, не оплаченная достижимая ветвь. Strategic timeout не победа; отсутствующие mechanics/codes имеют unavailable, не0. `yarn baseline:conquest --output ./baseline-new.json`, повтор через Vite SSR без Phaser; [отчёт07](../../../reports/2026-10-10/07-n03-baseline-metrics.md). Wall-clock/FPS/browser не измерялись;3 seed-пары и mirrors не универсальный баланс/CI.

С 2026-10-10 основной вход — «Новая кампания» → ConquestScene. BattleScene/ShipTestScene остаются в «Демонстрациях». Н02 адаптировал меню и Conquest, не симуляцию/потери: [руководство](../../../docs/CAMPAIGN_UI.md), [отчёт](../../../reports/2026-10-10/06-n02-onboarding-ui.md). Проверены CSS1280×720/390×844, масштаб1, текст14/кнопки44, реальные mouse/touch-like/ESC и оплаченные циклы до боя, save5/reload/next oracle и победа6. Replay использует текущий viewport, остаётся только просмотром; help отменяет AI-ticket без хода. Host-consumed ESC передаётся активному keyboard один раз, shutdown удаляет native/Phaser handlers. Финальные targeted34/3, strict/build165 модулей/1615.28 kB/gzip435.79 kB; полный промежуточный прогон3328/58. Длинные имена/paused AI/ошибка port дополнены диагностикой; physical touch hardware/quota/FPS не проверялись. Старые демо-сцены сохраняют канонический1280×720.

Исторический контекст S3.40–S3.49/S4.1–S4.18, review-plan R1–R6/A1/A2 и Н05/Г04: [контракт Conquest](../../../docs/CAMPAIGN_CONQUEST.md). На ранней версии Conquest использовались save5/rules3 и снимок сгенерированной карты отдельно от мирного CampaignMatch/save3; актуальные версии указаны в отправной точке Н17.3 выше. BattleScene остаётся демонстрацией/испытанием, не источником потерь кампании. Seeded/paired series, fixed-step/speed BattleScene, opt-in formation/cover/retreat и component profiles описаны ниже. Историческая проверка Н05:3308/56, strict/build163 модулей; текущие проверки Н02 — выше. Chunk warning >500 kB сохраняется. Role matrix ограничена штатными compositions, не гарантирует баланс всех designs. Н02 не вводил нового профилирования; simultaneous damage, collision physics и extraction doctrine не реализованы.

- `domain/seededRandom.ts` — `createSeededRandom` и независимые `createSeededRandomStream(seed,streamId)`. `CombatShipFactory.createFleet` принимает optional `randomForShip(factionId,index)`. `combatSeries.ts` задаёт firstFactionId отдельным seed-потоком, затем меняет порядок сторон на каждом fixed step0.05с; capped120с. Урон по-прежнему применяется sequentially при обработке кораблей, это не simultaneous-fire resolver. Тесты проверяют stream independence, first-side sequence и распределение 40..60 первых blue на100 seed, full seeded repeat.
- `conquestBattle.ts` использует `battlePolicy` отдельно от `encounterPolicy`: `campaign-v2` задаёт seeded initiative/порядок сторон тактических шагов, а `conquest-encounters-v2` — конечную последовательность пар. Текущий Conquest save22/rules19/rulesSnapshot13 требует обе политики явно; прежние версии отвергаются без default/миграций. Н19 добавил в operational state запас и расход logistics; resolver переносит эти значения через реальный бой, меняя только hull/ammunition по итогам тактики. `campaign-v2`, sequential damage, инициативу и формулы боя Н19 не менял. Регрессии: `tests/conquestBattle.test.ts`, `tests/campaignSupply.test.ts`; оплаченный desktop-путь Н19 принят с проверкой save/reload/load. Мобильный viewport CSS390×844 проверен как UI-smoke, не как полный paid-cycle. Детали: [отчёт реализации](../../../reports/2026-12-06/05-n19-missions-supply.md) и [интегрированная приёмка](../../../reports/2026-12-06/06-n19-integrated-browser-acceptance.md). Урон остаётся sequential; статистическая регрессия не обещает 50/50 или универсальный баланс.
- `BattleScene` принимает optional `{seed, design}`; seed целый1..uint32, отсутствие seed создаёт один случайный seed на запуск. Fleet/trial ships используют per-faction/index streams и ID от seed. Accumulator запускает `BattleManager` только шагами `COMBAT_SIMULATION_STEP=0.05с`, независимыми от RAF cadence; seed показан в HUD/результате, кнопка повторяет тот же seed и trial design. `tests/visuals.test.ts` сравнивает результат при render deltas25/50ms и проверяет отсутствие global RNG во время боя. Browser проверил actual scene/restart через программный Phaser pointer event; это не mouse E2E.
- BattleScene имеет Phaser speed selectors1×/2×/4×. Выбранный multiplier масштабирует только время, добавляемое к fixed-step accumulator; manager всегда получает `COMBAT_SIMULATION_STEP`, так что одинаковый seed остаётся идентичным. SPACE pause удерживает симуляцию; tweens, delayed projectile cleanup и explosions идут real-time и не ускоряются. Report/results содержат winner, duration, total/faction losses, survivors и dealt/received damage. Проверки: `tests/visuals.test.ts`, `tests/BattleManager.test.ts`. [S4 speed report](../../../reports/2026-10-08/28-s4-battle-speed-controls.md).
- S4.10 equal-cost role matrix использует реальные `getProductionQuote` значения четырёх factory presets и три composition pairs с <1% gap в обеих валютах; каждый paired sweep — 100 common seeds, настоящий runner/resolver, no timeouts/global RNG. Factory unit costs: fighter185/11, frigate432/29, cruiser750/64, dreadnought1288/128. Текущий dreadnought beam/projectile accuracy —0.75/0.71 (было0.85/0.8), цена не меняется. Результаты для флота без dread против капитального: balanced pair score0.485 CI[0.393,0.577]; capital advantage pair score0.355[0.266,0.445]; escort counter pair score0.635[0.546,0.724]. Это bounded matrix, не universal balance/win-probability model. Старые точные dreadnought snapshots остаются preset-exempt через legacy matcher; произвольные варианты не освобождены. Регрессии `tests/combatSeries.test.ts` и `tests/campaignResearch.test.ts`; [report29](../../../reports/2026-10-08/29-s4-equal-cost-fleet-balance.md).
- `runPairedCombatSeries({first,second,seeds})` требует30..100 уникальных seed, запускает прямой и зеркальный составы с теми же per-lineup/per-ship streams. Метрика: победа1/ничья0.5/поражение0, mean score первого lineup и mean side-bias (его score при blue минус score при red);95% CI normal approximation по seed-парам, границы зажаты в допустимый score. Это CI выборки при независимых seed-парах, не равностоимостный баланс или uncertainty самой модели. `tests/combatSeries.test.ts` проверяет repeat, strong/weak matchup, mirror attribution, duplicate/minimum seeds и CI.
- `IBattleConfig.targetPriority` optional: `nearest`/undefined делегирует прежнему `findNearestEnemy`; `lowest-hull-ratio` минимизирует currentHull/maxHull, tie-break по геометрической дистанции, затем ID. Выбор выполняется лишь при отсутствии/гибели текущей цели, существующая цель не пересматривается каждый кадр. `tests/BattleManager.test.ts` проверяет default nearest, раненую приоритетную цель, distance tie-break и прежний faction order. BattleScene/Conquest не задают новое поле.
- Range behavior: optional `ICombatant.getPreferredCombatRange`; `DesignedShip` возвращает min range среди оружий ammo>0. `BattleManager` использует ratio `preferred/maxAggregateRange` только когда он меньше прежних0.8; otherwise legacy/однотипный путь вызывает `moveToTarget(target)` как прежде. `TacticalShip` адаптирует retreat boundary для explicit близкой цели, сохраняя default порог. Mixed beam900/projectile300 test подтверждает переход в короткий рабочий диапазон; исчерпанный projectile исключается. BattleScene/Conquest policy/UI не настроены.
- Formation: optional `IBattleConfig.formation='line-abreast'` передаёт lateral offsets по живому порядку участников faction с spacing60 относительно направления на цель. На следующем update после уничтожения участника rank пересчитывается, formation уплотняется и центрируется; исходный массив faction не мутируется. Default config не передаёт третий аргумент; BattleScene/Conquest option выключена. Нет collisions/cover bonuses/UI toggle.
- Cover: optional `IBattleConfig.cover='line-of-fire'` intercepts an attack with the nearest live ship of the intended target's faction whose center lies inside a20-unit corridor between attacker and intended target. Attack result, event targetId and damage stats belong to interceptor; intended strategic target is retained. Default absent means no interception; this is not damage reduction, shield bonus, collision, or projectile simulation. Regression is in `tests/BattleManager.test.ts`.
- Retreat: optional `IBattleConfig.retreatHullRatio` accepts `[0,1]`; with positive maxHull, `currentHull/maxHull <= threshold` makes BattleManager pass the optional fourth `retreat` argument to `moveToTarget`. TacticalShip sets a movement destination50 units away from the current target; it continues normal attacks while retreating. Missing/out-of-range thresholds preserve prior behavior. This does not extract a ship from battle or prevent timeout/capture rules. Regressions in `tests/BattleManager.test.ts` and `tests/DesignedShip.test.ts`.
- domain/conquestBattle.ts: настоящий DesignedShip/BattleManager, fixed step0.05с, максимум2400 шагов/120с, Xorshift32. Каждый двухсторонний бой получает собственную инициативу по seed и стабильным ID пары, корабли — потоки `campaign-ship:participantId:shipId`; одинаковые ID/seed дают повторяемость независимо от порядка входных массивов. Внедрены optional options{id,random,operational} у DesignedShip и environment{now,silent} у BattleManager; прежние вызывающие получают прежние Date.now/Math.random/logs. Кампанийные экземпляры имеют стабильные participant/ship IDs, armed battle/unarmed flight; общий CombatShipFactory не ослаблен.
- Восстанавливаются только валидированные HP и точные снарядные слоты; щит/энергия/cooldown сбрасываются перед новым боем. Кампанийный endTurn после экономики/FIFO/own arrivals/research/mining выполняет в системе один проход по уникальным парам в порядке участников расписания; после каждого боя переносит HP/ammo, удаляет погибших и их operations, очищает группы<2 и затем проверяет захват по финальному присутствию. Захват требует единственной оставшейся стороны с оружием; старый FIFO удаляется без refund.
- Результат применяется внутри атомарной команды, внешнего applyBattle/pending encounter нет. Одинаковый вход/seed повторяем; stale ход отклоняется. Timeout оставляет реальные потери и повреждения без автоматической победы; обе стороны выжили → захвата нет. Все пригодные миры конкретного map snapshot дают completed, одна столица недостаточна.
- Н05/Г04: галактические координаты не передаются тактическому resolver. `tests/galaxyCampaign.test.ts` сравнивает полные реальные frames/операции/потери одинаковых участников/seed на разных галактических раскладках. Conquest replay использует независимое поле текущего viewport; корабли и события имеют общий display transform, фон рисуется один раз. Это renderer replay, не повторное вычисление потерь и не начисление стратегического развития.
- ConquestScene воспроизводит временные кадры последнего боя (≤121, ≤256 событий/кадр), не рассчитывает итог. После load доступны сохранённые последние12 отчётов, но не кадры. Пауза/выход не лечат и не запускают бой повторно. Старые тактические правила ниже сохранены.
- S4 fleet performance profile: допустимо100 ships/faction. Five warmed fixed-seed runs of same-design 100v100 resolved at median78.3ms; unarmed full 2400-step timeout at median459.8ms. Real 100v100 resolver frames were replayed in Phaser for300 manual `game.step` calls: 200 ships/frame, up to256 events, JS+renderer-step median0.6ms/p95 1.2ms/max21.3ms at549×359. This is a maximum-size diagnostic, not natural RAF/FPS, a multi-device guarantee, or a broad hull/layout sweep. No optimization was justified; UI/cache work remains open pending broader evidence. See [report26](../../../reports/2026-10-08/26-s4-fleet-performance-profile.md).
- S4 UI/cache profile: BattleScene HUD updates on a100ms real-time cadence and only calls Text.setText when content changes; simulation speed does not increase HUD submission frequency. Conquest replay's static backdrop is rendered once into a separate Graphics layer; only ship/event graphics are cleared each frame. ShipSprite hull body remains construction-time static; energy/glow/selection stay dynamic. Tests verify 10Hz gating/change detection and that replay backdrop fill is not repeated across frames. Browser programmatic run observed8 info/2 stats writes over100 forced steps, and10 replay steps with static fill count unchanged. This is not natural RAF/FPS or multi-device measurement. Details: [report30](../../../reports/2026-10-08/30-s4-ui-render-cadence.md).
- tests/conquestBattle.test.ts проверяет реальную тактику без глобальных часов/RNG и безоружный timeout; conquest.test.ts — потери/группы/захват/HP/снаряды/атомарность; conquestAi — оплаченный полный цикл/round-trip. Настоящий browser дошёл до боя обычными кнопками, reload перед боем дал тот же следующий результат, после боя сохранился HP8; кадры1→5с/пауза без изменения кампании. Это не performance или доказательство баланса.

- S3.12 добавляет только стратегическое fuel0..3 в CampaignShip, расход1 за send и refuelShip за5credits/2minerals на единицу. Это не ShipState/батарея/боезапас/масса/скорость; ShipDesign v2 и бой не менялись.788 тестов/24 файла, strict/build; бой браузером заново не проверялся. UI заправки, тактические экземпляры кампании и бой кампании не добавлены. Описание S3.9 ниже — исторический модельный шаг, отсутствие UI перелёта/топлива там больше не актуально.

- S3.2 подключает отдельную карту MainScene к стратегической модели. Экономика/ход подключены в S3.4, очередь и UI заказов — S3.5–S3.6; S3.7–S3.8 добавляют размещение completed в CampaignShip. S3.9 — чистый перелёт между соседними своими колониями: optional transit, прибытие за свой успешный endTurn, без UI отправки. Это ID/сторона/система/flight-проект без HP/боезапаса/DesignedShip, не боевой флот. Общий набор708 тестов. Стратегический turn не timestep боя, перелёт не использует тактическую скорость/энергию, минералы не боеприпасы; тактические контракты не менялись. Топливо/бой кампании ещё не реализованы. Сведения о S3.1 ниже — история модельного шага.
- CombatShip — legacy-формулы HP/щита/оружия; DesignedShip — проектные правила. DesignedShip → TacticalShip → ShipRuntime без Ship/CombatShip. Legacy CombatShip → withTactics(Ship) → Ship → ShipRuntime сохраняет instanceof Ship.
- withTactics — общие live-accessors и навигация/сводка, без боевой инициализации/урона/update. ShipRuntime владеет state и нейтральными cargo/energy/movement; Ship — только legacy-адаптер с собственными компонентами/refit.
- CombatShipFactory — четыре канонических ShipDesign из domain/combatPresets → DesignedShip и проверяемый состав флота; createFromDesign обслуживает также испытание из верфи.
- BattleManager — обновление симуляции, выбор целей, атаки, статистика и завершение через ICombatant, не конкретный класс.
- BattleScene — два фиксированных флота по 8 кораблей из меню либо испытание проекта против эталонного корвета из верфи; UI, пауза, эффекты.
- ShipSprite/ShipInfoPanel — Phaser-представления readonly ShipView (без update/equipment/installEquipment); также используются в ShipTestScene. Новый путь использует общий с превью drawBlueprint.
- Выбор ближайшей цели происходит при отсутствии/уничтожении текущей цели, НЕ каждый кадр. Корпус рисуется при создании, НЕ каждый кадр. Не повторять неверные выводы исходных черновиков.

## Текущее состояние после приёмки S2 (2026-09-08)

- S2 закрыт в границах канонического проекта; свежие 385 тестов/16 файлов/typecheck/build, [приёмка](../../../reports/2026-09-08/11-s2-acceptance.md). Логика боя в приёмочной задаче не менялась. tests/runtimeNumbers.test.ts содержит 64 проверки команд/записей/оценки; visuals — компоновку legacy-панели. Старые регрессии нейтральной границы/смешанного боя сохранены через историческую фикстуру; её импорт ShipComponentFactory реэкспортирует LegacyShipComponentFactory. ShipFactory.createFromDesign проверяет flight, не заменяет battle-вход CombatShipFactory. Текущий AI получает проверенные проекты; AI-конструктор ещё не реализован.
- DesignedShip.update читает stats/state, не powerSource/engine/cargoHold. Проектные проекции конфигурации заморожены, currentEnergy live/writable; для сценария отключённой генерации в тестах подменять getEnergyGeneration, не energyOutput проекции. Порядок оплаты движения сохранён: canonical до шага, legacy после; бесплатной регенерации проекту не добавлено.
- update обеих моделей игнорирует неверный/нулевой delta до любых изменений, recharge принимает секунды. consumeEnergy отклоняет неверный/отрицательный amount, 0 допустим. currentEnergy/setEnergy проверяют 0..capacity с RangeError до записи; HP/щит/cooldown setters требуют конечность/неотрицательность, не ограничивая сверху. takeDamage неверного/нулевого значения либо уничтоженному возвращает нулевой non-hit/non-evaded результат и не сбрасывает shieldDelay. Большой конечный overkill ограничивается оставшейся защитой.
- Координаты знаковые, расстояния через Math.hypot; неверная цель не расходует энергию/боезапас/cooldown. Неверный optimalRange игнорируется, undefined сохраняет default 0.8. Переполнение координат/расхода движения отклоняется до этого движения/списания, не отменяет остальные стадии валидного update. Прямая запись nested position.x и произвольная mutable legacy-конфигурация остаются вне полной проверки.
- UI и контракты различают ЭЕ, ЭЕ/с, секунды, такт. ед. и такт. ед/с. getFlightEstimate — только непрерывный баланс движения с генерацией/грузом; не предсказывает бой, дискретный timestep или топливо. Старый getMaxRange deprecated; UI его не вызывает. Панель обеих моделей вписывается в экран, legacy-иконки не пересекают текст.
- Тактические текущие значения всех кораблей живут в ShipState; legacy-поля — совместимые accessors. При пересчёте CombatShip сохранять текущие HP/щит в скалярные переменные до замены combatStats: старая ссылка на view продолжает читать новое состояние и не является снимком.
- Legacy хранит cooldown в state.weapons[0] (legacy-aggregate); DesignedShip хранит реальные слоты, боезапас и задержку щита в state. getState/getWeaponState копируют вложенные структуры; новые экземпляры их не разделяют.
- DesignedShip получает неизменяемый внутренний снимок проекта и собственные энергию/HP/щит/перезарядки/боезапас. Рефит через legacy installEquipment запрещён; для изменений создаётся новый экземпляр проекта.
- Схема проекта v2 содержит 6 прежних + 2 служебных слота; боевые пресеты оставляют служебные пустыми. Mining/repair/scanner резервируют номинальную мощность в validateDesign, но не исполняют действий и не списывают её в update. CargoExpansion увеличивает объём, не предел массы; новые орудия/щит/бесплатный ремонт не появляются. Это проверяет tests/serviceModules.test.ts. ShipInfoPanel убирает наложение legacy-иконок и вписывает служебные описания в экран.
- Грузовые партии теперь также в ShipState, их снимки независимы. Интегральные трюмы не добавляют слотов и не меняют HP/щит/орудия пустого проекта. Загруженная масса меняет скорость/вектор движения; уклонение остаётся проектным. Обычный бой начинает с пустыми трюмами; испытание груза — только в полёте. tests/cargo.test.ts покрывает эти границы; браузер повторно подтвердил 16 проектных кораблей с пустыми трюмами.
- getAttackAttemptsPerStep: legacy — одна атака, DesignedShip — по числу орудий. BattleManager обрабатывает результат каждого выстрела сразу; убитую цель повторно не учитывает. Отдельное орудие расходует энергию/боезапас даже при промахе и имеет свой cooldown.
- Лучевой щит имеет сопротивление и задержку регенерации; восстановление стоит 3 единицы энергии за пункт. Снаряды обходят щит; броня применяет сопротивление соответствующему типу и коэффициент 100/(100+armor). Эти правила теперь используются и обычным боем из меню. Только legacy-класс/тестовая фикстура сохраняют прежнюю механику.
- Испытание ограничено 120 секундами симуляции, остановка без победителя явно отражается в UI/отчёте. Возврат передаёт первоначальный проект, не повреждённый runtime.
- Комплектации — входные параметры combatPresets, не старые агрегированные damage=60/110/210/410. У нового дредноута два лучевых орудия и снарядное с 20 боеприпасами; неработавший REPAIR заменён явно заданной бронёй. Баланс изменён, численная эквивалентность S1 не заявляется.
- ShipSprite принимает необязательный hullColor; BattleScene передаёт синий/красный для сторон. Масштаб и модули берутся из проекта, цвет больше не выводится из имени нового корабля.
- CombatShip пересчитывает weaponStats/combatStats при успешной установке/снятии. Текущие HP/щит сохраняются с ограничением новым максимумом, cooldown сохраняется. Новый экземпляр фабрики заряжает щит до нового максимума.
- IFaction.ships и списки BattleManager типизированы ICombatant[]; target/attack/findNearestEnemy/moveToTarget принимают контракт, не CombatShip. Смешанный бой поддержан без instanceof-ветвей. shipsDestroyed в статистике фракции — свои потери; kills — уничтоженные противники. IAttackResult.damage — фактически снятые щит + корпус после брони и ограничения оставшимися HP.
- BattleManager — единственный владелец обновления боя; duration суммирует deltaTime в миллисекундах. Нулевой/отрицательный/нечисловой/бесконечный delta игнорируется. stop идемпотентен; завершённый менеджер не перезапускается, для нового боя создаётся новый.
- drainEvents забирает очередь WeaponFired/ShipDestroyed один раз. Позиции — копии на момент события. Промах создаёт выстрел, отказ атаки — нет; финальные события остаются доступны после stop.
- BattleScene после шага забирает события; уничтоженный спрайт сразу убирается из Map, затем один раз анимируется/удаляется. Живые спрайты синхронизируются без find по моделям.
- Пауза останавливает симуляцию, tween и часы эффектов. SHUTDOWN снимает собственные клавиатурные обработчики и очищает удерживаемое состояние; Phaser владеет уничтожением display list/timers/tweens.
- ShipTestScene самостоятельно обновляет модели, затем спрайты; массивы и обработчики сбрасываются при повторном входе.

## Инварианты реализации

Н01 (2026-10-10) — только [согласованная спецификация времени/конца хода](../../../docs/CAMPAIGN_TIME.md), не новая симуляция. Зафиксированы fixed step0.05с/120с, независимость развития от числа боёв/replay, исходное содержание и добыча после arrival до потерь, атомарный rollback всех встреч при позднем отказе. Будущие экономические эффекты действуют со следующего own-end; бой читает закреплённый оплаченный design. Runtime/бой/save не менялись; новые приложения/tests/build/browser не проверялись, только документы и ссылки.

1. Симуляция обновляет каждый живой корабль один раз за шаг; представление не меняет модель.
2. Установленное/снятое оборудование меняет производные характеристики; пересчёт не лечит повреждения и не обнуляет текущую перезарядку.
3. Ошибка установки в фабрике не игнорируется. Пресеты должны проходить ограничения модели.
4. Потери принадлежат цели; уничтоженные противники — атакующему. Урон отчёта — фактически снятые щиты/HP, без overkill.
5. Выстрел и уничтожение показываются по событиям симуляции; промах тоже является выстрелом, отказ из-за энергии/дальности/перезарядки — нет.
6. После завершения/при паузе симуляция не продвигается. Косметическая анимация не должна снова запускать бой.
7. Убраны доказанные горячие места прежде пространственных индексов, пулов и Worker. Не заявлять FPS без профилирования.

## Проверки

tests/CombatShip.test.ts — комплектации, пересчёт, отказ, независимость, ID и фактический урон; tests/BattleManager.test.ts — время/потери/события/остановка; tests/visuals.test.ts — граница модели и представления, однократное уничтожение, пауза и cleanup.

CombatShip.test.ts, BattleManager.test.ts и legacy-ветки shipState.test.ts импортируют tests/fixtures/LegacyCombatShipFactory.ts; она не входит в production. Реальные CombatShipFactory и обычный бой теперь проектные. Браузер S2.2b: 16 проектных кораблей, корректные цвета, пауза/завершение и повторный вход; дредноут выбран/сохранён кликами в верфи, после перезагрузки бой получил тот же ID и 3 орудия. Отчёт: reports/2026-09-08/03-combat-presets.md.

tests/shipState.test.ts — единый источник текущих значений, независимость состояния и снимков, refit без лечения/сброса cooldown, реальный боезапас/щит/уничтожение, отсутствие runtime в проекте. Браузер S2.2a программно подтвердил движение обеих моделей, согласованность state и compatibility-полей, завершение испытания и запуск 4/16 legacy-кораблей после проекта. init сцен очищает settings.data, иначе Phaser повторно передаёт прошлый проект.

Браузер S1: 16 стартовых кораблей, завершение с согласованными потерями, пауза/продолжение, повторный вход без накопления обработчиков, 4 корабля демонстрации после перезапуска; программные переходы Phaser API. Браузер S2.1: кликами сохранён/загружен проект с двумя лазерами, проверены полёт/бой и возврат; состояние считано через Phaser API. В наблюдаемом бою — 1 потеря, 725 фактического урона (500 + 225), возврат сохранил исходный проект. Случайный результат не является балансировочным тестом.

## Численная перезарядка

`advanceCombatCooldown/getCombatCooldownSteps` общие для DesignedShip, CombatShip и AI score. Допуск IEEE-754 ограничен накоплением вычитаний и половиной шага; нет произвольного `1e-9` в AI. Регрессии `combatCooldown.test.ts`, `DesignedShip.test.ts`, `CombatShip.test.ts`: exact/nonexact periods, fireRate0.1..20, разные delta, сохранение реального остатка/малых шагов, independent cooldown/ammo/energy; fireRate2 даёт240 попыток/120с. По решению пользователя исправление действует для всех policy без ветки старых исходов; seed repeat проверяет текущий код. Paired matrix100seed×3 после исправления сохранила mean0.485/0.355/0.635 и прежние CI; универсального баланса не обещает. [Отчёт40](../../../reports/2026-10-08/40-cooldown-and-import-lifecycle-fixes.md).

## Оставшийся долг

Runtime-контракты проверены в настоящем Phaser программными событиями и ручными шагами (скрытая вкладка не исполняла RAF): добытчик/груз, дредноут до результата, обычные 4/16 кораблей, пауза/продолжение. Это не E2E мышью и не performance-тест. Отчёт: reports/2026-09-08/07-runtime-contracts.md.

Нейтральная граница и ограниченная численная защита выполнены; отчёт reports/2026-09-08/09-tactical-units-and-numeric-guards.md. Aggregate combatStats/weaponStats всё ещё mutable; полная защита произвольной конфигурации/вложенных координат не заявляется. Readonly ShipView — ограничение типов; только проектные component-shaped проекции дополнительно Object.freeze, кроме проверяемой live-записи currentEnergy. Защита черновика верфи выполнена отдельно: отчёт reports/2026-09-08/10-unsaved-design-guard.md; запуск trial не сохраняет проект, возврат сравнивает его с библиотекой и сохраняет dirty-статус. Приёмочный программный smoke подтвердил тот же сохранённый проект в полёте/бою и возврат clean, на временном StoragePort без изменения localStorage; бой до результата в приёмке не повторялся. Прежние проверки завершения/паузы остаются в отчётах, не являются измерением баланса. S3.1 теперь добавляет отдельную чистую стратегическую модель, без боя/кораблей/UI; общий набор 430 тестов (45 новых), боевые контракты не менялись. Детерминизм стратегических команд не означает seeded RNG тактики.

Оставшиеся границы: sequential damage не моделирует simultaneous-fire; collision physics, extraction из боя и полная friendly-fire policy не реализованы. Тактическая случайность остаётся детерминированной только при фиксированных seed, составах, ID и версии policy. Legacy `CombatShip` сохраняет агрегированное орудие и бесплатную регенерацию щита; repair Conquest стратегический, не tactical update. Проектный `DesignedShip` поддерживает per-weapon cooldown/ammo и preferred-range movement; timeout всё ещё возможен. Не считать ограниченную role matrix гарантией для всех составов или отдельный кампанийный эффект полным исполнением всех модулей.
