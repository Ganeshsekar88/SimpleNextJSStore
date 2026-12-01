'use server';

import db from '@/utils/db';
import { ADMIN_PAGE_SIZE } from '@/utils/admin-pagination';
import {
  normalizePaginationPage,
  ORDERS_PAGE_SIZE,
  PRODUCTS_PAGE_SIZE,
  REVIEWS_PAGE_SIZE,
  FAVORITES_PAGE_SIZE,
  FEATURED_PAGE_SIZE,

} from '@/utils/pagination';

import { auth, currentUser } from '@clerk/nextjs/server';
import { connection } from 'next/server';
import { unauthorized } from 'next/navigation';
import { resolvePaymentStatus } from '@/utils/order-status';
import { randomBytes } from 'node:crypto';


const renderError = (error: unknown): { message: string } => {
  console.log(error);
  return {
    message: error instanceof Error ? error.message : 'An error occurred',
  };
};

const getAuthUser = async () => {
  const user = await currentUser();
  if (!user) {
    unauthorized();
  }
  return user;
};


import { unstable_cache, updateTag } from 'next/cache';


export const fetchFeaturedProducts = unstable_cache(
  async (page: number = 1) => {
    const where = { featured: true };
    const totalItems = await db.product.count({ where });
    const totalPages = Math.max(1, Math.ceil(totalItems / FEATURED_PAGE_SIZE));
    const currentPage = Math.min(normalizePaginationPage(page), totalPages);
    const items = await db.product.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (currentPage - 1) * FEATURED_PAGE_SIZE,
      take: FEATURED_PAGE_SIZE,
    });
    return { items, totalItems, currentPage, totalPages };
  },
  ['featured-products'],
  {
    revalidate: 3600,
    tags: ['featured-products'],
  }
);
export const fetchAllProducts = async ({ search = '' }: { search: string }) => {
  return db.product.findMany({
    where: {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { company: { contains: search, mode: 'insensitive' } },
      ],
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
};

export const fetchProductsPage = async ({
  search = '',
  page,
}: {
  search: string;
  page: number;
}) => {
  const where = {
    OR: [
      { name: { contains: search, mode: 'insensitive' as const } },
      { company: { contains: search, mode: 'insensitive' as const } },
    ],
  };
  await connection();

  const totalItems = await db.product.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / PRODUCTS_PAGE_SIZE));
  const currentPage = Math.min(normalizePaginationPage(page), totalPages);
  const items = await db.product.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    skip: (currentPage - 1) * PRODUCTS_PAGE_SIZE,
    take: PRODUCTS_PAGE_SIZE,
  });

  return { items, totalItems, currentPage, totalPages };
};

import { redirect } from 'next/navigation';
import { ZodSchema } from 'zod/v3';
import { imageSchema, productSchema, reviewSchema, validateWithZodSchema } from './schema';
import { deleteImage, uploadImage } from './supabase';

export const fetchSingleProduct = async (productId: string) => {
  const product = await db.product.findUnique({
    where: {
      id: productId,
    },
  });
  if (!product) {
    redirect('/products');
  }
  return product;
};

