// server/aiLogic/middleware/authStub.js
// TEMPORARY: pretends a user is logged in, until Job 1's auth middleware exists.
// Replace every use of this with the real auth middleware, then delete this file.

module.exports = (req, res, next) => {
  // A valid MongoDB ObjectId string, so it also works with models that reference users.
  req.user = { id: '000000000000000000000001', role: 'student' };
  next();
};
