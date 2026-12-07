import { z } from 'zod';
import { generateGalaxy } from '../domain/galaxyGenerator';
import { getNearestNeutralWorlds, validateGalaxyMap, type GalaxyMap } from '../domain/galaxyMap';
import { MAX_PARTICIPANTS } from '../domain/galaxyMap';

export const CONQUEST_CONTROL_MAP_LAYOUTS = ['close-ring', 'standard-ring', 'wide-ring'] as const;
export type ConquestControlMapLayout = typeof CONQUEST_CONTROL_MAP_LAYOUTS[number];

const requestSchema = z.object({
  participantCount: z.number().int().min(2).max(MAX_PARTICIPANTS),
  seed: z.number().int().min(1).max(0xffffffff),
  layout: z.enum(CONQUEST_CONTROL_MAP_LAYOUTS)
}).strict();

const layoutParameters: Record<ConquestControlMapLayout, { radius: number; phase: number }> = {
  'close-ring': { radius: 180, phase: 0 },
  'standard-ring': { radius: 300, phase: Math.PI / 12 },
  'wide-ring': { radius: 370, phase: Math.PI / 8 }
};

export function createConquestControlMap(input: unknown): GalaxyMap {
  const request = requestSchema.parse(input);
  const worldCount = request.participantCount * 3;
  const generated = generateGalaxy({
    worldCount, participantCount: request.participantCount, seed: request.seed,
    generatorVersion: 'galaxy-generator-v4', profileId: 'balanced-start-v4'
  });
  if (!generated.ok) throw new Error(generated.message);

  const { radius, phase } = layoutParameters[request.layout];
  const positions = new Map<string, { x: number; y: number }>();
  generated.map.participants.forEach((participant, index) => {
    const angle = phase + index * 2 * Math.PI / request.participantCount;
    const home = {
      x: 500 + radius * Math.cos(angle),
      y: 500 + radius * Math.sin(angle)
    };
    positions.set(participant.homeWorldId, home);
    const targets = getNearestNeutralWorlds(generated.map, participant.homeWorldId);
    if (targets.length !== 2) throw new Error('В ручной карте отсутствуют стартовые нейтральные миры');
    positions.set(targets[0].id, {
      x: home.x + 18 * Math.cos(angle),
      y: home.y + 18 * Math.sin(angle)
    });
    positions.set(targets[1].id, {
      x: home.x - 18 * Math.sin(angle),
      y: home.y + 18 * Math.cos(angle)
    });
  });

  const candidate = {
    ...generated.map,
    worlds: generated.map.worlds.map(world => {
      const position = positions.get(world.id);
      if (!position) throw new Error(`В ручной карте нет координат для ${world.id}`);
      return { ...world, ...position };
    })
  };
  const checked = validateGalaxyMap(candidate);
  if (!checked.ok) throw new Error(checked.message);
  return checked.map;
}
