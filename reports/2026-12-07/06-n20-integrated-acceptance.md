# 06 — Н20: частичная интеграционная приёмка

- Дата: 2026-12-07
- Пункт плана: Н20
- Статус: частично; Н20 остаётся «В процессе»

## Цель и границы

Проверить интеграцию научной Conquest-кампании ограниченной воспроизводимой
матрицей и исправить связанные доменные дефекты. Предпосылки Н02, Н03, Н18 и
Н19 подтверждены. Выполненная матрица не является полной browser-приёмкой,
оценкой универсального баланса или доказательством завершения партий:
все сценарии имеют конечный горизонт, а все 28 запусков завершились timeout.

## Изменения и решения

- [conquestBaseline.ts](../../src/diagnostics/conquestBaseline.ts) обновлён до
  baseline15 и актуальных runtime version tags. Добавлен `--acceptance` с
  24 оплачиваемыми P=2 сценариями: четыре расписания, три ручные карты и
  direct/mirror. Добавлены четыре generated P=3/8 сценария.
- [conquestControlMaps.ts](../../src/diagnostics/conquestControlMaps.ts)
  создаёт close/standard/wide ring layouts только через актуальный генератор и
  `validateGalaxyMap`; на карту приходятся дома и по две стартовые цели каждого
  участника.
- `current-ai` оставлен общей текущей policy, ориентированной также на
  включённые военные цели. Это не отдельная гарантированная военная
  rush-стратегия; матрица не переименовывает её и не делает выводов о
  завершимости военной победы.
- В [conquest.ts](../../src/domain/conquest.ts) исправлена допустимость
  дипломатического голосования после выбывания всех соперников: для созыва
  совета нужны минимум два живых участника, а command boundary возвращает
  `DIPLOMACY_VOTE_INELIGIBLE`. Регрессия добавлена в
  [campaignVictory.test.ts](../../tests/campaignVictory.test.ts).
- Уточнено значение бюджета runner: пропущенный слот выбывшего участника
  увеличивает `turnsExecuted`, но не `ownEnds`. Один culture-first direct
  сценарий законно записал 21 слот при горизонте20, 20 командах `endTurn` и
  10 собственных концах хода у каждой стороны. Этот край проверяется в
  [conquestBaseline.test.ts](../../tests/conquestBaseline.test.ts) и описан в
  [CONQUEST_BASELINE.md](../../docs/CONQUEST_BASELINE.md).

Матрица и полные команды/состояния находятся в
[n20-integrated-acceptance.json](./n20-integrated-acceptance.json). Baseline
runner сверяет полный повтор и checkpoint save/round-trip; измерения сохраняют
статусы `unavailable`/`timeout` вместо нулей для непосещённых этапов.

## Проверки

| Проверка | Фактический результат |
| --- | --- |
| `timeout 1800s yarn baseline:conquest --acceptance --output reports/2026-12-07/n20-integrated-acceptance.json` | Успех, 225.97 с. 28 сценариев: 28 timeout, 0 executor-error; repeat — 28/28, checkpoint round-trip — 28/28; 16 тактических боёв, 0 тактических timeout, 0 побед в заданных бюджетах. |
| Срез P=2 по расписаниям | По 6 партий на расписание. Первое завершённое исследование у участников наблюдалось на ходах 3–6; медианы по расписаниям: current-ai 3,5, research-first 3,5, production-first 4,5, culture-first 3,5. Это описательная статистика выборки, не норматив темпа. |
| Наблюдаемый компромисс выпусков P=2 | За 10 ownEnds на участника медианы cumulative research/production/culture points: current-ai 11703/43798/0; research-first 11674,5/43798/0; production-first 11076,5/44299/0; culture-first 8618/32819,5/10728. В culture-first расписании только reference-участник получает культурное распределение; второй остаётся на current AI и объясняет нулевую часть метрик. Эти агрегаты не доказывают баланс или причинный эффект для всех карт. |
| `yarn test tests/conquestBaseline.test.ts tests/campaignVictory.test.ts` | 2 файла, 43/43 теста прошли. |
| `yarn test` | Полный набор: 86 файлов, 4111/4111 тестов прошли за 300,10 с. |
| `yarn typecheck` | Успех: browser, CLI и tests strict typecheck прошли. |
| `yarn build` | Успех: 180 модулей. Сохранилось известное предупреждение о bundle >500 kB. |
| Browser smoke | На desktop измерены CSS1280×720 и один canvas; на mobile — CSS390×843 и один canvas. После reload ошибок страницы/консоли не было, localStorage восстановлен в исходное пустое состояние. Это не CSS390×844 и не оплаченный сценарий. Дополнительный desktop-клик при текущем viewport привёл к чёрному canvas без зарегистрированной page error; этот интерактивный проход не засчитан, состояние восстановлено reload. |
| `git diff --check` | Успех; проверка изменений выполнена без whitespace-ошибок. |