export const createProductAction = async (
  prevState: any,
  formData: FormData
): Promise<{ message: string }> => {
  const user = await getAuthUser();

  // try {
  //   const name = formData.get('name') as string;
  //   const company = formData.get('company') as string;
  //   const price = Number(formData.get('price') as string);
  //   const image = formData.get('image') as File;
  //   const description = formData.get('description') as string;
  //   const featured = Boolean(formData.get('featured') as string);

  //   const rawData = Object.fromEntries(formData);

  //   const { name, company, price, description, featured } = productSchema.parse(rawData);

  //   await db.product.create({
  //     data: {
  //       name,
  //       company,
  //       price,
  //       image: '/images/product-1.jpg',
  //       description,
  //       featured,
  //       clerkId: user.id,
  //     },
  //   });
  //   return { message: 'product created' };
  // } 
  try {
    // const rawData = Object.fromEntries(formData);
    // const validatedFields = productSchema.safeParse(rawData);

    // if (!validatedFields.success) {
    //   const errors = validatedFields.error.errors.map((error) => error.message);
    //   throw new Error(errors.join(','));
    // }
    // const validatedFields = validateWithZodSchema(productSchema, rawData);


    // const rawData = Object.fromEntries(formData);
    // const file = formData.get('image') as File;
    // const validatedFields = validateWithZodSchema(productSchema, rawData);
    // const validatedFile = validateWithZodSchema(imageSchema, { image: file });
    // console.log(validatedFile);

    const rawData = Object.fromEntries(formData);
    const file = formData.get('image') as File;
    const validatedFields = validateWithZodSchema(productSchema, rawData);
    const validatedFile = validateWithZodSchema(imageSchema, { image: file });
    const fullPath = await uploadImage(validatedFile.image);

    await db.product.create({
      data: {
        ...validatedFields,
        image: fullPath,
        clerkId: user.id,
      },
    });

    if (validatedFields.featured) {
      updateTag('featured-products');
    }
    return { message: 'product created' };


    // await db.product.create({
    //   data: {
    //     ...validatedFields,
    //     image: '/images/product-1.jpg',
    //     clerkId: user.id,
    //   },
    // });
    // return { message: 'product created' };
  }
  catch (error) {
    return renderError(error);
  }
};

const getAdminUser = async () => {
  const user = await getAuthUser();
  if (user.id !== process.env.ADMIN1_USER_ID && user.id !== process.env.ADMIN2_USER_ID) redirect('/');
  return user;
};

const normalizeAdminPage = (page: number) => {
  const numericPage = Number(page);
  return Number.isFinite(numericPage)
    ? Math.max(1, Math.floor(numericPage))
    : 1;
};

// refactor createProductAction

export const fetchAdminProducts = async () => {
  await getAdminUser();
  const products = await db.product.findMany({
    orderBy: {
      createdAt: 'desc',
    },
  });
  return products;
};

