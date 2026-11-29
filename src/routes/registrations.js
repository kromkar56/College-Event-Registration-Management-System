const express = require('express');
const { myRegistrations, cancelRegistration } = require('../controllers/registrationController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/my', authenticate, myRegistrations);
router.delete('/:id', authenticate, cancelRegistration);

module.exports = router;
