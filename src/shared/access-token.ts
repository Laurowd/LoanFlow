import jwt, { type JwtPayload } from 'jsonwebtoken';
import { validateJwtSecret } from '../config/security-config.js';

export const accessTokenConfig = {
  algorithm: 'HS256',
  audience: 'loanflow-api',
  expiresIn: '1h',
  issuer: 'loanflow-auth',
  tokenUse: 'access',
} as const;

export interface AccessTokenClaims {
  subject: string;
  issuedAt: number;
  expiresAt: number;
}

interface AccessTokenPayload extends JwtPayload {
  sub: string;
  iss: typeof accessTokenConfig.issuer;
  aud: typeof accessTokenConfig.audience;
  tokenUse: typeof accessTokenConfig.tokenUse;
  iat: number;
  exp: number;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isAccessTokenPayload(payload: string | JwtPayload): payload is AccessTokenPayload {
  return (
    typeof payload !== 'string' &&
    typeof payload.sub === 'string' &&
    uuidPattern.test(payload.sub) &&
    payload.iss === accessTokenConfig.issuer &&
    payload.aud === accessTokenConfig.audience &&
    payload.tokenUse === accessTokenConfig.tokenUse &&
    typeof payload.iat === 'number' &&
    typeof payload.exp === 'number' &&
    payload.exp > payload.iat
  );
}

export function signAccessToken(subject: string, secret: string) {
  if (!uuidPattern.test(subject)) {
    throw new Error('Access token subject must be a UUID.');
  }

  return jwt.sign({ tokenUse: accessTokenConfig.tokenUse }, validateJwtSecret(secret), {
    algorithm: accessTokenConfig.algorithm,
    audience: accessTokenConfig.audience,
    expiresIn: accessTokenConfig.expiresIn,
    header: {
      alg: accessTokenConfig.algorithm,
      typ: 'JWT',
    },
    issuer: accessTokenConfig.issuer,
    subject,
  });
}

export function verifyAccessToken(token: string, secret: string): AccessTokenClaims {
  const decoded = jwt.verify(token, validateJwtSecret(secret), {
    algorithms: [accessTokenConfig.algorithm],
    audience: accessTokenConfig.audience,
    complete: true,
    issuer: accessTokenConfig.issuer,
  });

  if (
    decoded.header.alg !== accessTokenConfig.algorithm ||
    decoded.header.typ !== 'JWT' ||
    !isAccessTokenPayload(decoded.payload)
  ) {
    throw new Error('Invalid access token claims.');
  }

  return {
    subject: decoded.payload.sub,
    issuedAt: decoded.payload.iat,
    expiresAt: decoded.payload.exp,
  };
}
