import test from 'node:test';
import assert from 'node:assert/strict';
import { playback, reveal } from '../src/client/garage-director.js';

test('a câmera se acomoda em sete segundos sem giro posterior', () => {
  assert.equal(reveal(.8).lamps, 0);
  assert.equal(reveal(1.8).lamps, 1);
  assert.deepEqual(reveal(7), {light:1, lamps:1, distance:1, arc:0, rise:0, done:true});
  assert.deepEqual(reveal(120), reveal(7));
  for (let i=1; i<=70; i++) assert.ok(reveal(i/10).arc >= reveal((i-1)/10).arc);
});

test('o relógio descarta tempo oculto, conserva pausa e cancela comandos anteriores', () => {
  const d=playback();
  d.enter('REVEAL');
  assert.equal(d.delta(20,16),0);
  assert.equal(d.delta(25,16),null);
  assert.equal(d.delta(40,16),.02);
  d.pause(true);
  d.visibility(false);
  assert.equal(d.state,'OFFSCREEN');
  d.visibility(true);
  assert.equal(d.state,'PAUSED');
  assert.equal(d.delta(12000,16),null);
  d.pause(false);
  assert.equal(d.delta(12300,16),0);
  for (const state of ['HOOD_OPENING','HOOD_CLOSING','HOOD_OPENING','MANUAL_INSPECT','RETURNING']) {
    d.enter(state);
    assert.equal(d.state,state);
    assert.equal(d.delta(13000,16),0);
  }
});
