import { afterAll, beforeAll, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

let app: INestApplication;
const query = jest.fn<() => Promise<unknown>>();
beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({ $queryRaw: query })
    .compile();
  app = module.createNestApplication();
  await app.listen(0, '127.0.0.1');
});
afterAll(async () => app.close());

it('returns readiness and a replica header without a token', async () => {
  query.mockResolvedValueOnce([{ ready: 1 }]);
  const response = await fetch((await app.getUrl()) + '/health');
  expect(response.status).toBe(200);
  expect(response.headers.get('x-wallet-replica')).toBeTruthy();
  expect(await response.json()).toEqual({ status: 'ok' });
});

it('reports database unavailability at the HTTP boundary', async () => {
  query.mockRejectedValueOnce(new Error('private storage detail'));
  const response = await fetch((await app.getUrl()) + '/health');
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain('private storage detail');
});

it('retains the replica header when authentication rejects a GraphQL request', async () => {
  const response = await fetch((await app.getUrl()) + '/graphql');
  expect(response.status).toBe(401);
  expect(response.headers.get('x-wallet-replica')).toBeTruthy();
});
