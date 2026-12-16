import {
  amountSchema,
  fitsItemTotal,
  MAX_AMOUNT,
  MAX_QUANTITY,
  quantitySchema,
} from './amounts'

describe('amounts', () => {
  it('should take an amount from zero up to what the column holds', () => {
    expect(amountSchema.safeParse(0).success).toBe(true)
    expect(amountSchema.safeParse(MAX_AMOUNT).success).toBe(true)

    expect(amountSchema.safeParse(-0.01).success).toBe(false)
    expect(amountSchema.safeParse(100_000_000).success).toBe(false)
  })

  it('should take a whole quantity from one up to what the column holds', () => {
    expect(quantitySchema.safeParse(1).success).toBe(true)
    expect(quantitySchema.safeParse(MAX_QUANTITY).success).toBe(true)

    expect(quantitySchema.safeParse(0).success).toBe(false)
    expect(quantitySchema.safeParse(1.5).success).toBe(false)
    expect(quantitySchema.safeParse(MAX_QUANTITY + 1).success).toBe(false)
  })

  it('should take an item whose total fits, down to the cent', () => {
    expect(fitsItemTotal(1, MAX_AMOUNT)).toBe(true)
    expect(fitsItemTotal(3, 33_333_333.33)).toBe(true)
    expect(fitsItemTotal(41, 2_439_024.39)).toBe(true)
    expect(fitsItemTotal(MAX_QUANTITY, 0)).toBe(true)

    expect(fitsItemTotal(3, 33_333_333.34)).toBe(false)
    expect(fitsItemTotal(2, 50_000_000)).toBe(false)
  })
})
