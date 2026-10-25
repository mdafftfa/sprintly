// src/services/api.js
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
})

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const hadToken = Boolean(error.config?.headers?.Authorization)
    // 401 dari backend bisa berarti sesi GITEA yang berakhir, bukan sesi aplikasi.
    // Kasus itu tidak boleh me-logout user dari ATSATU; pesannya ditampilkan di
    // komponen yang memanggil (mis. panel Riwayat commit).
    const giteaSessionExpired =
      error.response?.data?.details?.code === 'GITEA_SESSION_EXPIRED'
    if (error.response?.status === 401 && hadToken && !giteaSessionExpired) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