В браузере на предыдущем частичном smoke были проверены запуск кампании против
AI, вкладка исследований, наблюдение за другой стороной и недоступность её
ручного хода, отмена новой партии, один canvas и отсутствие ошибок. Эти действия
не доходили до оплаченных победных путей или полной цепочки сохранений Н20.
Тестовый ключ карты `orion_galaxy_map_v1` был удалён после smoke, поскольку
исходный localStorage был пуст; финальная проверка снова показала пустое
хранилище.

## Матрица требований плана и критериев Н20

| Требование | Реализация и регрессионные тесты | Browser-подтверждение / ограничение Н20 |
| --- | --- | --- |
| Население: скорость роста | [campaignPopulation.test.ts](../../tests/campaignPopulation.test.ts), [campaignColonyEffects.test.ts](../../tests/campaignColonyEffects.test.ts) проверяют рост, пределы и эффекты. | В этой приёмке отдельный оплаченный ростовой цикл не повторён. |
| Население: численность и вместимость | Те же доменные тесты проверяют K, абсолютные пределы и отсутствие самопроизвольного населения. | Полный mobile/desktop paid-путь не выполнен. |
| Новые миры: обнаружение, исследование среды и колонизация | [campaignPlanetology.test.ts](../../tests/campaignPlanetology.test.ts), [campaignPopulation.test.ts](../../tests/campaignPopulation.test.ts), [conquestScene.test.ts](../../tests/conquestScene.test.ts). | Матричные карты проверены checker’ом; новые миры не проведены через полный paid UI-цикл. |
| Терраформирование | [campaignTerraforming.test.ts](../../tests/campaignTerraforming.test.ts) покрывает стоимость, сроки и переходы. | Save/reload/load до и после оплаченного terraform в браузере не выполнялся. |
| Производственный выпуск | [campaignOutput.test.ts](../../tests/campaignOutput.test.ts), [campaignBuildings.test.ts](../../tests/campaignBuildings.test.ts), baseline-метрики выпуска. | Ограниченная матрица измерила очки; полный производственный paid-path Н20 не повторён. |
| Культурный выпуск и дипломатическое влияние | [campaignOutput.test.ts](../../tests/campaignOutput.test.ts), [campaignDiplomacy.test.ts](../../tests/campaignDiplomacy.test.ts); `culture-first` измерил выпуск в матрице. | Договоры/совет не прошли полный browser paid-cycle. Исправлен только отказ голосования при одном живом участнике. |
| Научный выпуск, исследования и цена специализации | [campaignResearch.test.ts](../../tests/campaignResearch.test.ts), [campaignResearchPoints.test.ts](../../tests/campaignResearchPoints.test.ts), [campaignColonyEffects.test.ts](../../tests/campaignColonyEffects.test.ts), JSON-метрики матрицы. | Измерения ограничены 10 ownEnds для P=2 и 4 ownEnds для P=3/8; оплаченный путь к научной победе не подтверждён в браузере. |
| Размер оборудования и миниатюризация | [campaignCombatTechnologies.test.ts](../../tests/campaignCombatTechnologies.test.ts), [campaignRefit.test.ts](../../tests/campaignRefit.test.ts). | Изменение проекта/refit с промежуточным save/reload/load не повторялось в Н20. |
| Тактическая скорость | [campaignCombatTechnologies.test.ts](../../tests/campaignCombatTechnologies.test.ts), [conquestBattle.test.ts](../../tests/conquestBattle.test.ts). | 16 реальных resolver encounters в матрице; отдельная численная browser-матрица конструкций не проводилась. |
| Стратегическая скорость | [campaignStrategicTravel.test.ts](../../tests/campaignStrategicTravel.test.ts), [campaignTravel.test.ts](../../tests/campaignTravel.test.ts). | Полный оплаченный маршрут и reload checkpoints в рамках Н20 не повторялись. |
| Максимальная дальность полёта и топливная автономность | [campaignStrategicTravel.test.ts](../../tests/campaignStrategicTravel.test.ts), [campaignFuel.test.ts](../../tests/campaignFuel.test.ts). | Полный оплаченный маршрут/refuel и reload checkpoints в рамках Н20 не повторялись. |
| Вооружение | [campaignCombatTechnologies.test.ts](../../tests/campaignCombatTechnologies.test.ts), [conquestBattle.test.ts](../../tests/conquestBattle.test.ts), [combatSeries.test.ts](../../tests/combatSeries.test.ts). | 16 тактических боёв завершились без тактического timeout; выборка не является оценкой боевого баланса. |
| Защита: броня, корпус и щиты | [campaignCombatTechnologies.test.ts](../../tests/campaignCombatTechnologies.test.ts), [conquestBattle.test.ts](../../tests/conquestBattle.test.ts), [combatSeries.test.ts](../../tests/combatSeries.test.ts). | 16 тактических боёв завершились без тактического timeout; отдельная browser-матрица защиты не проводилась. |
| Мощность двигателей | [campaignCombatTechnologies.test.ts](../../tests/campaignCombatTechnologies.test.ts). | Отдельная оплаченная browser-матрица вариантов двигателей не проводилась. |
| Отдельная цена двигателей и других технологий | [campaignCombatTechnologies.test.ts](../../tests/campaignCombatTechnologies.test.ts), проектные и производственные quote regressions в полном suite. | Все специальные ценовые cases не проигрывались повторно в браузере. |
| Exploitable loops: двойная награда, повтор исследования, бесплатный refit/repair, refund, stacking договоров, динамический знаменатель | Связанные доменные regressions входят в полный набор 86/4111; council eligibility дополнен отдельной регрессией. | Отдельный систематический paid-loop аудит по каждому пункту не выполнен; это остаётся критерием Н20. |
| Victory paths, контригра и одновременные исходы | [campaignVictory.test.ts](../../tests/campaignVictory.test.ts) покрывает доменные условия, tie и выбывание. | Три оплаченных пути победы и контригра не пройдены в реальном браузере. |
| Собственный конструктор → оплаченный FIFO → deploy → маршрут → бой/refit | [campaignProjects.test.ts](../../tests/campaignProjects.test.ts), [campaignRefit.test.ts](../../tests/campaignRefit.test.ts); исторические проверки Н05а/Н12 — в [отчёте Н12](../2026-10-25/13-n12-equipment-refit.md). | В Н20 цепочка с изменением/удалением проекта, обеими сторонами и save/reload на каждой границе не повторена. |
| Генератор: parity, минимум/40/256, P=2..8, дома/цели, отказ/cancel/lifecycle и replacement latest-map | [galaxyGenerator.test.ts](../../tests/galaxyGenerator.test.ts), [galaxyCampaign.test.ts](../../tests/galaxyCampaign.test.ts), [conquestScene.test.ts](../../tests/conquestScene.test.ts) содержат текущие unit/scene checks. | Полный фактический CLI/browser parity и все storage failure/cancel/replace кейсы не проведены в браузере Н20. |
| Детерминизм, актуальные схемы и читатели | Все 28 runner repeat/checkpoint round-trip совпали; strict codecs и version rejection входят в полный suite. | Browser reload/load oracle для paid-путей остаётся непроверенным. |

