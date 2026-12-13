import { Router } from "express";
import { storage } from "../storage";
import { isAuthenticated } from "../middleware/auth-guard";
import { clearCachePattern } from "../middleware/cache";
import { upload, processUploadedImage, optimizeImage, optimizeImagePng, isPngImage, generateThumbnail, needsThumbnailRegeneration, THUMBNAIL_SIZE, optimizedDir, thumbnailsDir } from "../middleware/upload";
import { insertCategorySchema, insertProductSchema, insertProductBranchAvailabilitySchema } from "@shared/schema";
import { BRANCHES_ENABLED } from "../config";
import { z } from "zod";
import { getDefaultLang, checkRequiredName, sendNameRequiredError } from "../utils/lang-validation";
import path from "path";
import fs from "fs";
import { deleteUploadFile } from "../utils/delete-upload-file";

const router = Router();

// GET /api/branches - public endpoint returning active branches only
router.get('/branches', async (_req, res) => {
  try {
    if (!BRANCHES_ENABLED) {
      return res.json([]);
    }
    const allBranches = await storage.getBranches();
    const activeBranches = allBranches.filter(b => b.isActive);
    res.json(activeBranches);
  } catch (error) {
    console.error("Error fetching public branches:", error);
    res.status(500).json({ message: "Failed to fetch branches" });
  }
});

router.get('/categories', async (req, res) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    let categories = await storage.getCategories(includeInactive);

    if (BRANCHES_ENABLED) {
      const branchId = req.query.branchId ? parseInt(req.query.branchId as string) : undefined;
      if (branchId && !isNaN(branchId)) {
        categories = await storage.getCategoriesForBranch(branchId, includeInactive);
      }
    }

    res.json(categories);
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ message: "Failed to fetch categories" });
  }
});

router.post('/categories', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const rawData = req.body;
    console.log('Category create - Raw data received:', JSON.stringify(rawData, null, 2));
    const defaultLang = await getDefaultLang();
    const missingField = checkRequiredName(rawData, defaultLang);
    if (missingField) return sendNameRequiredError(res, missingField, defaultLang);
    const schemaData = insertCategorySchema.parse(rawData);
    const multilingualFields: any = {};
    const supportedLanguages = ['en', 'he', 'ar'];
    supportedLanguages.forEach(lang => {
      if ((rawData as any)[`name_${lang}`] !== undefined) multilingualFields[`name_${lang}`] = (rawData as any)[`name_${lang}`];
      if ((rawData as any)[`description_${lang}`] !== undefined) multilingualFields[`description_${lang}`] = (rawData as any)[`description_${lang}`];
    });
    const categoryData = { ...schemaData, ...multilingualFields };
    console.log('Category create - Final data for storage:', JSON.stringify(categoryData, null, 2));
    const category = await storage.createCategory(categoryData);
    console.log('Category create - Result from storage:', JSON.stringify(category, null, 2));
    res.json(category);
  } catch (error) {
    console.error("Error creating category:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ message: "Invalid data", errors: error.errors });
    res.status(500).json({ message: "Failed to create category" });
  }
});

router.put('/categories/reorder', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== "admin" && user.role !== "worker" && user.email !== "alexjc55@gmail.com" && user.username !== "admin")) {
      return res.status(403).json({ message: "Admin access required" });
    }
    const { categoryOrders } = req.body;
    console.log('Received category reorder data:', JSON.stringify(categoryOrders, null, 2));
    if (!Array.isArray(categoryOrders)) return res.status(400).json({ message: "Invalid data format" });
    const validatedOrders = categoryOrders.map((item, index) => {
      const id = parseInt(String(item.id));
      const sortOrder = parseInt(String(item.sortOrder));
      if (isNaN(id) || isNaN(sortOrder)) {
        console.error(`Invalid data at index ${index}:`, item);
        throw new Error(`Invalid id or sortOrder at index ${index}`);
      }
      return { id, sortOrder };
    });
    console.log('Validated category orders:', validatedOrders);
    await storage.updateCategoryOrders(validatedOrders);
    res.json({ success: true });
  } catch (error) {
    console.error("Error reordering categories:", error);
    res.status(500).json({ message: "Failed to reorder categories" });
  }
});

