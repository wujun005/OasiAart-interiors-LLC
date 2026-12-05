import http from '@/modules/client/utils/request'

export type TabbySurface = 'web' | 'h5'
export type TabbyStatus = 'pending' | 'paid' | 'rejected' | 'expired' | 'not_started'

export interface TabbyResult {
  status?: TabbyStatus
  checkoutUrl?: string
  packageOrder?: boolean
  amount?: string | number
  currency?: string
  orderNo?: string
}

interface TabbyAvailability {
  available?: boolean
  active?: boolean
}

const endpoint = '/client/payment/tabby'

function data<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== 'object') return null
  return ('data' in payload ? payload.data : payload) as T | null
}

export async function getTabbyAvailability(orderId: number) {
  return data<TabbyAvailability>(await http.get(`${endpoint}/availability`, { params: { orderId } }))
}

export async function createTabbySession(orderId: number, surface: TabbySurface) {
  return data<TabbyResult>(await http.post(`${endpoint}/session`, { orderId, surface }))
}

export async function getTabbyStatus(orderId: number) {
  return data<TabbyResult>(await http.post(`${endpoint}/status`, { orderId }))
}
