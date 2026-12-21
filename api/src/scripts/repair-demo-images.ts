import 'dotenv/config';
import mongoose from 'mongoose';
import { ProductSchema } from '../products/schemas/product.schema.js';

const Product = mongoose.model('Product', ProductSchema);
const nikeImageId = 'photo-1542291026-7eec264c27ff';

async function repairDemoImages() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI manquant dans .env');

  await mongoose.connect(uri);

  const productsWithNikeImage = await Product.find({
    images: { $regex: nikeImageId },
  }).exec();

  for (const product of productsWithNikeImage) {
    product.images = product.images.filter((image) => !image.includes(nikeImageId));
    if (product.images.length === 0) {
      product.images = [
        'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=1200&q=80',
      ];
    }
    await product.save();
  }

  console.log(
    `Images Nike retirées / remplacées sur ${productsWithNikeImage.length} produit(s).`,
  );
}

repairDemoImages()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