router.put('/categories/:id', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    const defaultLang = await getDefaultLang();
    const missingField = checkRequiredName(req.body, defaultLang);
    if (missingField) return sendNameRequiredError(res, missingField, defaultLang);
    const categoryData = insertCategorySchema.partial().parse(req.body);
    if ('imageUrl' in categoryData) {
      const existing = await storage.getCategoryById(id);
      if (existing && 'imageUrl' in existing && typeof existing.imageUrl === 'string' && existing.imageUrl && existing.imageUrl !== categoryData.imageUrl) {
        deleteUploadFile(existing.imageUrl);
      }
    }
    const category = await storage.updateCategory(id, categoryData);
    res.json(category);
  } catch (error) {
    console.error("Error updating category:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ message: "Invalid data", errors: error.errors });
    res.status(500).json({ message: "Failed to update category" });
  }
});

router.patch('/categories/:id', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    const rawData = req.body;
    if ('name' in rawData || rawData.name_en !== undefined || rawData.name_he !== undefined || rawData.name_ar !== undefined) {
      const defaultLang = await getDefaultLang();
      const missingField = checkRequiredName(rawData, defaultLang);
      if (missingField) return sendNameRequiredError(res, missingField, defaultLang);
    }
    const schemaData = insertCategorySchema.partial().parse(rawData);
    const multilingualFields: any = {};
    const supportedLanguages = ['en', 'he', 'ar'];
    supportedLanguages.forEach(lang => {
      if ((rawData as any)[`name_${lang}`] !== undefined) multilingualFields[`name_${lang}`] = (rawData as any)[`name_${lang}`];
      if ((rawData as any)[`description_${lang}`] !== undefined) multilingualFields[`description_${lang}`] = (rawData as any)[`description_${lang}`];
    });
    const categoryData = { ...schemaData, ...multilingualFields };
    if ('imageUrl' in categoryData) {
      const existing = await storage.getCategoryById(id);
      if (existing && 'imageUrl' in existing && typeof existing.imageUrl === 'string' && existing.imageUrl && existing.imageUrl !== categoryData.imageUrl) {
        deleteUploadFile(existing.imageUrl);
      }
    }
    const category = await storage.updateCategory(id, categoryData);
    res.json(category);
  } catch (error) {
    console.error("Error updating category:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ message: "Invalid data", errors: error.errors });
    res.status(500).json({ message: "Failed to update category" });
  }
});

router.delete('/categories/:id', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== "admin" && user.role !== "worker" && user.email !== "alexjc55@gmail.com" && user.username !== "admin")) {
      return res.status(403).json({ message: "Admin access required" });
    }
    const id = parseInt(req.params.id);
    const existing = await storage.getCategoryById(id);
    await storage.deleteCategory(id);
    if (existing && 'imageUrl' in existing && typeof existing.imageUrl === 'string' && existing.imageUrl) deleteUploadFile(existing.imageUrl);
    res.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting category:", error);
    if (error.code === '23503' && error.constraint === 'products_category_id_categories_id_fk') {
      return res.status(400).json({ message: "Cannot delete category with existing products", error: "CATEGORY_HAS_PRODUCTS", detail: "This category contains products. Please move or delete all products before deleting the category." });
    }
    res.status(500).json({ message: "Failed to delete category" });
  }
});

router.get('/products', async (req: any, res) => {
  try {
    const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
    let products = await storage.getProducts(categoryId);
    const isAdmin = req.user?.claims?.sub && req.isAuthenticated?.() &&
      (await storage.getUser(req.user.id))?.email === "alexjc55@gmail.com";
    if (!isAdmin) {
      products = products.filter(product => product.isAvailable !== false && product.availabilityStatus !== 'completely_unavailable');
    }

    if (BRANCHES_ENABLED) {
      const branchId = req.query.branchId ? parseInt(req.query.branchId as string) : undefined;
      if (branchId && !isNaN(branchId)) {
        // Public catalog always filters by branch availability — even for admins/workers.
        // Admins manage availability via the admin panel (/api/admin/products), not this route.
        products = await storage.getProductsForBranch(branchId, categoryId, false);
      }
    }

    res.json(products);
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ message: "Failed to fetch products" });
  }
});

