# 04 — Н17.8: сводная приёмка многосторонней кампании

- Дата: 2026-12-07
- Пункт плана: Н17.8 и родительский Н17
- Статус: выполнено в границах задания
- Контракт: [CAMPAIGN_MULTI_FACTION](../../docs/CAMPAIGN_MULTI_FACTION.md)

## Цель и границы

Свести результаты Н17.1–Н17.7 с текущим кодом, повторно выполнить полную
регрессионную проверку и принять браузерный UI на desktop/mobile, включая
отложенную проверку дипломатии. Новые политики боя, победы и баланс AI не
входили в задачу.

Каталог отчёта соответствует фактической дате выполнения — 2026-12-07.
Запрошенная ранее дата `reports/2026-12-06` не использована для датирования
более поздней работы.

## Матрица приёмки родительского Н17

Все перечисленные ниже автоматизированные регрессии повторно вошли в полный
текущий `yarn test` (83 файла/4078 тестов). Подробные численные baseline
результаты из предыдущих этапов помечены ссылками на их отчёты и не выдаются
за новые запуски.

| Критерий | Фактический результат и свидетельство |
| --- | --- |
| P=2 сохраняет принятую механику; P=3 и P=max развивают каждую сторону один раз за цикл | Регрессии расписания и многостороннего состояния повторно прошли: [campaignSchedule.test.ts](../../tests/campaignSchedule.test.ts), [conquestParticipants.test.ts](../../tests/conquestParticipants.test.ts), [campaignDiplomacy.test.ts](../../tests/campaignDiplomacy.test.ts). Дополнительные измеренные P=3/8 baseline прогоны — в [отчёте Н17.7](./03-n17-7-diagnostics-ai-control.md), P=2 там проверена выборочно, не полной матрицей. |
| Elimination, пропуск, конец раунда, истечение договора; load не запускает scheduler | Полный suite повторно проверил расписание, договоры и lifecycle: [campaignSchedule.test.ts](../../tests/campaignSchedule.test.ts), [campaignDiplomacy.test.ts](../../tests/campaignDiplomacy.test.ts), [conquest.test.ts](../../tests/conquest.test.ts), [conquestScene.test.ts](../../tests/conquestScene.test.ts). В браузере save/reload/load выполнялся явным действием; отдельный автоматический запуск AI при загрузке не наблюдался. |
| Человек не командует чужим AI; observer не меняет active/control | Повторно прошли [campaignControl.test.ts](../../tests/campaignControl.test.ts) и [conquestScene.test.ts](../../tests/conquestScene.test.ts); браузерные действия и наблюдатель проверялись через UI. Детали controller/ticket контракта — в [отчёте Н17.5](./02-n17-5-controllers-ai.md). |
| Каталоги проектов/оборудования принадлежат стороне и сохраняются без смешивания | Повторно прошли регрессии [campaignProjects.test.ts](../../tests/campaignProjects.test.ts), [conquestScene.test.ts](../../tests/conquestScene.test.ts) и текущий полный suite. Результаты Н17.1/Н17.5 по own-view и сохранению остаются в [контракте](../../docs/CAMPAIGN_MULTI_FACTION.md) и [отчёте Н17.5](./02-n17-5-controllers-ai.md). |
| Три и более стороны во встрече; treaty graph, timeout, потери, operations/groups и легальный capture | Повторно прошли [conquestBattle.test.ts](../../tests/conquestBattle.test.ts), [conquestParticipants.test.ts](../../tests/conquestParticipants.test.ts), [conquest.test.ts](../../tests/conquest.test.ts) и дипломатические регрессии. Encounter policy — последовательные реальные парные бои; одновременный бой не заявляется. |
| Перестановка входных массивов и зеркальные старты сохраняют policy/streams в заданных пределах | Regression suites [conquestParticipants.test.ts](../../tests/conquestParticipants.test.ts), [conquestBaseline.test.ts](../../tests/conquestBaseline.test.ts), [conquestBaselineTrace.test.ts](../../tests/conquestBaselineTrace.test.ts) повторно прошли в полном suite. Новые P=3/8 direct/mirror численные прогоны в Н17.8 не запускались; см. [отчёт Н17.7](./03-n17-7-diagnostics-ai-control.md). |
| Save/load на каждом участнике, в пути и перед встречей даёт следующий ожидаемый state | Полный suite повторно выполнил доменные, scene и baseline round-trip регрессии: [conquest.test.ts](../../tests/conquest.test.ts), [conquestScene.test.ts](../../tests/conquestScene.test.ts), [conquestBaseline.test.ts](../../tests/conquestBaseline.test.ts). Actual Chromium также прошёл UI save/reload/load на P=3. |
| Генерация/start/save/load P=2/3/max: отдельный дом для каждого, две стартовые цели; ошибка/отмена не теряют партию, load не генерирует карту | Повторно прошли [galaxyMap.test.ts](../../tests/galaxyMap.test.ts), [galaxyGenerator.test.ts](../../tests/galaxyGenerator.test.ts), [galaxyCampaign.test.ts](../../tests/galaxyCampaign.test.ts) и scene-регрессии. Browser P=3 проверен на обеих раскладках; P=2/8 generation cases повторно представлены автоматизированными тестами, не новым browser-run. |
| Browser UI: 1280×720 и 390×844, pointer/keyboard, длинные имена, ошибки, cancel/reentry, local+AI, дипломатия | Actual Chromium проверил desktop 1280×720 и mobile 390×844: P=3 с несколькими AI и local-вариант, вкладку/диалог дипломатии, pointer/Escape, отмену новой партии, повреждённое сохранение, save/reload/load и длинное имя в валидном save fixture. При финальном mobile smoke — один canvas и 0 page/console ошибок; повторная desktop-загрузка — один canvas и 0 page/console ошибок. Заглушки Phaser не выдавались за browser test. |

