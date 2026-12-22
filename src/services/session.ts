let token: string | null = null

export function setStreamToken(value: string | null) {
  token = value
}

export function getStreamToken() {
  return token
}