router.get('/products/search', async (req: any, res) => {
  try {
    let query = req.query.q as string;
    if (!query) return res.status(400).json({ message: "Search query is required" });
    try { query = decodeURIComponent(query); } catch (e) { }
    const branchIdParam = req.query.branchId ? parseInt(req.query.branchId as string, 10) : null;
    const user = req.user;
    const isAdmin = user && (user.role === "admin" || user.role === "worker");
    let products = await storage.searchProducts(query);
    if (!isAdmin) {
      products = products.filter(product => product.isAvailable !== false && product.availabilityStatus !== 'completely_unavailable');
    }
    // Apply branch-level availability filter when branchId is provided
    const branchesEnabled = process.env.BRANCHES_ENABLED === 'true';
    if (branchesEnabled && branchIdParam && !isNaN(branchIdParam)) {
      const branchAvailability = await storage.getProductBranchAvailabilityByBranch(branchIdParam);
      const overrideMap = new Map(branchAvailability.map(a => [a.productId, a]));
      products = products
        .filter(p => {
          const override = overrideMap.get(p.id);
          if (override) {
            if (!override.isAvailable || override.availabilityStatus === 'completely_unavailable') return false;
          } else {
            if (p.availabilityStatus === 'completely_unavailable') return false;
          }
          return true;
        })
        .map(p => {
          const override = overrideMap.get(p.id);
          if (!override) return p;
          return { ...p, stockStatus: override.stockStatus, availabilityStatus: override.availabilityStatus };
        });
    }
    res.json(products);
  } catch (error) {
    console.error("Error searching products:", error);
    res.status(500).json({ message: "Failed to search products" });
  }
});

router.get('/admin/products', isAuthenticated, async (req: any, res) => {
  try {
    const user = req.user;
    if (!user || (user.role !== "admin" && user.role !== "worker")) {
      return res.status(403).json({ message: "Admin access required" });
    }
    const userId = user.id;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const search = req.query.search as string || '';
    const category = req.query.category as string || 'all';
    const status = req.query.status as string || 'all';
    const sortField = req.query.sortField as string || 'name';
    const sortDirection = req.query.sortDirection as string || 'asc';
    const branchIdRaw = req.query.branchId as string;
    const branchId = branchIdRaw && branchIdRaw !== 'all' ? parseInt(branchIdRaw) : undefined;
    const result = await storage.getProductsPaginated({ page, limit, search, categoryId: category !== 'all' ? parseInt(category) : undefined, status, sortField, sortDirection, branchId: branchId && !isNaN(branchId) ? branchId : undefined });

    // For workers with BRANCHES_ENABLED, include branch-specific availability data
    if (BRANCHES_ENABLED && result.data.length > 0) {
      let workerBranchIds: number[] = [];
      if (user.role === 'worker') {
        const assigned = await storage.getUserBranches(userId);
        if (assigned.length > 0) {
          workerBranchIds = assigned;
        } else {
          const allBranches = await storage.getBranches();
          workerBranchIds = (allBranches as any[]).filter((b: any) => b.isActive).map((b: any) => b.id);
        }
      }
      const targetBranchIds = user.role === 'worker' ? workerBranchIds : [];
      const productIds = result.data.map((p: any) => p.id);
      const branchAvailabilities = targetBranchIds.length > 0
        ? await storage.getProductsBranchAvailabilityByBranchIds(productIds, targetBranchIds)
        : await storage.getProductsBranchAvailabilityByBranchIds(productIds, branchId ? [branchId] : []);

      const availMap = new Map<string, any>();
      for (const av of branchAvailabilities) {
        availMap.set(`${av.productId}_${av.branchId}`, av);
      }

      const enrichedData = result.data.map((p: any) => {
        const branchAvailability = targetBranchIds.length > 0
          ? targetBranchIds.map((bid: number) => availMap.get(`${p.id}_${bid}`) || null).filter(Boolean)
          : branchId ? [availMap.get(`${p.id}_${branchId}`) || null].filter(Boolean) : [];
        return { ...p, branchAvailability };
      });
      return res.json({ ...result, data: enrichedData });
    }

    res.json(result);
  } catch (error) {
    console.error("Error fetching admin products:", error);
    res.status(500).json({ message: "Failed to fetch products" });
  }
});

