// backend/server.js — PREMIUM DATABASE VERSION
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;

// Import the Product Model
const Product = require('./models/Product');

const app = express();
const PORT = process.env.PORT || 3000;

// --- CONFIGURATION ---
// 1. Cloudinary Config
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// 2. MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB Atlas'))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

// --- MIDDLEWARE ---
app.use(cors());
// Increase limit to handle Base64 images before they go to Cloudinary
app.use(express.json({ limit: '50mb' })); 
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// CREDENTIALS
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@amptech.co.ke";
const ADMIN_PASS = process.env.ADMIN_PASS;
const JWT_SECRET = process.env.JWT_SECRET;

// --- AUTH MIDDLEWARE ---
const checkAuth = (req, res, next) => {
  const tokenHeader = req.headers.authorization;
  if (!tokenHeader || !tokenHeader.startsWith("Bearer "))
    return res.status(401).json({ message: 'Unauthorized' });

  const token = tokenHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    res.status(403).json({ message: 'Session expired' });
  }
};

// --- ROUTES ---

// 1. GET ALL PRODUCTS (From MongoDB)
app.get('/api/products', async (req, res) => {
  try {
    // .find() returns all documents. .sort() puts newest first.
    const products = await Product.find().sort({ createdAt: -1 });
    
    // Map _id to id to keep frontend compatible
    const formatted = products.map(p => ({
      id: p._id,
      ...p._doc
    }));
    
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching data' });
  }
});

// 2. GET SINGLE PRODUCT
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Not found" });
    res.json({ id: product._id, ...product._doc });
  } catch (err) {
    res.status(404).json({ message: "Not found" });
  }
});

// 3. SEARCH (MongoDB Text Search)
app.get('/api/products/search', async (req, res) => {
  const query = req.query.q || "";
  try {
    // Regex search for partial matches (case insensitive)
    const products = await Product.find({
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { category: { $regex: query, $options: 'i' } }
      ]
    });
    res.json(products.map(p => ({ id: p._id, ...p._doc })));
  } catch (err) {
    res.status(500).json([]);
  }
});

// 4. ADMIN LOGIN
app.post('/admin/login', (req, res) => {
  const { email, password } = req.body;
  if (email !== ADMIN_EMAIL || password !== ADMIN_PASS)
    return res.status(401).json({ message: "Invalid credentials" });

  const token = jwt.sign({ role: "admin" }, JWT_SECRET, { expiresIn: "8h" });
  res.json({ token });
});

// 5. ADD PRODUCT (With Cloudinary Upload)
app.post('/api/products', checkAuth, async (req, res) => {
  try {
    const { name, price, salePrice, description, images, stock, category } = req.body;

    // 1. Upload Images to Cloudinary
    const imageUrls = [];
    if (images && images.length > 0) {
      for (const base64Image of images) {
        // Check if it's a real image data string
        if (base64Image.startsWith('data:image')) {
           const uploadRes = await cloudinary.uploader.upload(base64Image, {
             folder: "amptech_products"
           });
           imageUrls.push(uploadRes.secure_url);
        } else {
           // If it's already a URL (unlikely in Add, but safe to keep)
           imageUrls.push(base64Image);
        }
      }
    }

    // 2. Save to MongoDB
    const newProduct = new Product({
      name,
      price,
      salePrice,
      description,
      category,
      stock,
      images: imageUrls.length > 0 ? imageUrls : ["https://via.placeholder.com/300"]
    });

    await newProduct.save();
    res.status(201).json({ id: newProduct._id, ...newProduct._doc });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server Error' });
  }
});

// 6. UPDATE PRODUCT
app.put('/api/products/:id', checkAuth, async (req, res) => {
  try {
    const { images, ...updateData } = req.body;
    
    // Handle Images: Some might be new (Base64), some old (Cloudinary URLs)
    const finalImages = [];
    if (images && images.length > 0) {
        for (const img of images) {
            if (img.startsWith('data:image')) {
                // Upload new one
                const up = await cloudinary.uploader.upload(img, { folder: "amptech_products" });
                finalImages.push(up.secure_url);
            } else {
                // Keep existing URL
                finalImages.push(img);
            }
        }
        updateData.images = finalImages;
    }

    const updated = await Product.findByIdAndUpdate(
      req.params.id, 
      updateData, 
      { new: true } // Return the updated doc
    );

    res.json({ id: updated._id, ...updated._doc });
  } catch (err) {
    res.status(500).json({ message: 'Update failed' });
  }
});

// 7. DELETE PRODUCT
app.delete('/api/products/:id', checkAuth, async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: 'Delete failed' });
  }
});

// 8. NEWSLETTER (Still File-Based for now, or switch to Mongo easily)
app.post('/api/subscribe', (req, res) => {
    // Keeping simple for now to focus on products
    res.json({ message: "Subscribed!" });
});

// START
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});