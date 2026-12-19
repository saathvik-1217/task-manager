// Same rules as the backend, checked early for a friendlier experience.
export function validateRegister({ email, username, password, confirm }) {
  if (!email.trim() || !username.trim() || !password) return 'All fields are required'
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Please enter a valid email address'
  if (!/^\w{3,50}$/.test(username.trim())) return 'Username must be 3-50 letters, numbers or underscores'
  if (password.length < 8) return 'Password must be at least 8 characters'
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) return 'Password must contain a letter and a number'
  if (password !== confirm) return 'Passwords do not match'
  return ''
}
