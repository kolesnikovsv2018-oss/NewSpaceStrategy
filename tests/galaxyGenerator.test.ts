import { describe, expect, it } from 'vitest';
import { generateGalaxy } from '../src/domain/galaxyGenerator';
import { canReachInitialWorld, getNearestNeutralWorlds, validateGalaxyMap } from '../src/domain/galaxyMap';
import { generateBrowserGalaxy } from '../src/utils/BrowserGalaxyGenerator';

function request(worldCount: number, participantCount: number, seed = 1) {
  return {
    worldCount,
    participantCount,
    seed,
    generatorVersion: 'galaxy-generator-v4',
    profileId: 'balanced-start-v4'
  };
}

describe('deterministic galaxy generation', () => {
  it.each([
    ['minimum', 6, 2],
    ['medium', 64, 4],
    ['maximum', 256, 8]
  ])('generates 100 checked maps for the %s profile', (_label, worldCount, participantCount) => {
    for (let seed = 1; seed <= 100; seed++) {
      const generated = generateGalaxy(request(worldCount, participantCount, seed));
      expect(generated.ok, `seed ${seed}`).toBe(true);
      if (!generated.ok) throw new Error(`seed ${seed}: ${generated.message}`);
      expect(generated.map.worlds).toHaveLength(worldCount);
      expect(generated.map.participants).toHaveLength(participantCount);
      expect(validateGalaxyMap(generated.map).ok).toBe(true);
      for (const participant of generated.map.participants) {
        const home = generated.map.worlds.find(world => world.id === participant.homeWorldId)!;
        const guaranteed = getNearestNeutralWorlds(generated.map, home.id);
        expect(guaranteed).toHaveLength(2);
        expect(guaranteed.every(world =>
          world.type === 'habitable' && canReachInitialWorld(generated.map, home.id, world.id)))
          .toBe(true);
      }
    }
  });

  it('produces canonical identical bytes for the same request and different maps for different seeds', () => {
    const first = generateGalaxy(request(40, 3, 12345));
    const repeated = generateGalaxy(request(40, 3, 12345));
    const changedSeed = generateGalaxy(request(40, 3, 12346));
    expect(first.ok && repeated.ok && changedSeed.ok).toBe(true);
    if (!first.ok || !repeated.ok || !changedSeed.ok) return;
    expect(JSON.stringify(first.map)).toBe(JSON.stringify(repeated.map));
    expect(JSON.stringify(first.map)).not.toBe(JSON.stringify(changedSeed.map));
  });

  it('gives every participant the same number of reachable habitable starter worlds', () => {
    const generated = generateGalaxy(request(48, 6, 77));
    expect(generated.ok).toBe(true);
    if (!generated.ok) throw new Error(generated.message);
    const counts = generated.map.participants.map(participant => {
      const home = generated.map.worlds.find(world => world.id === participant.homeWorldId)!;
      return getNearestNeutralWorlds(generated.map, home.id)
        .filter(world => world.type === 'habitable' && canReachInitialWorld(generated.map, home.id, world.id)).length;
    });
    expect(new Set(counts)).toEqual(new Set([2]));
  });

  it.each([2, 3, 4, 5, 6, 7, 8])('keeps guaranteed nearest worlds valid for participant count %i', participantCount => {
    for (let seed = 1; seed <= 20; seed++) {
      const generated = generateGalaxy(request(participantCount * 5, participantCount, seed));
      expect(generated.ok, `participants ${participantCount}, seed ${seed}`).toBe(true);
      if (!generated.ok) throw new Error(generated.message);

      const reordered = {
        ...generated.map,
        participants: [...generated.map.participants].reverse(),
        worlds: [...generated.map.worlds].reverse()
      };
      expect(validateGalaxyMap(reordered).ok, `participants ${participantCount}, seed ${seed}`).toBe(true);
      for (const participant of generated.map.participants) {
        const guaranteed = getNearestNeutralWorlds(generated.map, participant.homeWorldId);
        expect(guaranteed).toHaveLength(2);
        expect(guaranteed.every(world => world.type === 'habitable' &&
          canReachInitialWorld(generated.map, participant.homeWorldId, world.id)))
          .toBe(true);
      }
    }
  });

  it.each([2, 3, 8])('browser generation supports P=%i with separate homes and nearest targets', participantCount => {
    const worldCount = Math.max(6, participantCount * 3);
    const generated = generateBrowserGalaxy(worldCount, 41, participantCount);
    expect(generated.ok).toBe(true);
    if (!generated.ok) throw new Error(generated.message);
    expect(generated.map.participants).toHaveLength(participantCount);
    expect(new Set(generated.map.participants.map(participant => participant.homeWorldId)).size).toBe(participantCount);
    for (const participant of generated.map.participants) {
      expect(getNearestNeutralWorlds(generated.map, participant.homeWorldId)).toHaveLength(2);
    }
  });

  it('rejects impossible counts, malformed requests and unsupported profile versions', () => {
    expect(generateGalaxy(request(5, 2))).toMatchObject({
      ok: false,
      code: 'START_CONSTRAINTS_UNSATISFIED'
    });
    expect(generateGalaxy(request(257, 2))).toMatchObject({ ok: false, code: 'INVALID_REQUEST' });
    expect(generateGalaxy(request(6, 9))).toMatchObject({ ok: false, code: 'INVALID_REQUEST' });
    expect(generateGalaxy({ ...request(6, 2), extra: true })).toMatchObject({
      ok: false,
      code: 'INVALID_REQUEST'
    });
    expect(generateGalaxy({ ...request(6, 2), profileId: 'unknown' })).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_PROFILE'
    });
    expect(generateGalaxy({ ...request(6, 2), generatorVersion: 'future' })).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_GENERATOR_VERSION'
    });
  });
});