export const fetchAdminProductsPage = async (page: number) => {
  await getAdminUser();
  const totalItems = await db.product.count();
  const totalPages = Math.max(1, Math.ceil(totalItems / ADMIN_PAGE_SIZE));
  const currentPage = Math.min(normalizeAdminPage(page), totalPages);
  const items = await db.product.findMany({
    orderBy: {
      createdAt: 'desc',
    },
    skip: (currentPage - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
  });

  return { items, totalItems, currentPage, totalPages };
};

import { revalidatePath } from 'next/cache';

export const deleteProductAction = async (prevState: { productId: string }) => {
  // console.log('deleteProductAction called with prevState:', prevState);
  const { productId } = prevState;
  await getAdminUser();

  try {
    const product = await db.product.delete({
      where: {
        id: productId,
      },
    });

    updateTag('featured-products');
    await deleteImage(product.image);
    revalidatePath('/admin/products');
    return { message: 'product removed' };
  } catch (error) {
    return renderError(error);
  }
};

export const fetchAdminProductDetails = async (productId: string) => {
  await getAdminUser();
  const product = await db.product.findUnique({
    where: {
      id: productId,
    },
  });
  if (!product) redirect('/admin/products');
  return product;
};

export const updateProductAction = async (
  prevState: any,
  formData: FormData
) => {
  await getAdminUser();
  try {
    const productId = formData.get('id') as string;
    const rawData = Object.fromEntries(formData);

    const validatedFields = validateWithZodSchema(productSchema, rawData);

    await db.product.update({
      where: {
        id: productId,
      },
      data: {
        ...validatedFields,
      },
    });

    updateTag('featured-products');
    revalidatePath(`/admin/products/${productId}/edit`);
    return { message: 'Product updated successfully' };
  } catch (error) {
    return renderError(error);
  }
};


export const updateProductImageAction = async (
  prevState: any,
  formData: FormData
) => {
  await getAuthUser();
  try {
    const image = formData.get('image') as File;
    const productId = formData.get('id') as string;
    const oldImageUrl = formData.get('url') as string;

    const validatedFile = validateWithZodSchema(imageSchema, { image });
    const fullPath = await uploadImage(validatedFile.image);
    await deleteImage(oldImageUrl);
    await db.product.update({
      where: {
        id: productId,
      },
      data: {
        image: fullPath,
      },
    });
    updateTag('featured-products');
    revalidatePath(`/admin/products/${productId}/edit`);
    return { message: 'Product Image updated successfully' };
  } catch (error) {
    return renderError(error);
  }
};

export const fetchFavoriteId = async ({ productId }: { productId: string }) => {
  const user = await getAuthUser();
  const favorite = await db.favorite.findFirst({
    where: {
      productId,
      clerkId: user.id,
    },
    select: {
      id: true,
    },
  });
  return favorite?.id || null;
};

// export const fetchProductFavoriteStates = async (productIds: string[]) => {
//   const { userId } = await auth();
//   if (!userId || productIds.length === 0) {
//     return { userId: userId ?? null, favoriteIds: {} as Record<string, string> };
//   }

//   const favorites = await db.favorite.findMany({
//     where: {
//       clerkId: userId,
//       productId: { in: productIds },
//     },
//     select: {
//       id: true,
//       productId: true,
//     },
//   });

//   return {
//     userId,
//     favoriteIds: Object.fromEntries(
//       favorites.map(({ id, productId }) => [productId, id] as const)
//     ),
//   };
// };


export const fetchProductFavoriteStates = async (
  productIds: string[]
) => {

  await connection();

  const { userId } = await auth();

  if (!userId || productIds.length === 0) {
    return {
      userId: userId ?? null,
      favoriteIds: {} as Record<string, string>,
    };
  }

  const favorites = await db.favorite.findMany({
    where: {
      clerkId: userId,
      productId: {
        in: productIds,
      },
    },
    select: {
      id: true,
      productId: true,
    },
  });

  return {
    userId,
    favoriteIds: Object.fromEntries(
      favorites.map(({ id, productId }) => [
        productId,
        id,
      ])
    ),
  };
};
export const toggleFavoriteAction = async (prevState: {
  productId: string;
  favoriteId: string | null;
  pathname: string;
}) => {
  const user = await getAuthUser();
  const { productId, favoriteId, pathname } = prevState;
  try {
    if (favoriteId) {
      await db.favorite.delete({
        where: {
          id: favoriteId,
        },
      });
    } else {
      await db.favorite.create({
        data: {
          productId,
          clerkId: user.id,
        },
      });
    }
    revalidatePath(pathname);
    return { message: favoriteId ? 'Removed from Faves' : 'Added to Faves' };
  } catch (error) {
    return renderError(error);
  }
};


export const fetchUserFavorites = async (page: number = 1) => {
  const user = await getAuthUser();
  const where = {
    clerkId: user.id,
  };
  const totalItems = await db.favorite.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / FAVORITES_PAGE_SIZE));
  const currentPage = Math.min(normalizePaginationPage(page), totalPages);
  const items = await db.favorite.findMany({
    where,
    include: {
      product: true,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    skip: (currentPage - 1) * FAVORITES_PAGE_SIZE,
    take: FAVORITES_PAGE_SIZE,
  });
  return { items, totalItems, currentPage, totalPages };
}

export const createReviewAction = async (
  prevState: any,
  formData: FormData
) => {
  const user = await getAuthUser();
  try {
    const rawData = Object.fromEntries(formData);

    const validatedFields = validateWithZodSchema(reviewSchema, rawData);

    await db.review.create({
      data: {
        ...validatedFields,
        clerkId: user.id,
      },
    });
    revalidatePath(`/products/${validatedFields.productId}`);
    return { message: 'Review submitted successfully' };
  } catch (error) {
    return renderError(error);
  }
};

export const fetchProductReviews = async (productId: string, page: number) => {
  const where = {
    productId,
  };
  const totalItems = await db.review.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / REVIEWS_PAGE_SIZE));
  const currentPage = Math.min(normalizePaginationPage(page), totalPages);
  const reviews = await db.review.findMany({
    where,
    orderBy: {
      createdAt: 'desc',
    },
    skip: (currentPage - 1) * REVIEWS_PAGE_SIZE,
    take: REVIEWS_PAGE_SIZE,
  });
  return { reviews, totalItems, currentPage, totalPages };
};

