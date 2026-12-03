export function getVisitorId(): string {
  try {
    let id = sessionStorage.getItem('gpslaneChatVisitor')
    if (!id) {
      id = crypto.randomUUID()
      sessionStorage.setItem('gpslaneChatVisitor', id)
    }
    return id
  } catch {
    return 'anon-' + Math.random().toString(36).slice(2)
  }
}