// Public endpoint: get active volume discounts for multiple products
// Usage: GET /api/products/volume-discounts?productIds=1,2,3
router.get('/products/volume-discounts', async (req, res) => {
  try {
    const productIdsParam = req.query.productIds as string;
    if (!productIdsParam) return res.json({});
    const productIds = productIdsParam.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
    if (productIds.length === 0) return res.json({});
    const result: Record<number, any[]> = {};
    await Promise.all(productIds.map(async (id) => {
      const discounts = await storage.getProductVolumeDiscounts(id);
      result[id] = discounts.filter(d => d.isActive);
    }));
    res.json(result);
  } catch (error) {
    console.error("Error fetching volume discounts:", error);
    res.status(500).json({ message: "Failed to fetch volume discounts" });
  }
});

router.get('/products/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const product = await storage.getProductById(id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (BRANCHES_ENABLED) {
      const branchAvailability = await storage.getProductBranchAvailability(id);
      res.json({ ...product, branchAvailability });
    } else {
      res.json(product);
    }
  } catch (error) {
    console.error("Error fetching product:", error);
    res.status(500).json({ message: "Failed to fetch product" });
  }
});

router.post('/products', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const rawData = req.body;
    if (rawData.discountValue === "") rawData.discountValue = null;
    if (rawData.discountType === "") rawData.discountType = null;
    const { branchAvailability, ...rest } = rawData;
    const defaultLang = await getDefaultLang();
    const missingField = checkRequiredName(rest, defaultLang);
    if (missingField) return sendNameRequiredError(res, missingField, defaultLang);
    const productData = insertProductSchema.parse(rest);
    const product = await storage.createProduct(productData);
    if (BRANCHES_ENABLED && branchAvailability) {
      const validatedAvailability = z.array(insertProductBranchAvailabilitySchema.omit({ productId: true })).parse(branchAvailability);
      await storage.setProductBranchAvailability(product.id, validatedAvailability);
    }
    clearCachePattern('admin-products');
    res.json(product);
  } catch (error) {
    console.error("Error creating product:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ message: "Invalid data", errors: error.errors });
    res.status(500).json({ message: "Failed to create product" });
  }
});

router.put('/products/:id', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    const { branchAvailability, ...rest } = req.body;
    const defaultLang = await getDefaultLang();
    const missingField = checkRequiredName(rest, defaultLang);
    if (missingField) return sendNameRequiredError(res, missingField, defaultLang);
    const productData = insertProductSchema.partial().parse(rest);
    if ('imageUrl' in productData) {
      const existing = await storage.getProductById(id);
      if (existing?.imageUrl && existing.imageUrl !== productData.imageUrl) {
        deleteUploadFile(existing.imageUrl);
      }
    }
    const product = await storage.updateProduct(id, productData);
    if (BRANCHES_ENABLED && branchAvailability) {
      const validatedAvailability = z.array(insertProductBranchAvailabilitySchema.omit({ productId: true })).parse(branchAvailability);
      await storage.setProductBranchAvailability(id, validatedAvailability);
    }
    clearCachePattern('admin-products');
    res.json(product);
  } catch (error) {
    console.error("Error updating product:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ message: "Invalid data", errors: error.errors });
    res.status(500).json({ message: "Failed to update product" });
  }
});