export const fetchProductReviewsByUser = async (page: number = 1) => {
  const user = await getAuthUser();
  const where = { clerkId: user.id };
  const totalItems = await db.review.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / REVIEWS_PAGE_SIZE));
  const currentPage = Math.min(normalizePaginationPage(page), totalPages);
  const reviews = await db.review.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      rating: true,
      comment: true,
      product: {
        select: {
          image: true,
          name: true,
        },
      },
    },
    skip: (currentPage - 1) * REVIEWS_PAGE_SIZE,
    take: REVIEWS_PAGE_SIZE,
  });
  return { reviews, totalItems, currentPage, totalPages };
};

export const deleteReviewAction = async (prevState: { reviewId: string }) => {
  const { reviewId } = prevState;
  const user = await getAuthUser();

  try {
    await db.review.delete({
      where: {
        id: reviewId,
        clerkId: user.id,
      },
    });

    revalidatePath('/reviews');
    return { message: 'Review deleted successfully' };
  } catch (error) {
    return renderError(error);
  }
};

export const findExistingReview = async (userId: string, productId: string) => {
  return db.review.findFirst({
    where: {
      clerkId: userId,
      productId,
    },
  });
};

export const fetchProductRating = async (productId: string) => {
  const result = await db.review.groupBy({
    by: ['productId'],
    _avg: {
      rating: true,
    },
    _count: {
      rating: true,
    },
    where: {
      productId,
    },
  });

  // empty array if no reviews
  return {
    rating: result[0]?._avg.rating?.toFixed(1) ?? 0,
    count: result[0]?._count.rating ?? 0,
  };
};

export const fetchCartItems = async () => {
  await connection();
  const { userId } = await auth();

  if (!userId) {
    return 0;
  }

  const start = performance.now();

  const cart = await db.cart.findFirst({
    where: { clerkId: userId },
    select: { numItemsInCart: true },
  });

  console.log('[fetchCartItems]', {
    durationMs: performance.now() - start,
  });

  return cart?.numItemsInCart ?? 0;
};


// export const fetchCartItems = async () => {
//   const { userId } = await auth();

//   if (!userId) {
//     return 0;
//   }

//   const durations: number[] = [];

//   for (let i = 0; i < 5; i++) {
//     const start = performance.now();

//     await db.cart.findFirst({
//       where: {
//         clerkId: userId,
//       },
//       select: {
//         numItemsInCart: true,
//       },
//     });

//     durations.push(performance.now() - start);
//   }

//   console.log(
//     '[fetchCartItems] Five-query timings:',
//     durations.map((duration) => Number(duration.toFixed(2)))
//   );

//   const cart = await db.cart.findFirst({
//     where: {
//       clerkId: userId,
//     },
//     select: {
//       numItemsInCart: true,
//     },
//   });

//   return cart?.numItemsInCart ?? 0;
// };
// export const fetchCartItems = async () => {
//   const totalStart = performance.now();

//   try {
//     // Measure authentication
//     const authStart = performance.now();

//     const { userId } = await auth();

//     const authDuration = performance.now() - authStart;

//     // Measure database query
//     const dbStart = performance.now();

//     const cart = await db.cart.findFirst({
//       where: {
//         clerkId: userId ?? '',
//       },
//       select: {
//         numItemsInCart: true,
//       },
//     });

//     const dbDuration = performance.now() - dbStart;

//     console.log('[fetchCartItems] Performance:', {
//       authDurationMs: Number(authDuration.toFixed(2)),
//       dbDurationMs: Number(dbDuration.toFixed(2)),
//       totalDurationMs: Number(
//         (performance.now() - totalStart).toFixed(2)
//       ),
//     });

//     return cart?.numItemsInCart || 0;
//   } catch (error) {
//     console.error('[fetchCartItems] Failed:', error);
//     throw error;
//   }
// };

import type { Cart } from '@/generated/prisma/client';

