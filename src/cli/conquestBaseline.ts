import { writeFile } from 'node:fs/promises';
import { baselineMatrix, integratedAcceptanceMatrix, multiFactionBaselineMatrix, runBaseline, summarizeBaseline, verifyBaseline,
  BASELINE_VERSION, type BaselineInput, type BaselineRun } from '../diagnostics/conquestBaseline';

export async function main(args: string[]): Promise<number> {
  if (args.length === 1 && args[0] === '--help') {
    console.log('yarn baseline:conquest --output <new-file.json> [--participants 3|8]\n' +
      'yarn baseline:conquest --acceptance --output <new-file.json>\n' +
      'P=2: 54 оплаченные партии до200 слотов + 4 boundary до8; формат/горизонт P=2 сохранены.\n' +
      'P=3/8: direct+mirror, по100 собственных ходов участнику при отсутствии завершения.\n' +
      'Н20: 24 ручных P=2 сценария (4 стратегии × 3 карты × direct/mirror) и 4 generated P=3/8; файл не перезаписывается.');
    return 0;
  }
  let participantCount = 2;
  let acceptance = false;
  let output: string;
  if (args.length === 3 && args[0] === '--acceptance' && args[1] === '--output') {
    acceptance = true;
    output = args[2];
  } else if (args.length === 2 && args[0] === '--output') {
    output = args[1];
  } else if (args.length === 4 && args[0] === '--participants' &&
    (args[1] === '3' || args[1] === '8') && args[2] === '--output') {
    participantCount = Number(args[1]);
    output = args[3];
  } else {
    console.error('Требуется --output <new-file.json> [--participants 3|8] или --acceptance --output <new-file.json>');
    return 1;
  }
  if (!output.endsWith('.json')) {
    console.error('Выходной путь должен оканчиваться на .json');
    return 1;
  }
  const matrix: BaselineInput[] = acceptance ? integratedAcceptanceMatrix() : participantCount === 2
    ? baselineMatrix() : multiFactionBaselineMatrix().filter(input => input.participantCount === participantCount);
  const runs: BaselineRun[] = [];
  const verification: { id: string; repeat: 'passed'; roundTrip: 'passed' | 'no-checkpoint-before-stop' }[] = [];
  for (const input of matrix) {
    const run = runBaseline(input);
    verification.push({ id: input.id, ...verifyBaseline(run) });
    runs.push(run);
    const ownEnds = Object.entries(run.metrics).map(([id, metric]) => `${id}=${metric.ownEnds}`).join(', ');
    console.error(`${input.id}: ${run.status}, слотов ${run.turnsExecuted}, ownEnds ${ownEnds}, боёв ${run.battles.length}`);
  }
  await writeFile(output, JSON.stringify({ format: 'orion-conquest-baseline', schemaVersion: BASELINE_VERSION,
    ...(acceptance ? { acceptanceMatrix: 'n20-integrated-v1' } : {}),
    summary: summarizeBaseline(runs), verification, runs }, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
  console.log(JSON.stringify(summarizeBaseline(runs), null, 2));
  return runs.some(run => run.status === 'executor-error') ? 1 : 0;
}