router.put('/admin/products/:id/branch-availability', isAuthenticated, async (req: any, res) => {
  try {
    if (!BRANCHES_ENABLED) return res.status(404).json({ message: "Branches not enabled" });
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid product id" });
    // Accept both: array body directly (from saveProductBranchAvailabilityMutation) or wrapped { branchAvailability: [...] }
    const branchAvailability = Array.isArray(req.body) ? req.body : req.body?.branchAvailability;
    if (!Array.isArray(branchAvailability)) {
      return res.status(400).json({ message: "branchAvailability must be an array" });
    }
    const validatedAvailability = z.array(
      insertProductBranchAvailabilitySchema.omit({ productId: true }).partial().required({ branchId: true })
    ).parse(branchAvailability);
    if (user.role === 'worker') {
      const assignedBranchIds = await storage.getUserBranches(userId);
      let allowedBranchIds: number[];
      if (assignedBranchIds.length > 0) {
        allowedBranchIds = assignedBranchIds;
      } else {
        const allBranches = await storage.getBranches();
        allowedBranchIds = (allBranches as any[]).filter((b: any) => b.isActive).map((b: any) => b.id);
      }
      const filteredEntries = validatedAvailability.filter((e: any) => allowedBranchIds.includes(e.branchId));
      await storage.upsertProductBranchAvailabilityForBranches(id, filteredEntries.map((e: any) => ({
        branchId: e.branchId,
        isAvailable: e.isAvailable ?? true,
        stockStatus: e.stockStatus || 'in_stock',
        availabilityStatus: e.availabilityStatus || 'available',
      })));
    } else {
      await storage.setProductBranchAvailability(id, validatedAvailability.map((e: any) => ({
        branchId: e.branchId,
        isAvailable: e.isAvailable ?? true,
        stockStatus: e.stockStatus || 'in_stock',
        availabilityStatus: e.availabilityStatus || 'available',
      })));
    }
    clearCachePattern('admin-products');
    res.json({ success: true });
  } catch (error) {
    console.error("Error saving product branch availability:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ message: "Invalid data", errors: error.errors });
    res.status(500).json({ message: "Failed to save branch availability" });
  }
});

router.patch('/products/:id', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    const rawData = req.body;
    console.log('Product update - Raw data received:', JSON.stringify(rawData, null, 2));
    if (rawData.discountValue === "") rawData.discountValue = null;
    if (rawData.discountType === "") rawData.discountType = null;
    const { branchAvailability: patchBranchAvailability, ...rawDataWithout } = rawData;
    const schemaData = insertProductSchema.partial().parse(rawDataWithout);
    const multilingualFields: any = {};
    const supportedLanguages = ['en', 'he', 'ar'];
    supportedLanguages.forEach(lang => {
      if ((rawDataWithout as any)[`name_${lang}`] !== undefined) multilingualFields[`name_${lang}`] = (rawDataWithout as any)[`name_${lang}`];
      if ((rawDataWithout as any)[`description_${lang}`] !== undefined) multilingualFields[`description_${lang}`] = (rawDataWithout as any)[`description_${lang}`];
      if ((rawDataWithout as any)[`ingredients_${lang}`] !== undefined) multilingualFields[`ingredients_${lang}`] = (rawDataWithout as any)[`ingredients_${lang}`];
      if ((rawDataWithout as any)[`imageUrl_${lang}`] !== undefined) multilingualFields[`imageUrl_${lang}`] = (rawDataWithout as any)[`imageUrl_${lang}`];
    });
    const productData = { ...schemaData, ...multilingualFields };
    console.log('Product update - Final data for storage:', JSON.stringify(productData, null, 2));
    const product = await storage.updateProduct(id, productData);
    if (BRANCHES_ENABLED && patchBranchAvailability) {
      const validatedAvailability = z.array(insertProductBranchAvailabilitySchema.omit({ productId: true })).parse(patchBranchAvailability);
      await storage.setProductBranchAvailability(id, validatedAvailability);
    }
    console.log('Product update - Result from storage:', JSON.stringify(product, null, 2));
    clearCachePattern('admin-products');
    clearCachePattern('products');
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.json(product);
  } catch (error) {
    console.error("Error updating product:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ message: "Invalid data", errors: error.errors });
    res.status(500).json({ message: "Failed to update product" });
  }
});