const fetchProduct = async (productId: string) => {
  const product = await db.product.findUnique({
    where: {
      id: productId,
    },
  });

  if (!product) {
    throw new Error('Product not found');
  }
  return product;
};
const includeProductClause = {
  cartItems: {
    include: {
      product: true,
    },
  },
};

export const fetchOrCreateCart = async ({
  userId,
  errorOnFailure = false,
}: {
  userId: string;
  errorOnFailure?: boolean;
}) => {
  let cart = await db.cart.findFirst({
    where: {
      clerkId: userId,
    },
    include: includeProductClause,
  });

  if (!cart && errorOnFailure) {
    throw new Error('Cart not found');
  }

  if (!cart) {
    cart = await db.cart.create({
      data: {
        clerkId: userId,
      },
      include: includeProductClause,
    });
  }

  return cart;
};

const updateOrCreateCartItem = async ({
  productId,
  cartId,
  amount,
}: {
  productId: string;
  cartId: string;
  amount: number;
}) => {
  let cartItem = await db.cartItem.findFirst({
    where: {
      productId,
      cartId,
    },
  });

  if (cartItem) {
    cartItem = await db.cartItem.update({
      where: {
        id: cartItem.id,
      },
      data: {
        amount: cartItem.amount + amount,
      },
    });
  } else {
    cartItem = await db.cartItem.create({
      data: { amount, productId, cartId },
    });
  }
};

export const updateCart = async (cart: Cart) => {
  const cartItems = await db.cartItem.findMany({
    where: {
      cartId: cart.id,
    },
    include: {
      product: true, // Include the related product
    },
    orderBy: {
      createdAt: 'asc',
    },
  });

  let numItemsInCart = 0;
  let cartTotal = 0;

  for (const item of cartItems) {
    numItemsInCart += item.amount;
    cartTotal += item.amount * item.product.price;
  }
  const tax = cart.taxRate * cartTotal;
  const shipping = cartTotal ? cart.shipping : 0;
  const orderTotal = cartTotal + tax + shipping;

  const currentCart = await db.cart.update({
    where: {
      id: cart.id,
    },

    data: {
      numItemsInCart,
      cartTotal,
      tax,
      orderTotal,
    },
    include: includeProductClause,
  });
  return { currentCart, cartItems };
};

export const addToCartAction = async (prevState: any, formData: FormData) => {
  const user = await getAuthUser();
  try {
    const productId = formData.get('productId') as string;
    const amount = Number(formData.get('amount'));
    await fetchProduct(productId);
    const cart = await fetchOrCreateCart({ userId: user.id });
    await updateOrCreateCartItem({ productId, cartId: cart.id, amount });
    await updateCart(cart);
    // revalidatePath('/products/[productId]');
    revalidatePath('/cart');
    revalidatePath('/', 'layout');
  } catch (error) {
    return renderError(error);
  }
  redirect('/cart');
};

export const removeCartItemAction = async (
  prevState: any,
  formData: FormData
) => {
  const user = await getAuthUser();
  try {
    const cartItemId = formData.get('id') as string;
    const cart = await fetchOrCreateCart({
      userId: user.id,
      errorOnFailure: true,
    });
    await db.cartItem.delete({
      where: {
        id: cartItemId,
        cartId: cart.id,
      },
    });

    await updateCart(cart);
    revalidatePath('/cart');
    return { message: 'Item removed from cart' };
  } catch (error) {
    return renderError(error);
  }
};

export const updateCartItemAction = async ({
  amount,
  cartItemId,
}: {
  amount: number;
  cartItemId: string;
}) => {
  const user = await getAuthUser();

  try {
    const cart = await fetchOrCreateCart({
      userId: user.id,
      errorOnFailure: true,
    });
    await db.cartItem.update({
      where: {
        id: cartItemId,
        cartId: cart.id,
      },
      data: {
        amount,
      },
    });
    await updateCart(cart);
    revalidatePath('/cart');
    return { message: 'cart updated' };
  } catch (error) {
    return renderError(error);
  }
};


