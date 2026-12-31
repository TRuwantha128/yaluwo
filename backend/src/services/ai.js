import { env } from '../config/env.js'
import { unavailable } from '../lib/errors.js'

// One call to a language model, whichever key the server has.
// GEMINI_API_KEY: Google's free plan. Google may use what is sent on the free plan to improve
// its products, so nothing personal is ever sent: only the question and Yaluwo's public place list.
// ANTHROPIC_API_KEY: paid per use, and is used first when both are set.
const failed = () => unavailable('The helper is not available right now.')

export async function askModel({ system, messages, maxTokens = 700 }) {
  let res
  try {
    res = env.aiKey
      ? await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': env.aiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model: env.aiModel, max_tokens: maxTokens, system, messages: messages.map((m) => ({ role: m.role, content: m.text })) }),
          signal: AbortSignal.timeout(25000),
        })
      : await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.geminiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
            generationConfig: { maxOutputTokens: maxTokens * 3, responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(25000),
        })
  } catch {
    throw unavailable('The helper took too long. Try again.')
  }
  if (!res.ok) {
    console.error('Helper model failed:', res.status, (await res.text()).slice(0, 300))
    throw failed()
  }
  const json = await res.json()
  const text = env.aiKey ? json.content?.find((c) => c.type === 'text')?.text : json.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('')
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    throw unavailable('The helper gave an answer we could not read. Try again.')
  }
}
