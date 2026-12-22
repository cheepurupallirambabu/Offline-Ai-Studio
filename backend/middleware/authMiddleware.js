import { isLoopbackAddress, verifyDeviceToken } from '../services/pairingService.js';

/**
 * Allows loopback requests automatically; requires a valid paired-device Bearer token
 * for any non-loopback (LAN / Tailscale / remote) request.
 */
export function requirePairedDeviceForRemote(req, res, next) {
  if (req.path === '/health' || req.path === '/pairing/redeem') {
    return next();
  }

  const remoteIp = req.socket?.remoteAddress || req.ip || '';
  if (isLoopbackAddress(remoteIp)) {
    req.isLoopback = true;
    return next();
  }

  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();

  const device = verifyDeviceToken(token);
  if (!device) {
    return res.status(401).json({
      error: 'Authentication required. Pair this device using a one-time token from the host PC.',
    });
  }

  req.isLoopback = false;
  req.pairedDevice = device;
  next();
}

export function requireLoopbackOnly(req, res, next) {
  const remoteIp = req.socket?.remoteAddress || req.ip || '';
  if (!isLoopbackAddress(remoteIp)) {
    return res.status(403).json({
      error: 'This administrative action is allowed only from the host computer.',
    });
  }
  next();
}
