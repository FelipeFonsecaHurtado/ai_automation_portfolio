import { test } from "node:test";
import assert from "node:assert/strict";
import { withRetry } from "../src/retry.ts";
import { ProviderError } from "../src/types.ts";

const noSleep = async () => {};

test("reintenta ante 5xx y devuelve el resultado cuando funciona", async () => {
  let calls = 0;
  const result = await withRetry(
    async () => {
      calls++;
      if (calls < 3) throw new ProviderError(502, "Bad Gateway");
      return "ok";
    },
    { sleep: noSleep },
  );
  assert.equal(result, "ok");
  assert.equal(calls, 3);
});

test("NO reintenta ante 4xx (403, 409, 422)", async () => {
  for (const status of [403, 409, 422]) {
    let calls = 0;
    await assert.rejects(
      withRetry(
        async () => {
          calls++;
          throw new ProviderError(status, "no");
        },
        { sleep: noSleep },
      ),
      (e: ProviderError) => e.status === status,
    );
    assert.equal(calls, 1, `status ${status}`);
  }
});

test("se rinde tras el máximo de intentos y lanza el último error", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(
      async () => {
        calls++;
        throw new ProviderError(500, "falla");
      },
      { attempts: 3, sleep: noSleep },
    ),
    (e: ProviderError) => e.status === 500,
  );
  assert.equal(calls, 3);
});

test("la espera crece al doble en cada reintento", async () => {
  const waits: number[] = [];
  await assert.rejects(
    withRetry(
      async () => {
        throw new ProviderError(503, "x");
      },
      { attempts: 4, baseDelayMs: 100, sleep: async (ms) => void waits.push(ms) },
    ),
  );
  assert.deepEqual(waits, [100, 200, 400]);
});

test("un error que no es del proveedor no se reintenta", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(
      async () => {
        calls++;
        throw new TypeError("bug");
      },
      { sleep: noSleep },
    ),
    TypeError,
  );
  assert.equal(calls, 1);
});