Эта матрица отделяет существующее регрессионное покрытие от новых browser
доказательств: успешный полный suite не подменяет оплаченную интеграционную
приёмку.

## Актуализация навыков

- Обновлён [orion-project](../../.github/skills/orion-project/SKILL.md):
  добавлены фактические результаты ограниченной матрицы, корректное чтение
  `turnsExecuted`/`ownEnds` и оставшиеся критерии.
- [orion-combat](../../.github/skills/orion-combat/SKILL.md) перечитан;
  боевой resolver, формулы, тактический бюджет и корабельные правила не менялись,
  поэтому контракт навыка оставлен без правок.
- [orion-ship-design](../../.github/skills/orion-ship-design/SKILL.md) не
  менялся: в Н20 не менялись модели проектов, компонентов, установки или refit.

## Оставшиеся вопросы и следующий шаг

Н20 остаётся открытым, пока не выполнены критерии самого задания:

1. Провести actual browser paid-paths трёх побед и проверить контригру, exact
   simultaneous outcome, save/reload/load checkpoints до/после ключевых
   операций; отдельно пройти несколько сторон и paused AI.
2. Закрыть systematic exploit-loop matrix и зафиксировать все положительные,
   отрицательные и цензурированные случаи без вывода баланса из 28 партий.
3. Провести установленную generator CLI/browser parity matrix на границах
   профиля и допустимых P, включая failure/cancel/lifecycle, замену latest-map
   и save/load после замены; browser-viewport CSS390×844 проверить точно.
4. Уточнить границу «военная стратегия»: текущий baseline использует настоящую
   общую AI policy с приоритетом включённой военной цели, но не отдельный
   гарантированный rush.

Полный 54-run P=2 baseline и универсальный balance/FPS/quota не выдаются за
обязательное доказательство этой ограниченной выборки; они остаются отдельными
ограничениями. Итоговый статус в
[журнале заданий](../../plans/tasks-2026-10-09/task-status.md) — «В процессе».
