import axios from 'axios'

const client = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const path = window.location.pathname
      if (path !== '/login' && path !== '/setup' && path !== '/reset-password') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default client
