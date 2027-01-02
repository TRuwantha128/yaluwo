import { del, post } from '../api/client'

// Login with the lock of the phone or laptop. The fingerprint and the face never leave the device.
export const canPasskey = async () => {
  try {
    return Boolean(window.PublicKeyCredential) && await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}
const say = (e) => {
  if (e.status) return e // the server said why
  if (e.name === 'InvalidStateError') return new Error('This device is in the list already.')
  return new Error('Nothing was changed. Press the button again when you are ready.')
}
export async function addPasskey() {
  const { startRegistration } = await import('@simplewebauthn/browser')
  const optionsJSON = await post('/auth/passkeys/start')
  try {
    return await post('/auth/passkeys/finish', await startRegistration({ optionsJSON }))
  } catch (e) { throw say(e) }
}
export const removePasskey = (id) => del(`/auth/passkeys/${id}`)

// A sleeping server answers late, and some phones then want a second press: the question stays ready for it
let ready = null
export async function loginWithPasskey() {
  const { startAuthentication } = await import('@simplewebauthn/browser')
  if (!ready || Date.now() - ready.at > 4 * 60000) ready = { at: Date.now(), optionsJSON: await post('/auth/passkey-login/start') }
  let answer
  try {
    answer = await startAuthentication({ optionsJSON: ready.optionsJSON })
  } catch (e) { throw say(e) }
  ready = null
  return post('/auth/passkey-login/finish', answer)
}
