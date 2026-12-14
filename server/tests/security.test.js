import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { securityHeaders, rateLimit, validateAssistantMessage } from '../middleware/security.js';
import { trustedRequest } from '../middleware/trustedRequest.js';

test('security policy blocks framing and arbitrary scripts without blocking same-origin GPS', async () => {
  const app = express(); app.use(securityHeaders); app.get('/', (req,res)=>res.send('ok'));
  const r = await request(app).get('/').expect(200);
  assert.equal(r.headers['x-powered-by'],undefined);
  assert.equal(r.headers['x-frame-options'],'DENY');
  assert.equal(r.headers['x-content-type-options'],'nosniff');
  assert.match(r.headers['permissions-policy'],/geolocation=\(self\)/);
  assert.match(r.headers['content-security-policy'],/frame-ancestors 'none'/);
  assert.doesNotMatch(r.headers['content-security-policy'].split('script-src ')[1].split(';')[0],/unsafe-inline|unsafe-eval/);
});
test('request limiter rejects excess attempts and recovers after the window expires', async () => {
  let now=0;const app=express();app.use(rateLimit({limit:2,windowMs:1000,clock:()=>now}));app.post('/',(q,r)=>r.sendStatus(204));
  await request(app).post('/').expect(204);await request(app).post('/').expect(204);
  const r=await request(app).post('/').expect(429);assert.equal(r.headers['retry-after'],'1');
  now=1001;await request(app).post('/').expect(204);
});
test('legacy chat guard rejects untrusted origins and malformed/oversized messages', async () => {
  const app=express();app.use(express.json());app.post('/api/chat',trustedRequest(new Set(['https://example.test'])),validateAssistantMessage,(q,r)=>r.sendStatus(204));
  await request(app).post('/api/chat').send({message:'valid'}).expect(403);
  await request(app).post('/api/chat').set('X-RiadaTech-Request','1').set('Origin','https://evil.test').send({message:'valid'}).expect(403);
  for(const message of ['', '  ', {}, 'x'.repeat(12001)])await request(app).post('/api/chat').set('X-RiadaTech-Request','1').send({message}).expect(400);
  await request(app).post('/api/chat').set('X-RiadaTech-Request','1').send({message:'مشروع مقهى'}).expect(204);
});
