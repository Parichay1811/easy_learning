// node --test client/src/ar/core/geometry.test.mjs
//
// The board Copy the Pattern is played on: a shape of squares on a 3 × 3 grid.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutGrid, growShape, makeRng } from './geometry.js'

const neighbours = (a, b) => {
  const [ra, ca] = [Math.floor(a / 3), a % 3]
  const [rb, cb] = [Math.floor(b / 3), b % 3]
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1
}

test('a shape is n different squares, all joined up, all on the board', () => {
  const rng = makeRng(5)
  for (let n = 1; n <= 9; n++) {
    for (let k = 0; k < 200; k++) {
      const cells = growShape(n, rng)
      assert.equal(cells.length, n)
      assert.equal(new Set(cells).size, n)
      for (const c of cells) assert.ok(c >= 0 && c < 9)
      // Joined up: every square after the first touches one before it.
      cells.slice(1).forEach((c, i) => assert.ok(cells.slice(0, i + 1).some((d) => neighbours(c, d)), cells.join(',')))
    }
  }
})

test('shapes vary from turn to turn', () => {
  const rng = makeRng(9)
  const seen = new Set()
  for (let k = 0; k < 100; k++) seen.add([...growShape(3, rng)].sort().join(','))
  assert.ok(seen.size >= 12, `${seen.size} different three-square shapes in 100 turns`)
})

test('the board fits the picture, looks square, and its tiles never touch', () => {
  const box = { minX: 0.3, maxX: 0.7, minY: 0.3, maxY: 0.7 }
  for (const [w, h] of [[1200, 900], [1280, 720], [390, 520], [520, 390]]) {
    const aspect = w / h
    for (const radius of [0.155, 0.1, 0.072]) {
      const { slots, radius: r } = layoutGrid(3, 3, box, radius, { aspect })
      assert.equal(slots.length, 9)
      const short = Math.min(w, h)
      const px = slots.map((s) => ({ x: s.x * w, y: s.y * h }))
      for (let i = 0; i < 9; i++) {
        assert.ok(px[i].x - r * short >= 0 && px[i].x + r * short <= w, `${w}×${h}: off the side`)
        assert.ok(px[i].y - r * short >= 0 && px[i].y + r * short <= h, `${w}×${h}: off the top or bottom`)
        for (let j = i + 1; j < 9; j++) {
          const d = Math.hypot(px[i].x - px[j].x, px[i].y - px[j].y)
          assert.ok(d >= 2.2 * r * short, `${w}×${h}: tiles ${i} and ${j} touch`)
        }
      }
      // Square on screen: the column step equals the row step in pixels.
      const colStep = px[1].x - px[0].x
      const rowStep = px[3].y - px[0].y
      assert.ok(Math.abs(colStep - rowStep) < 1, `${w}×${h}: ${colStep} vs ${rowStep}`)
    }
  }
})
