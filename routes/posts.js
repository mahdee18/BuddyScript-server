const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
// Import all the new controller functions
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
    .get(getAllPosts)       
    .post(protect, createPost); 

router.route('/:id')
    .delete(protect, deletePost); 

router.route('/:id/visibility').put(protect, updatePostVisibility); 
router.route('/:id/like').put(protect, likePost); 

// --- COMMENT ROUTES ---
router.route('/:id/comments').post(protect, addComment); // Add a comment (protected)
router.route('/:postId/comments/:commentId/like').put(protect, likeComment); // Like/unlike a comment (protected)


// --- REPLY ROUTES ---
router.route('/:postId/comments/:commentId/reply').post(protect, addReply); // Add a reply (protected)
router.route('/:postId/comments/:commentId/replies/:replyId/like').put(protect, likeReply); // Like/unlike a reply (protected)


// --- LIKER ROUTES ---
router.route('/:postId/likers').get(getLikers); // Get list of likers (public)


module.exports = router;