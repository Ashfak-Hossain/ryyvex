import { describe, expect, it, vi } from 'vitest';
import { ListedTicketTypeNotFoundError } from '@/server/lib/errors';
import { listedTicketTypeFormSchema } from '@/lib/validation/listed-ticket-types';
import type {
  ListedTicketTypeRecord,
  ListedTicketTypesRepository,
} from '@/server/repositories/listed-ticket-types.repository';
import { createListedTicketTypesService } from '@/server/services/listed-ticket-types.service';

const NOW = new Date('2026-12-13T06:00:00Z');

function fakeRepo(rows: ListedTicketTypeRecord[] = []): ListedTicketTypesRepository {
  return {
    listByEvent: async (eventId) => rows.filter((r) => r.eventId === eventId),
    listByEvents: async (ids) => rows.filter((r) => ids.includes(r.eventId)),
    findById: async (id) => rows.find((r) => r.id === id) ?? null,
    insert: vi.fn(async (eventId, fields) => ({
      id: 'new',
      eventId,
      ...fields,
      position: rows.length + 1,
      createdAt: NOW,
      updatedAt: NOW,
    })),
    update: vi.fn(async (eventId, id, fields) => {
      const row = rows.find((r) => r.id === id && r.eventId === eventId);
      return row ? { ...row, ...fields } : null;
    }),
    delete: vi.fn(async (eventId, id) => rows.some((r) => r.id === id && r.eventId === eventId)),
    move: vi.fn(async () => true),
  };
}

const row: ListedTicketTypeRecord = {
  id: 'l1',
  eventId: 'ev',
  name: 'Standing',
  pricePaisa: 30_000,
  note: null,
  position: 1,
  createdAt: NOW,
  updatedAt: NOW,
};

describe('listedTicketTypesService (ADR-098)', () => {
  it('trims the name and stores a blank note as null', async () => {
    const repo = fakeRepo();
    await createListedTicketTypesService(repo).create('ev', {
      name: '  Gallery ',
      pricePaisa: 50_000,
      note: '   ',
    });
    expect(repo.insert).toHaveBeenCalledWith('ev', {
      name: 'Gallery',
      pricePaisa: 50_000,
      note: null,
    });
  });

  it('update, delete and move refuse a row that does not exist', async () => {
    const svc = createListedTicketTypesService(fakeRepo([row]));
    await expect(svc.update('ev', 'nope', { name: 'x', pricePaisa: 1 })).rejects.toBeInstanceOf(
      ListedTicketTypeNotFoundError,
    );
    await expect(svc.delete('ev', 'nope')).rejects.toBeInstanceOf(ListedTicketTypeNotFoundError);
    await expect(svc.move('ev', 'nope', 'up')).rejects.toBeInstanceOf(
      ListedTicketTypeNotFoundError,
    );
  });

  it("refuses another event's row: a row id never reaches across events", async () => {
    const repo = fakeRepo([row]);
    const svc = createListedTicketTypesService(repo);
    await expect(svc.update('other', 'l1', { name: 'x', pricePaisa: 1 })).rejects.toBeInstanceOf(
      ListedTicketTypeNotFoundError,
    );
    await expect(svc.delete('other', 'l1')).rejects.toBeInstanceOf(ListedTicketTypeNotFoundError);
    await expect(svc.move('other', 'l1', 'up')).rejects.toBeInstanceOf(
      ListedTicketTypeNotFoundError,
    );
    expect(repo.move).not.toHaveBeenCalled();
  });

  it('moves an existing row', async () => {
    const repo = fakeRepo([row]);
    await createListedTicketTypesService(repo).move('ev', 'l1', 'down');
    expect(repo.move).toHaveBeenCalledWith('ev', 'l1', 'down');
  });
});

describe('listedTicketTypeFormSchema', () => {
  const parse = (input: Record<string, string>) => listedTicketTypeFormSchema.safeParse(input);

  it('turns taka into integer paisa through money.ts', () => {
    const r = parse({ name: 'Standing', priceTaka: '300', note: '' });
    expect(r.success && r.data).toEqual({ name: 'Standing', pricePaisa: 30_000, note: undefined });
    const cents = parse({ name: 'VIP', priceTaka: '799.50', note: 'Front rows' });
    expect(cents.success && cents.data.pricePaisa).toBe(79_950);
  });

  it.each([
    ['three decimals', '300.505'],
    ['a negative price', '-300'],
    ['words', 'three hundred'],
    ['empty', ''],
  ])('refuses %s', (_why, priceTaka) => {
    expect(parse({ name: 'Standing', priceTaka, note: '' }).success).toBe(false);
  });

  it('needs a name, and keeps the note short', () => {
    expect(parse({ name: '  ', priceTaka: '300', note: '' }).success).toBe(false);
    expect(parse({ name: 'S', priceTaka: '300', note: 'x'.repeat(121) }).success).toBe(false);
    expect(parse({ name: 'S', priceTaka: '300', note: 'x'.repeat(120) }).success).toBe(true);
  });
});
