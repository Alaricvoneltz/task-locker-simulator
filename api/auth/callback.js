const handler = require('../../lib/dashboard-api');
module.exports = (req, res) => handler(req, res, 'auth/callback');
