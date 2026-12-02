/** Claims we put into an access token (jsonwebtoken adds iat and exp). */
export interface AccessTokenPayload {
  /** The user's id. */
  sub: string;
}

/** A signed access token and how long it is valid. */
export interface AccessToken {
  token: string;
  /** Seconds until the token expires. */
  expiresIn: number;
}
