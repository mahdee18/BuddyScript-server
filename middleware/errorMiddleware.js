// middleware/errorHandler.js

// This catches requests to routes that don't exist
const notFound = (req, res, next) => {
    const error = new Error(`Not Found - ${req.originalUrl}`);
    res.status(404);
    next(error);
};

// This is your error handler, slightly improved to be more robust
const errorHandler = (err, req, res, next) => {
    // If the status code is still 200, it's a server error, so set it to 500
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message;

    // Optional: Add specific checks for Mongoose errors if needed
    if (err.name === 'CastError' && err.kind === 'ObjectId') {
        statusCode = 404;
        message = 'Resource not found';
    }

    console.error('--- ERROR STACK TRACE ---');
    console.error(err.stack); // Log the full error for debugging

    res.status(statusCode).json({
        message: message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
};

module.exports = { notFound, errorHandler };