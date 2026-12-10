import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import express from 'express';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createInvestmentRouter } from '../routes/investments.js';

test('investment registration, persistence, privacy, matching and contact approval', async t => {
  // Always a separate, randomly named database; never modify the configured app database.
  const dbName = `rt_inv_test_${randomBytes(8).toString('hex')}`;
  let memory;
  const uri = process.env.INVESTMENT_TEST_MONGO_URI || (memory = await MongoMemoryServer.create()).getUri();
  const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 15000 }).asPromise();
  t.after(async () => {
    assert.match(connection.name, /^rt_inv_test_[a-f0-9]{16}$/);
    await connection.dropDatabase();
    await connection.close();
    await memory?.stop();
  });
  const app = express();
  app.use(express.json());
  app.use('/api/investments', createInvestmentRouter({ connection,
    env: { NODE_ENV: 'test', SESSION_SECRET: randomBytes(48).toString('hex') } }));
  await Promise.all(Object.values(connection.models).map(model => model.init()));
  const owner = request.agent(app), investor = request.agent(app), stranger = request.agent(app);
  const post = (agent, route, data) => agent.post('/api/investments' + route).set('X-RiadaTech-Request', '1').send(data);
  const get = (agent, route) => agent.get('/api/investments' + route);
  const patch = (agent, id, status) => agent.patch('/api/investments/requests/' + id).set('X-RiadaTech-Request', '1').send({ status });
  const common = { fullName: 'Integration Test', phone: 'TEST ONLY', password: randomBytes(16).toString('hex'), consent: true };
  const ownerData = { ...common, email: 'owner@example.invalid', role: 'owner', businessName: 'Test project',
    sector: 'Technology', location: 'Duqm', stage: 'Startup', amount: 5000,
    description: 'Disposable integration test project', purpose: 'Test funding', shareWithInvestors: true };
  const investorData = { ...common, email: 'investor@example.invalid', role: 'investor', investorType: 'Individual',
    sectors: ['Technology'], locations: ['Duqm'], minAmount: 1000, maxAmount: 10000,
    experience: 'New investor', preferences: 'Test preferences' };
  await get(stranger, '/projects').expect(401);
  await post(owner, '/register', { ...ownerData, consent: false }).expect(400);
  await post(owner, '/register', { ...ownerData, shareWithInvestors: false }).expect(400);
  await post(owner, '/register', { ...ownerData, amount: -1 }).expect(400);
  const registered = await post(owner, '/register', ownerData).expect(201);
  assert.equal(registered.body.authenticated, true);
  assert.equal(registered.body.token, undefined);
  assert.match(registered.headers['set-cookie'][0], /HttpOnly/);
  assert.equal((await get(owner, '/session').expect(200)).body.role, 'owner');
  await get(owner, '/projects').expect(403);
  await post(investor, '/register', { ...investorData, maxAmount: 500 }).expect(400);
  await post(investor, '/register', investorData).expect(201);
  await post(stranger, '/register', { ...investorData, email: 'stranger@example.invalid' }).expect(201);
  const projects = (await get(investor, '/projects').expect(200)).body;
  assert.equal(projects.length, 1);
  assert.equal(projects[0].score, 100);
  assert.equal(projects[0].email, ownerData.email);
  assert.equal(projects[0].hash, undefined);
  assert.equal(projects[0].password, undefined);
  assert.equal((await get(investor, '/matches').expect(200)).body[0].id, projects[0].id);
  const privateMatches = (await get(owner, '/matches').expect(200)).body;
  assert.ok(privateMatches.length > 0);
  assert.equal(privateMatches[0].email, undefined);
  await post(investor, '/requests', { to: projects[0].id }).expect(200);
  await post(investor, '/requests', { to: projects[0].id }).expect(200);
  const incoming = (await get(owner, '/requests').expect(200)).body;
  assert.equal(incoming.length, 1);
  assert.equal(incoming[0].incoming, true);
  assert.equal(incoming[0].contact, undefined);
  await patch(stranger, incoming[0].id, 'accepted').expect(404);
  await patch(investor, incoming[0].id, 'accepted').expect(404);
  await patch(owner, incoming[0].id, 'accepted').expect(200);
  assert.equal((await get(owner, '/requests').expect(200)).body[0].contact.email, investorData.email);
  assert.equal((await get(investor, '/requests').expect(200)).body[0].contact.email, ownerData.email);
  await patch(owner, 'invalid-id', 'accepted').expect(400);
  await post(owner, '/logout', {}).expect(200);
  assert.equal((await get(owner, '/session').expect(200)).body.authenticated, false);
  await get(owner, '/requests').expect(401);
  await post(owner, '/login', { email: ownerData.email, password: 'incorrect' }).expect(401);
  await post(owner, '/login', ownerData).expect(200);
  assert.equal((await get(owner, '/requests').expect(200)).body[0].status, 'accepted');
  await request(app).post('/api/investments/login').send(ownerData).expect(403);
  await request(app).post('/api/investments/login').set('X-RiadaTech-Request', '1').set('Origin', 'https://untrusted.example').send(ownerData).expect(403);
});
