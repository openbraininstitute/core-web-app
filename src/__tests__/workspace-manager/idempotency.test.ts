import { readFileSync } from 'node:fs';

import { ApolloLink, gql } from '@apollo/client';
import { buildSchema, isInputObjectType, isNonNullType } from 'graphql';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { IDEMPOTENT_MUTATIONS, idempotencyLink, uuidv7 } from '@/api/workspace-manager/idempotency';

describe('IDEMPOTENT_MUTATIONS', () => {
  it('is every mutation whose input takes clientMutationId (the server requires a key)', () => {
    // assumeValidSDL: the server's `@legacy` directive is used on input fields it does not
    // declare (a server-side schema bug that does not change what this test reads).
    const schema = buildSchema(readFileSync('src/api/workspace-manager/schema.graphql', 'utf8'), {
      assumeValidSDL: true,
    });
    const fields = schema.getMutationType()?.getFields() ?? {};
    const expected = Object.values(fields)
      .filter((field) => {
        const input = field.args.find((a) => a.name === 'input')?.type;
        const named = input && isNonNullType(input) ? input.ofType : input;
        return isInputObjectType(named) && 'clientMutationId' in named.getFields();
      })
      .map((field) => field.name)
      .sort();
    expect([...IDEMPOTENT_MUTATIONS].sort()).toEqual(expected);
  });
});

describe('uuidv7', () => {
  it('is a version 7 UUID that sorts by time', () => {
    const a = uuidv7(1_700_000_000_000);
    const b = uuidv7(1_700_000_000_001);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
    expect(a.slice(0, 13).replace('-', '')).toBe(
      (1_700_000_000_000).toString(16).padStart(12, '0')
    );
  });
});

describe('idempotencyLink', () => {
  const headersOf = async (
    query: ReturnType<typeof gql>,
    context: Record<string, unknown> = {}
  ) => {
    let headers: Record<string, string> = {};
    const capture = new ApolloLink((operation) => {
      headers = operation.getContext().headers ?? {};
      return of({ data: {} });
    });
    const link = ApolloLink.from([idempotencyLink, capture]);
    await firstValueFrom(
      // biome-ignore lint/suspicious/noExplicitAny: no client is needed to run two links
      ApolloLink.execute(link, { query, context }, { client: {} as any })
    );
    return headers;
  };

  it('adds a key to a mutation that needs one', async () => {
    const headers = await headersOf(gql`
      mutation {
        assignProjectBudget(input: { projectUuid: "p", amount: "1" }) {
          processing
        }
      }
    `);
    expect(headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('reuses the key a screen passes for the same intent', async () => {
    const headers = await headersOf(
      gql`
        mutation {
          purchaseCredits(input: { virtualLabUuid: "l", quoteUuid: "q", paymentMethodId: "pm" }) {
            purchase {
              status
            }
          }
        }
      `,
      { idempotencyKey: 'same-key' }
    );
    expect(headers['Idempotency-Key']).toBe('same-key');
  });

  it('adds nothing to other mutations and to queries', async () => {
    const mutation = await headersOf(gql`
      mutation {
        updateProject(input: { virtualLabUuid: "l", projectUuid: "p" }) {
          errors {
            code
          }
        }
      }
    `);
    const query = await headersOf(gql`
      query {
        viewer {
          uuid
        }
      }
    `);
    expect(mutation['Idempotency-Key']).toBeUndefined();
    expect(query['Idempotency-Key']).toBeUndefined();
  });
});
