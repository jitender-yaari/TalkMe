declare module 'jsonwebtoken' {
  export interface JwtPayload {
    [key: string]: unknown
  }

  export function verify(token: string, secretOrPublicKey: string): string | JwtPayload
}
