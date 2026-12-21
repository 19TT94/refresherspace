import { useState, type FormEvent } from 'react'
import styled from 'styled-components'

// Hooks
import { useAuth } from '../hooks/useAuth'

// Components
import { Button, Input, StatusMessage } from './ui'

type Step = 'closed' | 'form'

const AccountMenu = () => {
  const { available, user, signIn, signOut } = useAuth()
  const [step, setStep] = useState<Step>('closed')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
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

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setFailed(false)
    try {
      await signIn(email.trim(), password)
      setPassword('')
      setStep('closed')
    } catch (error) {
      console.error(error)
      setFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Form onSubmit={submit}>
      <Input
        label="Email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <Input
        label="Password"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
      {failed && (
        <StatusMessage $tone="danger">
          Could not sign in. Check your email and password.
        </StatusMessage>
      )}
      <Button type="submit" variant="primary" size="sm" disabled={submitting}>
        Sign in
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
