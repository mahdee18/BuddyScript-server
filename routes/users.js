const express = require('express');
const router = express.Router();

// 1. secure controller functions
const { registerUser, loginUser, getMe } = require('../controllers/authController');

// 2. secure middleware
const { protect } = require('../middleware/authMiddleware');

// --- DEFINE API ROUTES ---


router.post('/register', registerUser);

router.post('/login', loginUser);

router.get('/me', protect, getMe); 
module.exports = router;