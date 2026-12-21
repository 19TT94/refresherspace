import { useState, type FormEvent } from 'react'
import styled from 'styled-components'

// Hooks
import { useAuth } from '../hooks/useAuth'

// Components
import { Button, Input, StatusMessage } from './ui'

type Step = 'closed' | 'form' | 'sent'

const AccountMenu = () => {
  const { available, user, signIn, signOut } = useAuth()
  const [step, setStep] = useState<Step>('closed')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  if (!available) return null

  if (user) {
    return (
      <Row>
        <Muted>{user.email}</Muted>
        <Button size="sm" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Row>
    )
  }

  if (step === 'closed') {
    return (
      <Row>
        <Button size="sm" onClick={() => setStep('form')}>
          Sign in
        </Button>
      </Row>
    )
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    setSending(true)
    setFailed(false)
    try {
      await signIn(email.trim())
      setStep('sent')
    } catch (error) {
      console.error(error)
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  if (step === 'sent') {
    return <StatusMessage>Check your email for the sign-in link.</StatusMessage>
  }

  return (
    <Form onSubmit={send}>
      <Input
        label="Email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      {failed && (
        <StatusMessage $tone="danger">
          Could not send the sign-in link.
        </StatusMessage>
      )}
      <Button type="submit" variant="primary" size="sm" disabled={sending}>
        Send sign-in link
      </Button>
    </Form>
  )
}

export default AccountMenu

// Style Overrides

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
`

const Muted = styled.span`
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.muted};
`

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  max-width: 20rem;
`
