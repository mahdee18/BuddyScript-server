const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const mongoose = require('mongoose');

// --- PERFORMANCE MEASUREMENT IMPORTS ---
const morgan = require('morgan'); 
const responseTime = require('response-time'); 

// --- ROUTE IMPORTS ---
const userRoutes = require('./routes/users'); 
const postRoutes = require('./routes/posts');

// --- MIDDLEWARE IMPORTS ---
const { notFound, errorHandler } = require('./middleware/errorMiddleware'); 

// Load environment variables
dotenv.config();

// --- DATABASE CONNECTION ---
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        console.log(`MongoDB Connected successfully on: ${conn.connection.host}`);
    } catch (error) {
        console.error(`Database Connection Error: ${error.message}`);
        process.exit(1);
    }
};

// --- APP INITIALIZATION ---
const app = express();

// --- ENTERPRISE PERFORMANCE TRACKING ---
app.use(responseTime()); 
app.use(morgan('dev'));  

// --- MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- API ROUTES ---
app.use('/api/users', userRoutes); 
app.use('/api/posts', postRoutes);

// --- ROOT ROUTE ---
app.get("/", (req, res) => {
    res.send("Welcome to the Buddy Script API! The server is running.");
});

// --- ERROR HANDLING MIDDLEWARE ---
app.use(notFound);     
app.use(errorHandler); 

// --- SERVER START ---
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
});