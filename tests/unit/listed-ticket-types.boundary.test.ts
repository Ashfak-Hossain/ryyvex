import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR-098, Invariant 5: a listed-only event's prices are display rows.
 * Nothing that sells, holds, discounts, issues or scans may read them, so
 * none of those modules may import the listed ticket types code at all.
 */
const ROOT = join(__dirname, '..', '..', 'src', 'server');
const SELLING = [
  'services/orders.service.ts',
  'services/fulfilment.service.ts',
  'services/inventory.service.ts',
  'services/promo-codes.service.ts',
  'services/tickets.service.ts',
  'services/door.service.ts',
  'services/reports.service.ts',
  'services/dashboard.service.ts',
  'repositories/orders.repository.ts',
  'repositories/inventory.repository.ts',
  'repositories/tickets.repository.ts',
  'repositories/promo-codes.repository.ts',
  'repositories/door.repository.ts',
  'repositories/reports.repository.ts',
];

describe('listed ticket types stay display-only', () => {
  it.each(SELLING)('%s never imports listed ticket types', (file) => {
    const source = readFileSync(join(ROOT, file), 'utf8');
    expect(source).not.toMatch(/listed-ticket-types|listedTicketTypes/);
  });

  it('the list above still names real files', () => {
    const services = readdirSync(join(ROOT, 'services'));
    const repositories = readdirSync(join(ROOT, 'repositories'));
    for (const file of SELLING) {
      const [dir, name] = file.split('/');
      expect(dir === 'services' ? services : repositories).toContain(name);
    }
  });
});
