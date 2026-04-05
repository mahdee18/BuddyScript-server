const asyncHandler = require('express-async-handler');
const User = require('../models/userModel');
const generateToken = require('../utils/generateToken');

// @desc    Register a new user
// @route   POST /users/register
const registerUser = asyncHandler(async (req, res) => {
    const { firstName, lastName, email, password } = req.body;

    if (!firstName || !lastName || !email || !password) {
        res.status(400);
        throw new Error('Please add all fields');
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
        res.status(400);
        throw new Error('User already exists');
    }

    const user = await User.create({
        firstName, lastName, email, password, loginAttempts: 0
    });

    if (user) {
        res.status(201).json({
            _id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            token: generateToken(user._id),
        });
    } else {
        res.status(400);
        throw new Error('Invalid user data');
    }
});

// @desc    Authenticate a user
// @route   POST /users/login
const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
        res.status(401);
        throw new Error('Invalid email or password');
    }

    // 1. Check if locked
    if (user.lockUntil && user.lockUntil > Date.now()) {
        res.status(429); 
        throw new Error('Account locked due to too many failed attempts. Try again in 1 hour.');
    }

    // 2. Check password
    if (await user.matchPassword(password)) {
        // Success: Reset limits
        user.loginAttempts = 0;
        user.lockUntil = undefined;
        await user.save();

        res.json({
            _id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            token: generateToken(user._id),
        });
    } else {
        // 3. Fail: Increment and check lockout
        user.loginAttempts = (user.loginAttempts || 0) + 1;
        if (user.loginAttempts >= 4) {
            user.lockUntil = Date.now() + 3600000; // Lock for 1 hour
        }
        await user.save();

        res.status(401);
        throw new Error('Invalid email or password');
    }
});

// @desc    Get user data
// @route   GET /users/me
const getMe = asyncHandler(async (req, res) => {
    res.status(200).json(req.user);
});

module.exports = { registerUser, loginUser, getMe };