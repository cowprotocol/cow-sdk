import { generateAppDataDoc } from '../src/api/generateAppDataDoc'
import { validateAppDataDoc } from '../src/api/validateAppDataDoc'

describe('Wait for CoW metadata v1.17.0', () => {
  test('Creates appDataDoc with enableWaitForCow', async () => {
    // when
    const appDataDoc = await generateAppDataDoc({ metadata: { enableWaitForCow: true } })

    // then
    expect(appDataDoc.metadata.enableWaitForCow).toBe(true)
  })

  test('Validates a v1.17.0 doc with enableWaitForCow: true', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: true },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeTruthy()
    expect(validation.errors).toBeUndefined()
  })

  test('Allows explicit enableWaitForCow: false', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: false },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeTruthy()
    expect(validation.errors).toBeUndefined()
  })

  test('Allows enableWaitForCow: false alongside validFrom', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: false, validFrom: 1700000000 },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeTruthy()
    expect(validation.errors).toBeUndefined()
  })

  test('Allows enableWaitForCow: false alongside enableFastPath: true', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: false, enableFastPath: true },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeTruthy()
    expect(validation.errors).toBeUndefined()
  })

  test('Both flags are optional (empty metadata is valid)', async () => {
    // given
    const doc = { version: '1.17.0', appCode: 'CoW Swap', metadata: {} }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeTruthy()
    expect(validation.errors).toBeUndefined()
  })

  test('Rejects enableWaitForCow: true together with enableFastPath: true', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: true, enableFastPath: true },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeFalsy()
    expect(validation.errors).toBeDefined()
  })

  test('Rejects enableWaitForCow: true together with validFrom', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: true, validFrom: 1700000000 },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeFalsy()
    expect(validation.errors).toBeDefined()
  })

  test('Rejects enableFastPath: true together with validFrom', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableFastPath: true, validFrom: 1700000000 },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeFalsy()
    expect(validation.errors).toBeDefined()
  })

  test('Rejects enableWaitForCow: true, enableFastPath: true, and validFrom together', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: true, enableFastPath: true, validFrom: 1700000000 },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeFalsy()
    expect(validation.errors).toBeDefined()
  })

  test('Fails validation when enableWaitForCow is not a boolean', async () => {
    // given
    const doc = {
      version: '1.17.0',
      appCode: 'CoW Swap',
      metadata: { enableWaitForCow: 'yes' },
    }

    // when
    const validation = await validateAppDataDoc(doc)

    // then
    expect(validation.success).toBeFalsy()
    expect(validation.errors).toContain('data/metadata/enableWaitForCow must be boolean')
  })
})
