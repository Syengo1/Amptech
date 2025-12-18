// backend/models/Product.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  salePrice: { type: Number, default: 0 },
  description: { type: String },
  category: { type: String, required: true },
  stock: { type: Number, default: 0 },
  // We store an array of Image URLs (Strings)
  images: [{ type: String }], 
  // Automatically adds createdAt and updatedAt timestamps
}, { timestamps: true });

// Export the model so server.js can use it
module.exports = mongoose.model('Product', productSchema);