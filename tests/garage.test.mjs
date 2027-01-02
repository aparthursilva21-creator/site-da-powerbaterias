import assert from 'node:assert/strict'
import { test } from 'node:test'
import { evaluateCompatibility, matchingVehicles, selectApplication } from '../src/client/compatibility.js'
import vehicles from '../src/data/vehicles.json' with { type: 'json' }
import applications from '../src/data/compatibility.json' with { type: 'json' }
import products from '../src/data/products.json' with { type: 'json' }

const application = {
  id: 'fixture',
  sources: [{ url: 'https://example.invalid/fixture' }],
  checkedAt: '2026-01-01',
  exact: true,
  candidates: ['example-efb'],
  startStop: 'sim',
  requirements: {
    voltage: 12,
    technology: 'EFB',
    minimumCapacityAh: 58,
    minimumCca: 440,
    ccaStandard: 'EN',
    maxDimensionsMm: { length: 242, width: 175, height: 190 }
  }
}
const battery = {
  id: 'example-efb',
  voltage: 12,
  technology: 'EFB',
  capacityAh: 60,
  cca: 460,
  ccaStandard: 'EN',
  dimensionsMm: { length: 242, width: 175, height: 190 }
}
const startStop = { startStop: 'sim' }

test('um registro exato e verificável pode apontar compatibilidade', () => {
  assert.equal(evaluateCompatibility(application, battery, startStop).status, 'compatible')
})

test('tensão, tecnologia, capacidade, corrente e dimensões podem desqualificar a aplicação', () => {
  for (const change of [
    { voltage: 24 },
    { technology: 'Convencional' },
    { capacityAh: 45 },
    { cca: 300 },
    { dimensionsMm: { length: 280, width: 175, height: 190 } }
  ]) {
    assert.equal(evaluateCompatibility(application, { ...battery, ...change }, startStop).status, 'incompatible')
  }
})

test('dados parciais ou documentos ausentes não viram compatibilidade inferida', () => {
  assert.equal(evaluateCompatibility({ ...application, exact: false }, battery, startStop).status, 'confirm')
  assert.equal(evaluateCompatibility(application, { ...battery, id: 'another' }, startStop).status, 'confirm')
  assert.equal(evaluateCompatibility({ ...application, sources: [] }, battery, startStop).status, 'unknown')
  assert.equal(evaluateCompatibility(application, battery, { startStop: 'não' }).status, 'unknown')
  assert.equal(evaluateCompatibility(null, battery, startStop).status, 'unknown')
})

test('marca, modelo e ano são selecionados no mesmo conjunto de veículos', () => {
  const onix = matchingVehicles(vehicles, { type: 'Carro', brand: 'Chevrolet', model: 'Onix', year: 2024 })
  assert.ok(onix.length)
  assert.ok(onix.every((vehicle) => vehicle.year === '2024' && vehicle.model === 'Onix'))
  assert.deepEqual(matchingVehicles(vehicles, { type: 'Moto', brand: 'Chevrolet' }), [])
})

test('base publicada liga veículos e baterias a fontes técnicas datadas', () => {
  const byId = new Map(applications.map((item) => [item.id, item]))
  const productIds = new Set(products.map((item) => item.id))
  assert.equal(byId.size, applications.length, 'IDs de aplicação únicos')
  for (const vehicle of vehicles) {
    for (const id of vehicle.applicationIds) {
      assert.ok(byId.has(id), `Aplicação desconhecida: ${id}`)
    }
  }
  for (const entry of applications) {
    assert.match(entry.checkedAt, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(entry.sources.length > 0, entry.id)
    for (const source of entry.sources) assert.equal(new URL(source.url).protocol, 'https:')
    for (const id of entry.candidates) assert.ok(productIds.has(id), `Produto desconhecido: ${id}`)
  }

  const [tracker] = matchingVehicles(vehicles, {
    brand: 'Chevrolet', model: 'Tracker', year: '2023', engine: '1.0 Turbo', version: 'LT automático'
  })
  assert.equal(selectApplication(applications, tracker, 'sim')?.id, 'tracker-lt23-com-start-stop')
  assert.equal(selectApplication(applications, tracker, 'não')?.id, 'tracker23-sem-start-stop')
})

test('encaixe físico isolado exige vínculo explícito na fonte e não prevalece sobre divergências', () => {
  const fit = { ...application, candidates: [], physicalFitOnly: [battery.id] }
  assert.equal(evaluateCompatibility(fit, battery, startStop).status, 'fitOnly')
  assert.equal(evaluateCompatibility(fit, { ...battery, voltage: 24 }, startStop).status, 'incompatible')
  assert.equal(evaluateCompatibility(fit, { ...battery, dimensionsMm: null }, startStop).status, 'confirm')
})

test('conferir polaridade, fixação, terminais e dados ausentes mesmo em registros exatos', () => {
  for (const key of ['polarity', 'fixation', 'terminalType', 'terminalPosition']) {
    const checked = { ...application, requirements: { ...application.requirements, [key]: 'A' } }
    assert.equal(evaluateCompatibility(checked, battery, startStop).status, 'confirm')
    assert.equal(evaluateCompatibility(checked, { ...battery, [key]: 'B' }, startStop).status, 'incompatible')
  }
  assert.equal(evaluateCompatibility(application, { ...battery, ccaStandard: 'SAE' }, startStop).status, 'confirm')
  assert.equal(evaluateCompatibility({ ...application, checkedAt: 'inválido' }, battery, startStop).status, 'unknown')
})

test('o download comprimido preserva a geometria e as peças independentes do GLB', async () => {
  const { readFile } = await import('node:fs/promises')
  const { gunzipSync } = await import('node:zlib')
  const model = new URL('../dist/assets/models/power-executive.glb', import.meta.url)
  const original = await readFile(model)
  const compressed = await readFile(new URL(model.href + '.gz'))
  assert.ok(compressed.length < original.length)
  assert.deepEqual(gunzipSync(compressed), original)
  assert.equal(original.toString('ascii', 0, 4), 'glTF')
  const data = JSON.parse(original.toString('utf8', 20, 20 + original.readUInt32LE(12)))
  assert.equal(data.asset.extras.title, 'Executive Sedan')
  assert.equal(data.asset.extras.license, 'CC BY 4.0')
  const hood = data.nodes.find(node => node.name === 'Hood')
  assert.equal(data.accessors[data.meshes[hood.mesh].primitives[0].indices].count, 1530 * 3)
  for (const part of ['Forged', 'Intake', 'Louvers', 'Splitter']) {
    assert.ok(data.meshes.some(mesh => mesh.primitives.some(p => data.materials[p.material].name === part)), part)
  }
  for (const name of ['Hood', 'Body', 'Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
    const node = data.nodes.find(item => item.name === name)
    assert.ok(data.meshes[node.mesh].primitives.length > 0, name)
  }
})

test('piso contínuo com reflexo de faróis independente da iluminação', async () => {
  const { Scene } = await import('three')
  const { buildFloor } = await import('../src/client/showroom.js')
  const scene = new Scene()
  const floor = buildFloor(scene, -.005)
  assert.equal(scene.children.length, 1)
  const surface = scene.children[0]
  assert.equal(surface.geometry.type, 'PlaneGeometry')
  assert.equal(surface.position.y, -.005)
  assert.ok(surface.material.transparent && !surface.material.depthWrite)
  floor.light.value = .5
  assert.equal(surface.material.uniforms.light.value, .5)
  assert.equal(surface.material.uniforms.beam.value, 0)
})