export const createOrderAction = async (prevState: any, formData: FormData) => {
  const user = await getAuthUser();
  let orderId: null | string = null;
  let cartId: null | string = null;
  try {
    const cart = await fetchOrCreateCart({
      userId: user.id,
      errorOnFailure: true,
    });
    cartId = cart.id;

    const orderData = {
      clerkId: user.id,
      products: cart.numItemsInCart,
      orderTotal: cart.orderTotal,
      tax: cart.tax,
      shipping: cart.shipping,
      email: user.emailAddresses[0].emailAddress,
      isPaid: false,
      paymentStatus: 'PENDING' as const,
      fulfillmentStatus: 'UNFULFILLED' as const,
    };
    const orderItems = cart.cartItems.map((item) => ({
      productName: item.product.name,
      quantity: item.amount,
      unitPrice: item.product.price,
    }));
    const reusableOrderWhere = {
      cartId: cart.id,
      isPaid: false,
      paymentStatus: { in: ['PENDING' as const, 'FAILED' as const] },
    };
    const refreshOrderData = {
      ...orderData,
      paymentId: null,
      paymentMethod: null,
      trackingNumber: null,
      processingStartedAt: null,
      shippedAt: null,
      deliveredAt: null,
      orderItems: {
        deleteMany: {},
        create: orderItems,
      },
    };

    // Older pending orders predate the cart link. The cart is created before
    // its first order, so only adopt an unlinked order created during this
    // cart's lifetime. A newer cart (after a paid order) gets a fresh order.
    const alreadyLinkedOrder = await db.order.findUnique({
      where: { cartId: cart.id },
      select: { id: true },
    });
    if (!alreadyLinkedOrder) {
      const legacyPendingOrder = await db.order.findFirst({
        where: {
          clerkId: user.id,
          cartId: null,
          isPaid: false,
          paymentStatus: { in: ['PENDING', 'FAILED'] },
          createdAt: { gte: cart.createdAt },
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });

      if (legacyPendingOrder) {
        const claimedOrder = await db.order.updateMany({
          where: {
            id: legacyPendingOrder.id,
            cartId: null,
            isPaid: false,
            paymentStatus: { in: ['PENDING', 'FAILED'] },
          },
          data: { cartId: cart.id },
        });

        if (claimedOrder.count > 0) {
          const updatedOrder = await db.order.update({
            where: {
              id: legacyPendingOrder.id,
              cartId: cart.id,
              isPaid: false,
              paymentStatus: { in: ['PENDING', 'FAILED'] },
            },
            data: refreshOrderData,
          });
          orderId = updatedOrder.id;
        }
      }
    }

    // The cart ID remains stable while the customer leaves checkout unpaid.
    // Upserting by that ID reuses the original order and refreshes its snapshot
    // to match any cart edits made before the next checkout attempt.
    if (!orderId) {
      const order = await db.order.upsert({
        where: reusableOrderWhere,
        create: {
          ...orderData,
          cartId: cart.id,
          orderItems: { create: orderItems },
        },
        update: refreshOrderData,
      });
      orderId = order.id;
    }
  } catch (error) {
    return renderError(error);
  }
  redirect(`/checkout?orderId=${orderId}&cartId=${cartId}`);
};

export const updateOrderFulfillmentAction = async (
  _prevState: { message: string },
  formData: FormData
): Promise<{ message: string }> => {
  await getAdminUser();

  const orderId = String(formData.get('orderId') ?? '').trim();
  const requestedStatus = String(formData.get('fulfillmentStatus') ?? '');

  if (!orderId) {
    return { message: 'Order ID is missing.' };
  }

  if (!['PROCESSING', 'SHIPPED', 'DELIVERED'].includes(requestedStatus)) {
    return { message: 'Choose a valid fulfillment status.' };
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      isPaid: true,
      paymentStatus: true,
      fulfillmentStatus: true,
      trackingNumber: true,
      processingStartedAt: true,
    },
  });

  if (!order) {
    return { message: 'Order was not found.' };
  }

  const paymentStatus = resolvePaymentStatus(order.paymentStatus, order.isPaid);
  if (!['PAID', 'PARTIALLY_REFUNDED'].includes(paymentStatus)) {
    return { message: 'Fulfillment can only be updated after payment.' };
  }

  const validTransition =
    (requestedStatus === 'PROCESSING' &&
      (order.fulfillmentStatus === 'UNFULFILLED' ||
        (order.fulfillmentStatus === 'PROCESSING' && !order.trackingNumber))) ||
    (requestedStatus === 'SHIPPED' &&
      order.fulfillmentStatus === 'PROCESSING' && !!order.trackingNumber) ||
    (requestedStatus === 'DELIVERED' &&
      order.fulfillmentStatus === 'SHIPPED');

  if (!validTransition) {
    return { message: 'This order has already moved to a different fulfillment state.' };
  }

  const now = new Date();
  const shipmentReference =
    order.trackingNumber ??
    `NS-${now.getUTCFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`;
  const updateData =
    requestedStatus === 'PROCESSING'
      ? {
          fulfillmentStatus: 'PROCESSING' as const,
          trackingNumber: shipmentReference,
          processingStartedAt: order.processingStartedAt ?? now,
        }
      : requestedStatus === 'SHIPPED'
        ? {
            fulfillmentStatus: 'SHIPPED' as const,
            shippedAt: now,
          }
        : {
            fulfillmentStatus: 'DELIVERED' as const,
            deliveredAt: now,
          };

  try {
    const result = await db.order.updateMany({
      where: {
        id: orderId,
        fulfillmentStatus: order.fulfillmentStatus,
        trackingNumber: order.trackingNumber,
      },
      data: updateData,
    });

    if (result.count === 0) {
      return { message: 'The order changed. Refresh the page and try again.' };
    }

    revalidatePath('/admin/sales');
    revalidatePath('/orders');
    revalidatePath('/orders/[id]', 'page');

    return {
      message:
        requestedStatus === 'SHIPPED'
          ? 'Order marked shipped.'
          : requestedStatus === 'DELIVERED'
            ? 'Order marked delivered.'
            : `Order moved to processing. Shipment reference: ${shipmentReference}`,
    };
  } catch (error) {
    return renderError(error);
  }
};


