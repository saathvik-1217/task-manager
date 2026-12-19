import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'
import { validateRegister } from '../validation'

export default function Register() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', username: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const problem = validateRegister(form)
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    setLoading(true)
    try {
      await api.register({ email: form.email.trim(), username: form.username.trim(), password: form.password })
      await login(form.email.trim(), form.password)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>Create account</h1>
        {error && <div className="alert" role="alert">{error}</div>}
        <label>Email<input type="email" value={form.email} onChange={update('email')} /></label>
        <label>Username<input value={form.username} onChange={update('username')} /></label>
        <label>Password<input type="password" value={form.password} onChange={update('password')} /></label>
        <label>Confirm password<input type="password" value={form.confirm} onChange={update('confirm')} /></label>
        <button className="btn primary" type="submit" disabled={loading}>
          {loading ? 'Creating…' : 'Register'}
        </button>
        <p className="muted small">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  )
}
