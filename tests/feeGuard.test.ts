// Retest of the 8 failed synthetic expectations from the independent
// review (FS-008/009/010), at the guard layer. Run: node --test tests/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { feeEligibility, InFlightGuard, validateFeeInvoice } from '../src/lib/feeGuard.ts'

const HUB = '024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042'
const feeHex = (ckb: number) => '0x' + BigInt(Math.round(ckb * 1e8)).toString(16)

test('04 previously paid fee blocks resubmission', () => {
  assert.equal(feeEligibility({ status: 'paid', feeStatus: 'paid' }).ok, false)
})
test('05 existing pending fee blocks resubmission', () => {
  assert.equal(
    feeEligibility({ status: 'paid', feeStatus: 'pending', feePaymentHash: '0xabc' }).ok,
    false,
  )
})
test('06 unsettled sale blocks fee payment', () => {
  assert.equal(feeEligibility({ status: 'active' }).ok, false)
  assert.equal(feeEligibility({ status: 'paused' }).ok, false)
})
test('settled sale with failed fee may retry', () => {
  assert.equal(feeEligibility({ status: 'paid', feeStatus: 'failed' }).ok, true)
})
test('11 expected fee to platform accepted', () => {
  assert.equal(
    validateFeeInvoice({ amountHex: feeHex(0.5), payeePubkey: HUB }, 0.5, HUB).ok,
    true,
  )
})
test('12 excess fee rejected before submission', () => {
  assert.equal(
    validateFeeInvoice({ amountHex: feeHex(5), payeePubkey: HUB }, 0.5, HUB).ok,
    false,
  )
})
test('13 incorrect recipient rejected before submission', () => {
  assert.equal(
    validateFeeInvoice({ amountHex: feeHex(0.5), payeePubkey: '02' + 'ff'.repeat(32) }, 0.5, HUB)
      .ok,
    false,
  )
})
test('14 concurrent requests limited to one submission', () => {
  const guard = new InFlightGuard()
  assert.equal(guard.tryAcquire('sale-1'), true)
  assert.equal(guard.tryAcquire('sale-1'), false)
  guard.release('sale-1')
  assert.equal(guard.tryAcquire('sale-1'), true)
})