export const fetchUserOrders = async () => {
  const user = await getAuthUser();
  const orders = await db.order.findMany({
    where: {
      clerkId: user.id,
    },
    include: {
      orderItems: {
        select: { id: true, productName: true, quantity: true },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
  return orders;
};

export const fetchUserOrdersPage = async (page: number) => {
  const user = await getAuthUser();
  const where = {
    clerkId: user.id,
  };
  const totalItems = await db.order.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / ORDERS_PAGE_SIZE));
  const currentPage = Math.min(normalizePaginationPage(page), totalPages);
  const orders = await db.order.findMany({
    where,
    include: {
      orderItems: {
        select: { id: true, productName: true, quantity: true },
      },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    skip: (currentPage - 1) * ORDERS_PAGE_SIZE,
    take: ORDERS_PAGE_SIZE,
  });

  return { orders, totalItems, currentPage, totalPages };
};

export const fetchAdminOrders = async () => {
  await getAdminUser();

  const orders = await db.order.findMany({
    include: {
      orderItems: {
        select: { id: true, productName: true, quantity: true },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
  return orders;
};

export const fetchAdminOrdersPage = async (page: number) => {
  await getAdminUser();
  const totalItems = await db.order.count();
  const totalPages = Math.max(1, Math.ceil(totalItems / ADMIN_PAGE_SIZE));
  const currentPage = Math.min(normalizeAdminPage(page), totalPages);
  const orders = await db.order.findMany({
    include: {
      orderItems: {
        select: { id: true, productName: true, quantity: true },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    skip: (currentPage - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
  });

  return { orders, totalItems, currentPage, totalPages };
};

export const fetchUserOrderDetails = async (orderId: string) => {
  const user = await getAuthUser();

  return db.order.findFirst({
    where: {
      id: orderId,
      clerkId: user.id,
    },
    include: {
      orderItems: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });
};
