import assert from 'node:assert/strict'
import test from 'node:test'

test('client module registers a localized settings section through the documented loader', async () => {
  let loaded = null
  globalThis.window = {
    __ModuleLoader__: { load(definition) { loaded = definition } },
  }
  await import('../client.js?test=client-registration')
  assert.equal(loaded.id, '@kazuma-124/dsh-brainmaxxing')
  const React = {
    createElement() { return null },
    useState() { return [null, () => {}] },
    useEffect() {},
    useRef() { return { current: null } },
  }
  const client = loaded.factory(name => {
    assert.equal(name, 'react')
    return React
  })
  assert.deepEqual(client.inject, ['slots', 'locale'])
  let active = 'zh-CN'
  const registration = {}
  const ctx = {
    locale: {
      getLocale: () => ({ active }),
      subscribe: () => () => {},
    },
    slots: {
      inject(name, callback) {
        assert.equal(name, 'settings.section')
        callback()
      },
      register(options, component) {
        Object.assign(registration, { options, component })
        return () => {}
      },
    },
  }
  client.apply(ctx)
  assert.equal(registration.options.name, 'settings.section')
  assert.equal(registration.options.id, 'brainmaxxing')
  assert.equal(registration.options.order, 32)
  assert.equal(typeof registration.component, 'function')
  assert.equal(registration.options.label(), 'Brainmaxxing 项目记忆')
  active = 'en-US'
  assert.equal(registration.options.label(), 'Brainmaxxing project memory')
  delete globalThis.window
})
