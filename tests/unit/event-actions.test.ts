import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventSlugTakenError, SponsorNotFoundError } from '@/server/lib/errors';

/**
 * B5 event form actions, for the presenting sponsor (Canvas 6, N11): the
 * select reaches the service as an id or null, and a sponsor deleted while
 * the form was open lands beside the select with what was typed kept. The
 * service is mocked.
 */
const requireAdmin = vi.fn();
const createEvent = vi.fn();
const updateEvent = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/session', () => ({ requireAdmin: () => requireAdmin() }));
vi.mock('@/server/container', () => ({ eventsService: { createEvent, updateEvent } }));

const { createEventAction, updateEventAction } =
  await import('@/app/admin/(protected)/events/actions');

const EVENT_ID = '3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f';
const SPONSOR_ID = '5f0c7a8e-2b4d-4e61-9a3f-8c1d2e3f4a5b';
const LINKED_A = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const LINKED_B = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

function form(extra: Record<string, string> = {}): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    title: 'Launch Night',
    slug: '',
    description: '',
    venue: 'ICCB Hall 4, Dhaka',
    startsAt: '2026-10-01T19:00',
    endsAt: '',
    registrationOpensAt: '',
    registrationClosesAt: '',
    presentingSponsorId: SPONSOR_ID,
    ...extra,
  })) {
    f.set(k, v);
  }
  return f;
}

beforeEach(() => {
  requireAdmin.mockReset().mockResolvedValue({ email: 'admin@example.com', role: 'admin' });
  createEvent.mockReset();
  updateEvent.mockReset();
});

describe('event form actions — presenting sponsor', () => {
  it('passes the chosen sponsor to the service; "None" is null', async () => {
    createEvent.mockResolvedValue({ id: EVENT_ID });
    await expect(createEventAction({}, form())).rejects.toThrow(
      `REDIRECT /admin/events/${EVENT_ID}/edit`,
    );
    expect(createEvent.mock.calls[0]?.[0]).toMatchObject({ presentingSponsorId: SPONSOR_ID });

    updateEvent.mockResolvedValue({ id: EVENT_ID });
    await expect(
      updateEventAction(EVENT_ID, {}, form({ presentingSponsorId: '' })),
    ).rejects.toThrow(`REDIRECT /admin/events/${EVENT_ID}/edit?saved=1`);
    expect(updateEvent.mock.calls[0]?.[1]).toMatchObject({ presentingSponsorId: null });
  });

  it('a sponsor deleted meanwhile is refused beside the select, input kept', async () => {
    updateEvent.mockRejectedValue(new SponsorNotFoundError(SPONSOR_ID));
    const state = await updateEventAction(EVENT_ID, {}, form());
    expect(state).toEqual({
      error: 'That sponsor has been deleted. Choose another, or None.',
      field: 'presentingSponsorId',
      values: expect.objectContaining({ title: 'Launch Night', presentingSponsorId: SPONSOR_ID }),
    });

    createEvent.mockRejectedValue(new SponsorNotFoundError(SPONSOR_ID));
    expect((await createEventAction({}, form())).field).toBe('presentingSponsorId');
  });

  it('a value that is not a sponsor id never reaches the service', async () => {
    const state = await createEventAction({}, form({ presentingSponsorId: 'kolorob' }));
    expect(state).toMatchObject({
      error: 'Choose a presenting sponsor from the list',
      field: 'presentingSponsorId',
    });
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('other errors stay in the banner, with no field', async () => {
    createEvent.mockRejectedValue(new EventSlugTakenError('launch-night'));
    const state = await createEventAction({}, form());
    expect(state.error).toBe('That URL slug is already in use');
    expect(state.field).toBeUndefined();

    const blank = await createEventAction({}, form({ title: ' ' }));
    expect(blank).toMatchObject({ error: 'Title is required', field: undefined });
  });
});

// ADR-101: the Sponsors card's ticks are a repeated field, read with getAll.
describe('event form actions — sponsor links', () => {
  function ticked(ids: string[], extra: Record<string, string> = {}): FormData {
    const f = form(extra);
    for (const id of ids) f.append('sponsorIds', id);
    return f;
  }

  it('passes every ticked sponsor, not only the last; none ticked is an empty set', async () => {
    createEvent.mockResolvedValue({ id: EVENT_ID });
    await expect(createEventAction({}, ticked([LINKED_A, LINKED_B]))).rejects.toThrow('REDIRECT');
    expect(createEvent.mock.calls[0]?.[0]).toMatchObject({ sponsorIds: [LINKED_A, LINKED_B] });

    updateEvent.mockResolvedValue({ id: EVENT_ID });
    await expect(updateEventAction(EVENT_ID, {}, ticked([]))).rejects.toThrow('REDIRECT');
    expect(updateEvent.mock.calls[0]?.[1]).toMatchObject({ sponsorIds: [] });
  });

  it('a tick that is not a sponsor id never reaches the service, marked beside the ticks', async () => {
    const state = await createEventAction({}, ticked([LINKED_A, 'kolorob']));
    expect(state).toMatchObject({
      error: 'Choose sponsors from the list',
      field: 'sponsorIds',
      // Only ids are echoed back to re-seed the ticks.
      values: expect.objectContaining({ sponsorIds: [LINKED_A] }),
    });
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('refuses more than the cap', async () => {
    const many = Array.from(
      { length: 25 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    const state = await createEventAction({}, ticked(many));
    expect(state).toMatchObject({
      error: 'An event can show at most 24 sponsors',
      field: 'sponsorIds',
    });
    expect(state.values?.sponsorIds).toEqual(many.slice(0, 24));
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('a linked sponsor deleted meanwhile is marked beside the ticks, the ticks kept', async () => {
    updateEvent.mockRejectedValue(new SponsorNotFoundError(LINKED_B));
    const state = await updateEventAction(EVENT_ID, {}, ticked([LINKED_A, LINKED_B]));
    expect(state).toEqual({
      error: 'One of the ticked sponsors has been deleted. Reload the page and tick them again.',
      field: 'sponsorIds',
      values: expect.objectContaining({ sponsorIds: [LINKED_A, LINKED_B] }),
    });
  });
});

// ADR-055: the "hide how many tickets are left" box reaches the service, and a
// refused form re-seeds it as ticked so a save never silently drops it.
describe('event form actions — hide availability', () => {
  it('ticked reaches the service as true; unticked as false', async () => {
    createEvent.mockResolvedValue({ id: EVENT_ID });
    await expect(createEventAction({}, form({ hideAvailability: 'on' }))).rejects.toThrow(
      'REDIRECT',
    );
    expect(createEvent.mock.calls[0]?.[0]).toMatchObject({ hideAvailability: true });

    updateEvent.mockResolvedValue({ id: EVENT_ID });
    await expect(updateEventAction(EVENT_ID, {}, form())).rejects.toThrow('REDIRECT');
    expect(updateEvent.mock.calls[0]?.[1]).toMatchObject({ hideAvailability: false });
  });

  it('a refused form keeps the box as it was submitted', async () => {
    const ticked = await createEventAction({}, form({ hideAvailability: 'on', title: ' ' }));
    expect(ticked.values?.hideAvailability).toBe(true);
    const unticked = await createEventAction({}, form({ title: ' ' }));
    expect(unticked.values?.hideAvailability).toBe(false);
  });
});
