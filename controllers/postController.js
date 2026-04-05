const asyncHandler = require('express-async-handler');
const Post = require('../models/postModel');
const User = require('../models/userModel');

// --- POSTS ---

//     Create a new post
const createPost = asyncHandler(async (req, res) => {
    const { content, imageUrl, visibility } = req.body;
    if (!content && !imageUrl) {
        res.status(400);
        throw new Error('Post must have content or an image.');
    }
    
    // Create with initialized counters
    const post = await Post.create({
        content,
        imageUrl,
        visibility,
        author: req.user._id,
        likeCount: 0,
        commentCount: 0
    });
    
    // Populate user data immediately
    await post.populate('author', 'firstName lastName profilePicture');
    
    res.status(201).json(post);
});

//     Get all posts (public or user-owned)
const getAllPosts = asyncHandler(async (req, res) => {
    let query = { visibility: 'public' };
    if (req.user) {
        query = {
            $or: [{ visibility: 'public' }, { author: req.user._id }],
        };
    }
    
    // Deep populate all authors (Posts, Comments, and Replies)
    const posts = await Post.find(query)
        .sort({ createdAt: -1 })
        .limit(30) 
        .populate('author', 'firstName lastName profilePicture')
        .populate('comments.author', 'firstName lastName profilePicture')
        .populate('comments.replies.author', 'firstName lastName profilePicture');
        
    res.status(200).json(posts);
});

//     Update post visibility
const updatePostVisibility = asyncHandler(async (req, res) => {
    const { visibility } = req.body;
    
    if (!['public', 'private'].includes(visibility)) {
        res.status(400); throw new Error('Invalid visibility value.');
    }
    
    const post = await Post.findById(req.params.id);
    if (!post) { res.status(404); throw new Error('Post not found'); }

    const authorId = post.author._id ? post.author._id.toString() : post.author.toString();
    if (authorId !== req.user._id.toString()) {
        res.status(401); throw new Error('User not authorized');
    }
    
    post.visibility = visibility;
    const updatedPost = await post.save();
    
    res.status(200).json(updatedPost);
});

//     Delete a post
const deletePost = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.id);
    if (!post) { res.status(404); throw new Error('Post not found'); }
    
    const authorId = post.author._id ? post.author._id.toString() : post.author.toString();
    if (authorId !== req.user._id.toString()) {
        res.status(401); throw new Error('User not authorized');
    }
    
    await Post.deleteOne({ _id: req.params.id });
    res.status(200).json({ id: req.params.id, message: 'Post deleted successfully' });
});

//     Like or unlike a post
const likePost = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.id);
    if (!post) { res.status(404); throw new Error('Post not found'); }
    
    const isLiked = post.likes.includes(req.user._id);
    
    // Update counts and arrays atomically to prevent race conditions
    const updateData = isLiked 
        ? { $pull: { likes: req.user._id }, $inc: { likeCount: -1 } } 
        : { $addToSet: { likes: req.user._id }, $inc: { likeCount: 1 } };

    const updatedPost = await Post.findByIdAndUpdate(req.params.id, updateData, { new: true })
        .populate('author', 'firstName lastName profilePicture')
        .populate('comments.author', 'firstName lastName profilePicture')
        .populate('comments.replies.author', 'firstName lastName profilePicture');
        
    res.status(200).json(updatedPost);
});

// --- COMMENTS & REPLIES ---

//     Add a comment to a post
const addComment = asyncHandler(async (req, res) => {
    const { content } = req.body;
    if (!content) { res.status(400); throw new Error('Comment content is required'); }
    
    const newComment = { 
        content, 
        author: req.user._id,
        likeCount: 0,
        likes: [],
        replies: []
    };
    
    // Push comment to top of array and increment counter natively
    const updatedPost = await Post.findByIdAndUpdate(
        req.params.id,
        { 
            $push: { comments: { $each: [newComment], $position: 0 } },
            $inc: { commentCount: 1 }
        },
        { new: true }
    )
    .populate('author', 'firstName lastName profilePicture')
    .populate('comments.author', 'firstName lastName profilePicture')
    .populate('comments.replies.author', 'firstName lastName profilePicture');

    if (!updatedPost) { res.status(404); throw new Error('Post not found'); }
    res.status(201).json(updatedPost);
});

//     Like or unlike a comment
const likeComment = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.postId)
        .populate('author comments.author comments.replies.author');
        
    if (!post) { res.status(404); throw new Error('Post not found'); }
    
    const comment = post.comments.id(req.params.commentId);
    if (!comment) { res.status(404); throw new Error('Comment not found'); }

    const isLiked = comment.likes.includes(req.user._id);
    if(isLiked) {
        comment.likes.pull(req.user._id);
        comment.likeCount = Math.max(0, (comment.likeCount || 0) - 1);
    } else {
        comment.likes.push(req.user._id);
        comment.likeCount = (comment.likeCount || 0) + 1;
    }
    
    const updatedPost = await post.save();
    res.status(200).json(updatedPost);
});

//     Add a reply to a comment
const addReply = asyncHandler(async (req, res) => {
    const { content } = req.body;
    if (!content) { res.status(400); throw new Error('Reply content is required'); }
    
    const post = await Post.findById(req.params.postId)
        .populate('author comments.author comments.replies.author');
        
    if (!post) { res.status(404); throw new Error('Post not found'); }
    
    const comment = post.comments.id(req.params.commentId);
    if (!comment) { res.status(404); throw new Error('Comment not found'); }

    const newReply = { content, author: req.user._id, likeCount: 0, likes: [] };
    comment.replies.push(newReply);
    
    const updatedPost = await post.save();
    
    await updatedPost.populate('comments.replies.author', 'firstName lastName profilePicture');
    
    res.status(201).json(updatedPost);
});

//     Like or unlike a reply
const likeReply = asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.postId)
        .populate('author comments.author comments.replies.author');
        
    if (!post) res.status(404).json({ message: 'Post not found'});
    
    const comment = post.comments.id(req.params.commentId);
    if (!comment) res.status(404).json({ message: 'Comment not found'});
    
    const reply = comment.replies.id(req.params.replyId);
    if (!reply) res.status(404).json({ message: 'Reply not found'});

    const isLiked = reply.likes.includes(req.user._id);
    if (isLiked) {
        reply.likes.pull(req.user._id);
        reply.likeCount = Math.max(0, (reply.likeCount || 0) - 1);
    } else {
        reply.likes.push(req.user._id);
        reply.likeCount = (reply.likeCount || 0) + 1;
    }
    
    const updatedPost = await post.save();
    res.status(200).json(updatedPost);
});

// --- LIKERS ---
// Get a list of users who liked a post, comment, or reply
const getLikers = asyncHandler(async (req, res) => {
    const { postId } = req.params;
    const { commentId, replyId } = req.query;
    
    const post = await Post.findById(postId);
    if (!post) { res.status(404); throw new Error('Post not found'); }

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