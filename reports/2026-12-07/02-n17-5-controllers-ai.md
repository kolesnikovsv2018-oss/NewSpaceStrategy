# Н17.5 — контроллеры и последовательность AI

- Дата: 2026-12-07
- Пункт плана: Н17.5, подэтап Н17
- Статус: выполнено

## Цель и границы

Завершить последовательное управление AI-участниками, наблюдением и takeover для кампании P=2, не включая P>2. Сохранить один bounded AI-пакет на участника, cancellable ticket в сцене и неизменность расписания при takeover.

## Изменения и решения

- В [campaignControl.ts](../../src/domain/campaignControl.ts) добавлена чистая функция `getConquestAiTurnSegment`: она определяет AI-слоты от текущего активного участника до человеческого слота либо конца круга.
- В [ConquestScene.ts](../../src/scenes/ConquestScene.ts) AI-участники выполняются отдельными captured ticket’ами, последовательно и без рекурсивной синхронной цепочки. Автоматическое продолжение останавливается на границе круга. Наблюдатель отделён от active/control; AI-фаза и сообщения фильтруются по наблюдаемому активному участнику, а takeover переводит кампанию в local без хода.
- Добавлены регрессии в [campaignControl.test.ts](../../tests/campaignControl.test.ts), [conquest.test.ts](../../tests/conquest.test.ts), [conquestAi.test.ts](../../tests/conquestAi.test.ts) и [conquestScene.test.ts](../../tests/conquestScene.test.ts): сегменты, авторизация, последовательность, отмена/пауза и takeover.
- Контракт обновлён в [CAMPAIGN_MULTI_FACTION.md](../../docs/CAMPAIGN_MULTI_FACTION.md). Новых persisted-полей нет; форматы остаются save20/rules17/snapshot13.

## Проверки

| Проверка | Результат |
| --- | --- |
| `yarn test tests/campaignControl.test.ts tests/conquest.test.ts tests/conquestAi.test.ts tests/conquestScene.test.ts` | Успешно |
| `yarn test` | Успешно: 83 файла, 4062 теста |
| `yarn typecheck` | Успешно |
| `yarn build` | Успешно; сохранилось предупреждение о чанке более 500 kB |
| `git diff --check` | Успешно |
| Браузер P=2, desktop CSS 1280×720 | Ход человека запустил AI-пакет, управление вернулось человеку; takeover переключил партию в local |
| Браузер P=2, mobile CSS 390×844 | После хода человека расписание вернулось к участнику 01 на ходу 3; takeover из UI переключил управление в local без продвижения расписания |

Мобильный профиль проверялся при DPR 1.5 (browser viewport 585×1266). Полная приёмка P>2, физический touch и производительность не входили в Н17.5. P>2 остаётся выключенным до Н17.6.

## Актуализация навыков

Обновлён [orion-project](../../.github/skills/orion-project/SKILL.md): добавлен принятый контракт Н17.5, результаты проверок и актуальный следующий этап. [orion-combat](../../.github/skills/orion-combat/SKILL.md) проверен и не менялся: Н17.5 не затрагивал боевую модель.

## Оставшиеся вопросы и следующий шаг

Открытых блокеров Н17.5 нет. Следующий подэтап — Н17.6: включение P>2 на игровой границе, старт/сохранение/загрузка и проверка elimination/skip. Родительский Н17 остаётся «В процессе» до Н17.8.