router.patch('/products/:id/availability', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    const { availabilityStatus } = req.body;
    if (!["available", "out_of_stock_today", "completely_unavailable"].includes(availabilityStatus)) {
      return res.status(400).json({ message: "Invalid availability status" });
    }
    // Workers update branch-specific availability only for their assigned branches
    if (BRANCHES_ENABLED && user.role === 'worker') {
      let workerBranchIds = await storage.getUserBranches(userId);
      // If worker has "all branches access" (empty assignment), resolve to all active branches
      if (workerBranchIds.length === 0) {
        const allBranches = await storage.getBranches();
        workerBranchIds = (allBranches as any[]).filter((b: any) => b.isActive).map((b: any) => b.id);
      }
      if (workerBranchIds.length > 0) {
        const isAvailable = availabilityStatus !== 'completely_unavailable';
        const entries = workerBranchIds.map((branchId: number) => ({
          branchId,
          isAvailable,
          stockStatus: 'in_stock' as const,
          availabilityStatus: availabilityStatus as "available" | "out_of_stock_today" | "completely_unavailable",
        }));
        await storage.upsertProductBranchAvailabilityForBranches(id, entries);
      }
      const product = await storage.getProductById(id);
      return res.json(product);
    }
    // Admins update global product availability
    const product = await storage.updateProductAvailability(id, availabilityStatus);
    res.json(product);
  } catch (error) {
    console.error("Error updating product availability:", error);
    res.status(500).json({ message: "Failed to update product availability" });
  }
});

router.patch('/products/:id/special-offer', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    const { isSpecialOffer } = req.body;
    if (typeof isSpecialOffer !== 'boolean') {
      return res.status(400).json({ message: "isSpecialOffer must be a boolean" });
    }
    const product = await storage.updateProduct(id, { isSpecialOffer });
    clearCachePattern('admin-products');
    clearCachePattern('products');
    res.json(product);
  } catch (error) {
    console.error("Error toggling special offer:", error);
    res.status(500).json({ message: "Failed to toggle special offer" });
  }
});

router.delete('/products/:id', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const id = parseInt(req.params.id);
    const existingProduct = await storage.getProductById(id);
    if (!existingProduct) {
      return res.status(404).json({ message: "Product not found" });
    }
    await storage.deleteProduct(id);
    if (existingProduct.imageUrl) deleteUploadFile(existingProduct.imageUrl);
    clearCachePattern('admin-products');
    clearCachePattern('products');
    res.json({ message: "Product deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting product:", error);
    if (error.code === '23503' && error.constraint === 'order_items_product_id_products_id_fk') {
      return res.status(409).json({ message: "Cannot delete product: it is used in existing orders", errorCode: "PRODUCT_IN_USE" });
    }
    res.status(500).json({ message: "Failed to delete product" });
  }
});

