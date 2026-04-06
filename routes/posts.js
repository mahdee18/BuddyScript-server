const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');

// Import all the controller functions
const {
    createPost,
    getAllPosts,
    updatePostVisibility,
    deletePost,
    likePost,
    addComment,
    likeComment,
    addReply,
    likeReply,
    getLikers,
} = require('../controllers/postController');


// --- POST ROUTES ---
router.route('/')
    .get(protect, getAllPosts)   
    .post(protect, createPost); 

router.route('/:id')
    .delete(protect, deletePost); 

router.route('/:id/visibility').put(protect, updatePostVisibility); 
router.route('/:id/like').put(protect, likePost); 


// --- COMMENT ROUTES ---
router.route('/:id/comments').post(protect, addComment); 
router.route('/:postId/comments/:commentId/like').put(protect, likeComment); 


// --- REPLY ROUTES ---
router.route('/:postId/comments/:commentId/reply').post(protect, addReply); 
router.route('/:postId/comments/:commentId/replies/:replyId/like').put(protect, likeReply); 


// --- LIKER ROUTES ---
router.route('/:postId/likers').get(protect, getLikers); // FIX: Also protected this


module.exports = router;