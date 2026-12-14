// Dev-only stand-in for Ollama: answers the Agent drawer through the `claude` CLI.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'

const HOST = '127.0.0.1:11434'
const MODEL = process.env.CLAUDE_MODEL ?? 'sonnet'

const askClaude = (messages) =>
  new Promise((resolve, reject) => {
    const system = messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n')
    const transcript = messages
      .filter((message) => message.role !== 'system')
      .map((message) => `${message.role}: ${message.content}`)
      .join('\n\n')

    const child = spawn(
      'claude',
      [
        '-p',
        '--model',
        MODEL,
        '--system-prompt',
        `${system}\nThe input is the conversation so far. Reply only with your next message.`,
        '--tools',
        '',
        '--strict-mcp-config',
        '--safe-mode',
        '--no-session-persistence',
      ],
      { cwd: tmpdir(), timeout: 120_000 },
    )

    let out = ''
    let err = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => (out += chunk))
    child.stderr.on('data', (chunk) => (err += chunk))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) return resolve(out.trim())
      const reason = (err || out).trim() || 'claude exited without a reply.'
      reject(new Error(reason))
    })
    // A failed spawn also errors stdin; the child 'error' event reports it.
    child.stdin.on('error', () => {})
    child.stdin.end(transcript)
  })

const server = createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
  }

  // Host and Content-Type checks stop other websites from calling this server.
  if (
    req.method !== 'POST' ||
    req.url !== '/v1/chat/completions' ||
    req.headers.host !== HOST ||
    !req.headers['content-type']?.startsWith('application/json')
  ) {
    return send(404, { error: 'Not found' })
  }

  try {
    let raw = ''
    req.setEncoding('utf8')
    for await (const chunk of req) raw += chunk
    const content = await askClaude(JSON.parse(raw).messages)
    send(200, { choices: [{ message: { role: 'assistant', content } }] })
  } catch (error) {
    console.error(error.message)
    send(500, { error: `Claude stand-in failed: ${error.message}` })
  }
})

server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? 'Port 11434 is in use. Stop Ollama (or the other stand-in) first.'
      : error.message,
  )
  process.exit(1)
})

server.listen(11434, '127.0.0.1', () => console.log(`Listening on ${HOST}`))