router.post('/admin/optimize-images', isAuthenticated, async (req: any, res) => {
  try {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: "Только администраторы могут оптимизировать изображения" });
    }
    const imagesDir = path.join(process.cwd(), 'uploads', 'images');
    [optimizedDir, thumbnailsDir].forEach((dir) => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });

    const imageFiles = fs.existsSync(imagesDir)
      ? fs.readdirSync(imagesDir).filter((file) => /\.(jpg|jpeg|png|gif|webp)$/i.test(file))
      : [];

    let processed = 0;
    let optimizedCount = 0;
    let thumbnailsCreated = 0;
    let errors = 0;
    let totalSavings = 0;
    const seenBaseNames = new Set<string>();

    console.log(`🔄 Начинаем оптимизацию ${imageFiles.length} исходных изображений и проверку миниатюр...`);

    // Pass 1: Optimize missing 800px versions & generate missing 200px thumbnails from uploads/images
    for (const file of imageFiles) {
      try {
        const originalPath = path.join(imagesDir, file);
        const nameWithoutExt = path.parse(file).name;
        seenBaseNames.add(nameWithoutExt);

        const isPng = await isPngImage(originalPath);
        const outputExt = isPng ? 'png' : 'jpg';
        const optimizedPath = path.join(optimizedDir, `${nameWithoutExt}.${outputExt}`);
        const thumbnailPath = path.join(thumbnailsDir, `${nameWithoutExt}.jpg`);

        let didWork = false;

        if (!fs.existsSync(optimizedPath)) {
          const originalSize = fs.statSync(originalPath).size;
          if (isPng) {
            await optimizeImagePng(originalPath, optimizedPath, 800);
          } else {
            await optimizeImage(originalPath, optimizedPath, 80, 800);
          }
          const optimizedSize = fs.statSync(optimizedPath).size;
          const savings = Math.max(0, originalSize - optimizedSize);
          totalSavings += savings;
          optimizedCount++;
          didWork = true;
          console.log(`✅ Оптимизировано ${file}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB`);
        }

        if (await needsThumbnailRegeneration(thumbnailPath, THUMBNAIL_SIZE)) {
          await generateThumbnail(originalPath, thumbnailPath, THUMBNAIL_SIZE);
          thumbnailsCreated++;
          didWork = true;
          console.log(`🖼️ Создана/обновлена миниатюра (${THUMBNAIL_SIZE}px): ${nameWithoutExt}.jpg`);
        }

        if (didWork) {
          processed++;
        }
      } catch (error) {
        console.error(`❌ Ошибка обработки ${file}:`, error);
        errors++;
      }
    }

    // Pass 2: Generate missing thumbnails for any already-optimized JPEG/WebP images
    // (covers legacy/migrated stores where uploads/optimized exists without uploads/images)
    let optimizedOnlyCount = 0;
    if (fs.existsSync(optimizedDir)) {
      const optimizedFiles = fs
        .readdirSync(optimizedDir)
        .filter((file) => /\.(jpg|jpeg|webp)$/i.test(file));

      for (const file of optimizedFiles) {
        const nameWithoutExt = path.parse(file).name;
        if (seenBaseNames.has(nameWithoutExt)) continue;
        optimizedOnlyCount++;
        const thumbnailPath = path.join(thumbnailsDir, `${nameWithoutExt}.jpg`);
        if (!(await needsThumbnailRegeneration(thumbnailPath, THUMBNAIL_SIZE))) continue;

        try {
          const sourcePath = path.join(optimizedDir, file);
          await generateThumbnail(sourcePath, thumbnailPath, THUMBNAIL_SIZE);
          thumbnailsCreated++;
          processed++;
          console.log(`🖼️ Создана/обновлена миниатюра из optimized (${THUMBNAIL_SIZE}px): ${nameWithoutExt}.jpg`);
        } catch (error) {
          console.error(`❌ Ошибка создания миниатюры для ${file}:`, error);
          errors++;
        }
      }
    }

    const totalFiles = imageFiles.length + optimizedOnlyCount;
    res.json({
      message: `Оптимизация завершена`,
      processed,
      optimizedCount,
      thumbnailsCreated,
      errors,
      totalFiles,
      totalSavingsKB: Math.round(totalSavings / 1024),
      totalSavingsMB: (totalSavings / (1024 * 1024)).toFixed(2),
    });
  } catch (error) {
    console.error("Ошибка массовой оптимизации:", error);
    res.status(500).json({ message: "Ошибка при оптимизации изображений" });
  }
});

router.post('/upload', isAuthenticated, upload.single('image'), processUploadedImage, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const imageUrl = req.file.optimizedPath || `/uploads/images/${req.file.filename}`;
    const thumbnailUrl = req.file.thumbnailPath || imageUrl;
    res.json({ imageUrl, thumbnailUrl, originalUrl: `/uploads/images/${req.file.filename}`, message: "Image uploaded and optimized successfully" });
  } catch (error) {
    console.error("Error uploading file:", error);
    res.status(500).json({ message: "Failed to upload file" });
  }
});

router.delete('/admin/delete-image', isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = req.user;
    if (!user || (user.role !== 'admin' && user.role !== 'worker')) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const { url } = req.body;
    if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) {
      return res.status(400).json({ message: "Invalid or missing url" });
    }
    deleteUploadFile(url);
    res.json({ message: "File deleted" });
  } catch (error) {
    console.error("Error deleting image file:", error);
    res.status(500).json({ message: "Failed to delete file" });
  }
});

export default router;
