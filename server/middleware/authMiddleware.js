const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protect routes by verifying the Bearer JWT in the Authorization header.
 * Attaches the authenticated user (without sensitive fields) to req.user.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401);
      throw new Error('Not authorized. Missing authentication token.');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      res.status(401);
      throw new Error('Not authorized. Invalid token format.');
    }

    if (!process.env.JWT_SECRET) {
      res.status(500);
      throw new Error('Server configuration error: JWT_SECRET is not set.');
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      res.status(401);
      throw new Error('Not authorized. User account no longer exists.');
    }

    req.user = user;
    next();
  } catch (error) {
    if (res.statusCode === 200) {
      res.status(401);
    }
    next(error);
  }
};

module.exports = { protect };
