const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = mongoose.Schema(
    {
        firstName: {
            type: String,
            required: [true, 'Please add a first name'],
        },
        lastName: {
            type: String,
            required: [true, 'Please add a last name'],
        },
        email: {
            type: String,
            required: [true, 'Please add an email'],
            unique: true,
            index: true, // CRITICAL: O(log N) index for ultra-fast Read-Heavy login lookups
            match: [/.+\@.+\..+/, 'Please fill a valid email address'],
        },
        password: {
            type: String,
            required: [true, 'Please add a password'],
        },
        profilePicture: {
            type: String,
            default: '/default-avatar.png' 
        },
        // Rate Limiting / Brute Force Protection Fields
        loginAttempts: { 
            type: Number, 
            required: true, 
            default: 0 
        },
        lockUntil: { 
            type: Date 
        }
    },
    {
        timestamps: true, 
    }
);

// Runs automatically BEFORE a user document is saved
userSchema.pre('save', async function () {
    if (!this.isModified('password')) {
        return; 
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Custom method to compare passwords
userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);