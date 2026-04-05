const asyncHandler = require('express-async-handler');
const User = require('../models/userModel');
const generateToken = require('../utils/generateToken');

const registerUser = asyncHandler(async (req, res) => {
    const { firstName, lastName, email, password } = req.body;

    if (!firstName || !lastName || !email || !password) {
        res.status(400); throw new Error('Please add all fields');
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
        res.status(400); throw new Error('User already exists');
    }

    const user = await User.create({
        firstName, lastName, email, password, loginAttempts: 0 
    });

    if (user) {
        res.status(201).json({
            _id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, token: generateToken(user._id),
        });
    } else {
        res.status(400); throw new Error('Invalid user data');
    }
});


const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const MAX_ATTEMPTS = 5; 

    // Search DB for the email
    const user = await User.findOne({ email }).exec();

    // IF EMAIL IS NOT IN DATABASE
    if (!user) {
        res.status(401);
        
        throw new Error('DEBUG: This email does not exist in your database! Please register it first.');
    }

    // 3. Check if locked
    if (user.lockUntil && user.lockUntil > Date.now()) {
        res.status(429);
        throw new Error(`Too many attempts. Account locked for 1 hour.`);
    }

    // 4. Check password
    const isMatch = await user.matchPassword(password);

    if (isMatch) {
        user.loginAttempts = 0;
        user.lockUntil = undefined;
        await user.save();
        res.json({
            _id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, token: generateToken(user._id),
        });
    } else {
        // IF EMAIL EXISTS, BUT PASSWORD IS WRONG 
        user.loginAttempts = (user.loginAttempts || 0) + 1;
        const attemptsLeft = MAX_ATTEMPTS - user.loginAttempts;

        if (user.loginAttempts >= MAX_ATTEMPTS) {
            user.lockUntil = Date.now() + 3600000; 
            await user.save();
            res.status(429);
            throw new Error('Account locked. Try again in 1 hour.');
        }
        
        await user.save(); 

        // Show the number of attempts left, but do NOT reveal if the email exists or not for security reasons
        res.status(401);
        throw new Error(`Wrong password. You have ${attemptsLeft} attempts left within 1 hour.`);
    }
});

const getMe = asyncHandler(async (req, res) => {
    res.status(200).json(req.user);
});

module.exports = { registerUser, loginUser, getMe };