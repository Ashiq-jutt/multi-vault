import { InstanceRuntime } from '../runtime/InstanceRuntime';
import type { AppInstance } from '../types/domain';

jest.mock('../runtime/partition', () => ({
  partitions: {
    prepare: jest.fn().mockResolvedValue(true),
    clear: jest.fn().mockResolvedValue(true),
  },
}));

function makeInstance(id: string, keepWarm = false): AppInstance {
  return {
    id,
    serviceId: 'service',
    customUrl: null,
    spaceId: null,
    label: `Instance ${id}`,
    accountLabel: null,
    iconKey: 'globe',
    accentColor: '#5B5BD6',
    partitionKey: `mv_${id.padEnd(8, '0')}`,
    isFavorite: false,
    isArchived: false,
    isPrivate: false,
    isHidden: false,
    requiresBiometric: false,
    position: 0,
    launchCount: 0,
    lastUsedAt: null,
    expiresAt: null,
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    settings: { keepWarm } as AppInstance['settings'],
  };
}

describe('InstanceRuntime', () => {
  beforeEach(() => InstanceRuntime.releaseAll());

  it('keeps an acquired instance warm', async () => {
    await InstanceRuntime.acquire(makeInstance('a'));
    expect(InstanceRuntime.isWarm('a')).toBe(true);
  });

  it('bounds memory by evicting the least recently used container', async () => {
    // MAX_WARM_INSTANCES is 3; a fourth acquisition must not grow the set.
    for (const id of ['a', 'b', 'c', 'd']) {
      await InstanceRuntime.acquire(makeInstance(id));
    }

    expect(InstanceRuntime.getWarmContainers().length).toBeLessThanOrEqual(3);
    // The oldest is the one that goes.
    expect(InstanceRuntime.isWarm('a')).toBe(false);
    expect(InstanceRuntime.isWarm('d')).toBe(true);
  });

  it('wipes the partition when an instance is set to clear on exit', async () => {
    const { partitions } = require('../runtime/partition');
    const instance = makeInstance('temp');

    await InstanceRuntime.acquire(instance);
    InstanceRuntime.release(instance.id, {
      clearOnExit: true,
      partitionKey: instance.partitionKey,
    });

    expect(partitions.clear).toHaveBeenCalledWith(instance.partitionKey);
    expect(InstanceRuntime.isWarm(instance.id)).toBe(false);
  });

  it('drops all but the most recent container on a memory warning', async () => {
    for (const id of ['a', 'b', 'c']) {
      await InstanceRuntime.acquire(makeInstance(id));
    }

    InstanceRuntime.handleMemoryWarning();

    expect(InstanceRuntime.getWarmContainers()).toHaveLength(1);
    expect(InstanceRuntime.isWarm('c')).toBe(true);
  });
});