### Ограничение baseline

Полная 54-run P=2 baseline-матрица не запускалась. Н17.7 выполнил шесть
выборочных P=2 current-ai direct/mirror случаев на 40 мирах; это не
экстраполируется на полный набор seed/режимов. Н17.8 повторно исполнил полный
регрессионный suite и интеграционные acceptance-сценарии, но не
диагностический baseline-runner. Полный AI-баланс, универсальная
завершаемость, FPS, storage quota и physical touch не принимались.

## Изменения и решения

- [ConquestScene.ts](../../src/scenes/ConquestScene.ts): статус участника
на mobile теперь ограничивается доступной шириной через существующий
`fitText`, чтобы длинное имя не переносилось на строку казны.
- [conquestScene.test.ts](../../tests/conquestScene.test.ts): добавлена
регрессия длинного имени в mobile-раскладке.
- Документация синхронизирована с принятыми фактами P=2..8 и форматами
save20/rules17/rulesSnapshot13; ограничения P=2 baseline сохранены.
- Обновлены [orion-project](../../.github/skills/orion-project/SKILL.md),
план и журнал статусов. Навыки `orion-combat` и `orion-ship-design`
проверены по области задачи и не менялись.

## Проверки

| Проверка | Результат |
| --- | --- |
| `yarn test tests/conquestScene.test.ts` | 87/87 целевых тестов прошли после mobile-исправления. |
| `yarn test` | 83 файла, 4078 тестов прошли; 140.77 s. |
| `yarn typecheck` | Успешно, strict TypeScript для приложения, CLI и тестов. |
| `yarn build` | Успешно, 177 модулей; известное предупреждение Vite о чанке >500 kB сохраняется. |
| Actual Chromium | Desktop 1280×720 и mobile 390×844; перечисленные UI сценарии пройдены. Финальные smoke: один canvas и 0 page/console errors на обоих профилях. |
| Desktop CDP harness | Предшествующий сценарий завершился ошибкой собственного финального assert: `invalidStayed` не объявлен, уже после успешного UI save/load. Это ошибка тестового harness, не приложения; последующая проверка desktop reload прошла с одним canvas и без page/console ошибок. |
| `git diff --check` | Пройдено после обновления документов и отчёта. |

## Актуализация навыков

Обновлён `orion-project`: текущий статус Н17, тестовые результаты, фактическая
браузерная приёмка, ограничение baseline и следующий этап Н18. Проверены
`orion-combat`, `orion-ship-design`, `orion-skill-maintenance` и
`orion-task-report`; первые два не затронуты и остаются актуальными.

## Оставшиеся вопросы и следующий шаг

Блокирующих вопросов для закрытия Н17 нет. Н18 — следующий допустимый этап.
Если потребуется измерить полный P=2 AI baseline, это отдельная
диагностическая задача; она не должна называться универсальной гарантией
баланса или завершаемости.
