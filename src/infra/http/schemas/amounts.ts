import { z } from 'zod'

// Amounts are stored as Decimal(10, 2): up to 99,999,999.99. A larger one
// would make the database refuse the write, and the request fail with a 500
export const MAX_AMOUNT = 99_999_999.99

// An item's quantity is an Int column
export const MAX_QUANTITY = 2_147_483_647

export const amountSchema = z.number().min(0).max(MAX_AMOUNT)

export const quantitySchema = z.number().int().min(1).max(MAX_QUANTITY)

// An item's total, the quantity times the unit price, is stored too. In
// cents: in floating point, 41 times 2,439,024.39, exactly the limit, would
// come out a little over it
export function fitsItemTotal(quantity: number, unitPrice: number) {
  return Math.round(unitPrice * 100) * quantity <= Math.round(MAX_AMOUNT * 100)
}
