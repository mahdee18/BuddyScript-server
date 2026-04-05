const asyncHandler = require('express-async-handler');
const Post = require('../models/postModel');
const User = require('../models/userModel');

// --- POSTS ---

//   Create a new post
const createPost = asyncHandler(async (req, res) => {
    const { content, imageUrl, visibility } = req.body;
    if (!content && !imageUrl) {
        res.status(400);
        throw new Error('Post must have content or an image.');
    }
    const post = await Post.create({
        content,
        imageUrl,
        visibility,
        author: req.user._id, 
    });
    const createdPost = await Post.findById(post._id); 
    res.status(201).json(createdPost);
});

// @desc    Get all posts (public or user-owned)
const getAllPosts = asyncHandler(async (req, res) => {
    let query = { visibility: 'public' };
    if (req.user) {
        query = {
            $or: [{ visibility: 'public' }, { author: req.user._id }],
        };
    }
    const posts = await Post.find(query).sort({ createdAt: -1 });
    res.status(200).json(posts);
});

const updatePostVisibility = asyncHandler(async (req, res) => {
    const { visibility } = req.body;
    
    if (!['public', 'private'].includes(visibility)) {
        res.status(400);
        throw new Error('Invalid visibility value.');
    }
    
    const post = await Post.findById(req.params.id);
    if (!post) {
        res.status(404);
        throw new Error('Post not found');
    }

    // STRICT string comparison for ownership
    const authorId = post.author._id ? post.author._id.toString() : post.author.toString();
    
    if (authorId !== req.user._id.toString()) {
        res.status(401);
        throw new Error('User not authorized');
    }
    
    post.visibility = visibility;
    const updatedPost = await post.save();
    
    res.status(200).json(updatedPost);
});

// @desc    Delete a post
const deletePost = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.id);
    if (!post) {
        res.status(404);
        throw new Error('Post not found');
    }
    
    const authorId = post.author._id ? post.author._id.toString() : post.author.toString();
    
    if (authorId !== req.user._id.toString()) {
        res.status(401);
        throw new Error('User not authorized');
    }
    
    await Post.deleteOne({ _id: req.params.id });
    
    res.status(200).json({ id: req.params.id, message: 'Post deleted successfully' });
});

// @desc    Like or unlike a post
const likePost = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.id);
    if (!post) {
        res.status(404);
        throw new Error('Post not found');
    }
    const isLiked = post.likes.includes(req.user._id);
    if (isLiked) {
        post.likes.pull(req.user._id); 
    } else {
        post.likes.push(req.user._id); 
    }
    const updatedPost = await post.save();
    res.status(200).json(updatedPost);
});

// --- COMMENTS ---

// @desc    Add a comment to a post
const addComment = asyncHandler(async (req, res) => {
    const { content } = req.body;
    if (!content) {
        res.status(400);
        throw new Error('Comment content is required');
    }
    const post = await Post.findById(req.params.id);
    if (!post) {
        res.status(404);
        throw new Error('Post not found');
    }
    const newComment = { content, author: req.user._id };
    post.comments.unshift(newComment); 
    await post.save();
    const populatedPost = await Post.findById(post._id);
    res.status(201).json(populatedPost);
});

// @desc    Like or unlike a comment
const likeComment = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.postId);
    if (!post) {
        res.status(404); throw new Error('Post not found');
    }
    const comment = post.comments.id(req.params.commentId);
    if (!comment) {
        res.status(404); throw new Error('Comment not found');
    }

    const isLiked = comment.likes.includes(req.user._id);
    if(isLiked) {
        comment.likes.pull(req.user._id);
    } else {
        comment.likes.push(req.user._id);
    }
    const updatedPost = await post.save();
    res.status(200).json(updatedPost);
});


// --- REPLIES ---

//    Add a reply to a comment
const addReply = asyncHandler(async (req, res) => {
    const { content } = req.body;
    if (!content) {
        res.status(400); throw new Error('Reply content is required');
    }
    const post = await Post.findById(req.params.postId);
    if (!post) {
        res.status(404); throw new Error('Post not found');
    }
    const comment = post.comments.id(req.params.commentId);
    if (!comment) {
        res.status(404); throw new Error('Comment not found');
    }

    const newReply = { content, author: req.user._id };
    comment.replies.push(newReply);
    await post.save();
    const updatedPost = await Post.findById(post._id);
    res.status(201).json(updatedPost);
});

// @desc    Like or unlike a reply
const likeReply = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.postId);
    if (!post) res.status(404).json({ message: 'Post not found'});
    
    const comment = post.comments.id(req.params.commentId);
    if (!comment) res.status(404).json({ message: 'Comment not found'});
    
    const reply = comment.replies.id(req.params.replyId);
    if (!reply) res.status(404).json({ message: 'Reply not found'});

    const isLiked = reply.likes.includes(req.user._id);
    if (isLiked) {
        reply.likes.pull(req.user._id);
    } else {
        reply.likes.push(req.user._id);
    }
    
    const updatedPost = await post.save();
    res.status(200).json(updatedPost);
});


// --- LIKERS ---

//  Get a list of users who liked a post, comment, or reply

const getLikers = asyncHandler(async (req, res) => {
    const { postId } = req.params;
    const { commentId, replyId } = req.query;
    
    const post = await Post.findById(postId).populate('likes comments.likes comments.replies.likes');
    if (!post) {
        res.status(404); throw new Error('Post not found');
    }

    let likerIds = [];

    if (replyId && commentId) {
        const comment = post.comments.id(commentId);
        const reply = comment?.replies.id(replyId);
        if (reply) likerIds = reply.likes;
    } else if (commentId) {
        const comment = post.comments.id(commentId);
        if (comment) likerIds = comment.likes;
    } else {
        likerIds = post.likes;
    }

    const likers = await User.find({ '_id': { $in: likerIds } }).select('firstName lastName profilePicture');
    res.status(200).json(likers);
});

module.exports = {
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
};