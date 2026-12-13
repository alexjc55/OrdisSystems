import {
  pgTable,
  text,
  varchar,
  timestamp,
  jsonb,
  index,
  serial,
  decimal,
  integer,
  unique,
  boolean,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table (independent authentication)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  username: varchar("username", { length: 50 }).unique().notNull(),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  phone: varchar("phone"),
  defaultAddress: text("default_address"),
  password: varchar("password").notNull(), // For local authentication
  passwordResetToken: varchar("password_reset_token"),
  passwordResetExpires: timestamp("password_reset_expires"),
  role: varchar("role", { enum: ["admin", "worker", "customer"] }).default("customer").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User addresses table for multiple addresses
export const userAddresses = pgTable("user_addresses", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  label: varchar("label", { length: 100 }).notNull(), // "Дом", "Работа", etc.
  address: text("address").notNull(),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Categories table
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }), // Russian (base). Required field determined by defaultLanguage setting
  name_en: varchar("name_en", { length: 255 }),
  name_he: varchar("name_he", { length: 255 }),
  name_ar: varchar("name_ar", { length: 255 }),
  description: text("description"), // Default language (Russian)
  description_en: text("description_en"),
  description_he: text("description_he"),
  description_ar: text("description_ar"),
  icon: varchar("icon", { length: 100 }),
  image: varchar("image", { length: 500 }),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0),
  externalId: varchar("external_id", { length: 255 }),
  externalSource: varchar("external_source", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Products table (removed categoryId - now using many-to-many relation)
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }), // Russian (base). Required field determined by defaultLanguage setting
  name_en: varchar("name_en", { length: 255 }),
  name_he: varchar("name_he", { length: 255 }),
  name_ar: varchar("name_ar", { length: 255 }),
  description: text("description"), // Default language (Russian)
  description_en: text("description_en"),
  description_he: text("description_he"),
  description_ar: text("description_ar"),
  ingredients: text("ingredients"), // Ingredients composition (Russian)
  ingredients_en: text("ingredients_en"),
  ingredients_he: text("ingredients_he"),
  ingredients_ar: text("ingredients_ar"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  unit: varchar("unit", { length: 20 }).default("100g").notNull(), // "100g", "100ml", "piece", "kg", "portion"
  pricePerKg: decimal("price_per_kg", { precision: 10, scale: 2 }).notNull(), // For backward compatibility
  imageUrl: varchar("image_url", { length: 500 }),
  imageUrl_en: varchar("image_url_en", { length: 500 }),
  imageUrl_he: varchar("image_url_he", { length: 500 }),
  imageUrl_ar: varchar("image_url_ar", { length: 500 }),
  isActive: boolean("is_active").default(true).notNull(),
  isAvailable: boolean("is_available").default(true).notNull(),
  stockStatus: varchar("stock_status", { enum: ["in_stock", "low_stock", "out_of_stock"] }).default("in_stock").notNull(),
  availabilityStatus: varchar("availability_status", { enum: ["available", "out_of_stock_today", "completely_unavailable"] }).default("available").notNull(),
  isSpecialOffer: boolean("is_special_offer").default(false).notNull(),
  discountType: varchar("discount_type", { enum: ["percentage", "fixed"] }),
  discountValue: decimal("discount_value", { precision: 10, scale: 2 }),
  sortOrder: integer("sort_order").default(0),
  barcode: varchar("barcode", { length: 50 }), // Barcode for the product (not required)
  externalId: varchar("external_id", { length: 255 }),   // External platform item ID (Wolt/10bis)
  externalSource: varchar("external_source", { length: 50 }), // Platform: 'wolt' | '10bis'
  minOrderQuantity: decimal("min_order_quantity", { precision: 10, scale: 3 }), // For 100g/100ml: hundreds of grams/ml (5.5 = 550g/ml); otherwise product units
  maxOrderQuantity: decimal("max_order_quantity", { precision: 10, scale: 3 }), // Max quantity per order
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Product categories junction table (many-to-many)
export const productCategories = pgTable("product_categories", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }).notNull(),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Ensure unique product-category combinations
  uniq: unique().on(table.productId, table.categoryId),
}));

// Branches table (multi-branch feature, enabled via BRANCHES_ENABLED env var)
export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }), // Russian (base). Required field determined by defaultLanguage setting
  nameEn: varchar("name_en", { length: 255 }),
  nameHe: varchar("name_he", { length: 255 }),
  nameAr: varchar("name_ar", { length: 255 }),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User → branches access mapping (which branches a worker can see)
export const userBranches = pgTable("user_branches", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  branchId: integer("branch_id").references(() => branches.id, { onDelete: "cascade" }).notNull(),
}, (table) => ({
  uniq: unique().on(table.userId, table.branchId),
}));

// Per-branch product availability overrides
export const productBranchAvailability = pgTable("product_branch_availability", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }).notNull(),
  branchId: integer("branch_id").references(() => branches.id, { onDelete: "cascade" }).notNull(),
  isAvailable: boolean("is_available").default(true).notNull(),
  stockStatus: varchar("stock_status", { enum: ["in_stock", "low_stock", "out_of_stock"] }).default("in_stock").notNull(),
  availabilityStatus: varchar("availability_status", { enum: ["available", "out_of_stock_today", "completely_unavailable"] }).default("available").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniq: unique().on(table.productId, table.branchId),
}));

// Orders table
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id),
  branchId: integer("branch_id").references(() => branches.id),
  status: varchar("status", { enum: ["pending", "confirmed", "preparing", "ready", "delivered", "cancelled"] }).default("pending").notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  deliveryFee: decimal("delivery_fee", { precision: 10, scale: 2 }).default("0.00"),
  customerNotes: text("customer_notes"),
  deliveryAddress: text("delivery_address"),
  customerPhone: varchar("customer_phone", { length: 20 }),
  // Guest-specific information (for orders without userId)
  guestName: varchar("guest_name", { length: 255 }),
  guestEmail: varchar("guest_email", { length: 255 }),
  guestPhone: varchar("guest_phone", { length: 20 }),
  // Guest access tokens for secure order viewing
  guestAccessToken: varchar("guest_access_token", { length: 255 }).unique(), // Base64url token for guest order access
  guestAccessTokenExpires: timestamp("guest_access_token_expires"), // Token expiration date
  guestClaimToken: varchar("guest_claim_token", { length: 255 }).unique(), // Token to claim guest order after registration
  orderLanguage: varchar("order_language", { length: 5 }).default("ru"), // Language used when placing order
  deliveryDate: varchar("delivery_date", { length: 20 }), // Format: YYYY-MM-DD
  deliveryTime: varchar("delivery_time", { length: 50 }), // Format: HH:MM - HH:MM
  requestedDeliveryTime: timestamp("requested_delivery_time"),
  paymentMethod: varchar("payment_method", { length: 50 }),
  transactionId: varchar("transaction_id", { length: 255 }), // Payment gateway transaction ID (used for J5 capture/void)
  cancellationReason: text("cancellation_reason"),
  // Loyalty / discount fields
  couponCode: varchar("coupon_code", { length: 50 }),
  couponDiscount: decimal("coupon_discount", { precision: 10, scale: 2 }),
  loyaltyDiscount: decimal("loyalty_discount", { precision: 10, scale: 2 }),
  giftProductId: integer("gift_product_id"),
  discountDetails: jsonb("discount_details"), // JSON breakdown of all applied discounts
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Order items table
export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id).notNull(),
  productId: integer("product_id").references(() => products.id).notNull(),
  quantity: decimal("quantity", { precision: 10, scale: 3 }).notNull(), // weight in kg
  pricePerKg: decimal("price_per_kg", { precision: 10, scale: 2 }).notNull(),
  totalPrice: decimal("total_price", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Store settings table
export const storeSettings = pgTable("store_settings", {
  id: serial("id").primaryKey(),
  storeName: varchar("store_name", { length: 255 }).notNull(),
  welcomeTitle: varchar("welcome_title", { length: 255 }),
  storeDescription: text("store_description"),
  logoUrl: varchar("logo_url", { length: 500 }),
  logoUrl_en: varchar("logo_url_en", { length: 500 }),
  logoUrl_he: varchar("logo_url_he", { length: 500 }),
  logoUrl_ar: varchar("logo_url_ar", { length: 500 }),
  bannerImage: varchar("banner_image", { length: 500 }),
  contactPhone: varchar("contact_phone", { length: 50 }),
  contactEmail: varchar("contact_email", { length: 255 }),
  address: text("address"),
  workingHours: jsonb("working_hours"), // Store as JSON object
  deliveryHours: jsonb("delivery_hours"), // Per-day delivery hours: null=inherit from workingHours, "closed"=no delivery, "HH:MM-HH:MM"=custom window
  deliveryInfo: text("delivery_info"),
  paymentInfo: text("payment_info"),
  aboutUsPhotos: jsonb("about_us_photos").$type<string[]>(), // Array of photo URLs
  aboutUsPhotoOrientation: varchar("about_us_photo_orientation", { length: 20 }).default("horizontal"), // "horizontal" | "vertical"
  aboutUsWaveBg: boolean("about_us_wave_bg").default(true),
  aboutTitle: varchar("about_title", { length: 255 }),
  aboutTitleEn: varchar("about_title_en", { length: 255 }),
  aboutTitleHe: varchar("about_title_he", { length: 255 }),
  aboutTitleAr: varchar("about_title_ar", { length: 255 }),
  showAboutUs: boolean("show_about_us").default(false),
  homeBlockOrder: jsonb("home_block_order").$type<string[] | null>(),
  deliveryFee: decimal("delivery_fee", { precision: 10, scale: 2 }).default("15.00"),
  freeDeliveryFrom: decimal("free_delivery_from", { precision: 10, scale: 2 }).default("50.00"),
  minDeliveryTimeHours: integer("min_delivery_time_hours").default(2), // Minimum hours for delivery
  maxDeliveryTimeDays: integer("max_delivery_time_days").default(4), // Maximum days for delivery
  deliveryTimeMode: varchar("delivery_time_mode", { enum: ["hours", "half_day", "disabled"] }).default("hours"), // Delivery time selection mode: hours (based on working hours), half_day (morning/afternoon), disabled (no time selection)
  paymentMethods: jsonb("payment_methods"), // Array of payment methods
  isDeliveryEnabled: boolean("is_delivery_enabled").default(true),
  isPickupEnabled: boolean("is_pickup_enabled").default(true),
  discountBadgeText: varchar("discount_badge_text", { length: 50 }).default("Скидка"),
  preorderButtonStyle: varchar("preorder_button_style", { length: 20 }).default("tomorrow"),
  checkoutGuestFirst: boolean("checkout_guest_first").default(false),
  showBannerImage: boolean("show_banner_image").default(true),
  showTitleDescription: boolean("show_title_description").default(true),
  showInfoBlocks: boolean("show_info_blocks").default(true),
  infoBlocksPosition: varchar("info_blocks_position", { enum: ["top", "bottom"] }).default("top"), // top = above offers, bottom = below banners
  showSpecialOffers: boolean("show_special_offers").default(true),
  showCategoryMenu: boolean("show_category_menu").default(true),
  weekStartDay: varchar("week_start_day", { length: 10 }).default("monday"), // "monday" or "sunday"
  bottomBanner1Url: varchar("bottom_banner1_url", { length: 500 }),
  bottomBanner1Url_en: varchar("bottom_banner1_url_en", { length: 500 }),
  bottomBanner1Url_he: varchar("bottom_banner1_url_he", { length: 500 }),
  bottomBanner1Url_ar: varchar("bottom_banner1_url_ar", { length: 500 }),
  bottomBanner1Link: varchar("bottom_banner1_link", { length: 500 }),
  bottomBanner2Url: varchar("bottom_banner2_url", { length: 500 }),
  bottomBanner2Url_en: varchar("bottom_banner2_url_en", { length: 500 }),
  bottomBanner2Url_he: varchar("bottom_banner2_url_he", { length: 500 }),
  bottomBanner2Url_ar: varchar("bottom_banner2_url_ar", { length: 500 }),
  bottomBanner2Link: varchar("bottom_banner2_link", { length: 500 }),
  showBottomBanners: boolean("show_bottom_banners").default(false),
  defaultItemsPerPage: integer("default_items_per_page").default(10), // Default pagination size
  headerHtml: text("header_html"), // Custom HTML/JS code for header
  footerHtml: text("footer_html"), // Custom HTML/JS code for footer
  cancellationReasons: jsonb("cancellation_reasons"), // Array of cancellation reason strings
  showWhatsAppChat: boolean("show_whatsapp_chat").default(false), // Enable/disable WhatsApp chat widget
  whatsappPhoneNumber: varchar("whatsapp_phone_number", { length: 20 }), // WhatsApp phone number
  whatsappDefaultMessage: text("whatsapp_default_message"), // Default WhatsApp message
  authPageTitle: varchar("auth_page_title", { length: 255 }).default("Добро пожаловать в eDAHouse"),
  authPageSubtitle: text("auth_page_subtitle").default("Готовые блюда высокого качества с доставкой на дом"),
  authPageFeature1: varchar("auth_page_feature1", { length: 255 }).default("Свежие готовые блюда каждый день"),
  authPageFeature2: varchar("auth_page_feature2", { length: 255 }).default("Быстрая доставка в удобное время"),
  authPageFeature3: varchar("auth_page_feature3", { length: 255 }).default("Широкий выбор блюд на любой вкус"),
  showCartBanner: boolean("show_cart_banner").default(false), // Enable/disable cart banner
  cartBannerType: varchar("cart_banner_type", { enum: ["image", "text"] }).default("text"), // Banner type
  headerStyle: varchar("header_style", { enum: ["classic", "modern", "minimal", "slider"] }).default("classic"), // Header design style
  logoTextMode: varchar("logo_text_mode", { length: 20 }).default("storeName"), // "storeName", "welcomeTitle", "none"
  categoryDisplayStyle: varchar("category_display_style", { length: 20 }).default("default"), // "default", "carousel", "photo_grid"
  productImageAspect: varchar("product_image_aspect", { length: 20 }).default("horizontal"), // "horizontal", "square"
  productImageClickModal: boolean("product_image_click_modal").default(false),
  bannerButtonText: varchar("banner_button_text", { length: 100 }).default("Смотреть каталог"), // Banner button text
  bannerButtonLink: varchar("banner_button_link", { length: 500 }).default("#categories"), // Banner button link
  bannerImageUrl: varchar("banner_image_url", { length: 500 }), // Main banner image URL
  bannerImageUrl_en: varchar("banner_image_url_en", { length: 500 }),
  bannerImageUrl_he: varchar("banner_image_url_he", { length: 500 }),
  bannerImageUrl_ar: varchar("banner_image_url_ar", { length: 500 }),
  cartBannerImage: varchar("cart_banner_image", { length: 500 }), // Banner image URL
  cartBannerImage_en: varchar("cart_banner_image_en", { length: 500 }),
  cartBannerImage_he: varchar("cart_banner_image_he", { length: 500 }),
  cartBannerImage_ar: varchar("cart_banner_image_ar", { length: 500 }),
  cartBannerText: text("cart_banner_text"), // Banner text content
  cartBannerBgColor: varchar("cart_banner_bg_color", { length: 7 }).default("#f97316"), // Background color for text banner
  cartBannerTextColor: varchar("cart_banner_text_color", { length: 7 }).default("#ffffff"), // Text color for text banner
  guestPromoEnabled: boolean("guest_promo_enabled").default(false), // Show custom text in guest checkout info block
  guestPromoText: text("guest_promo_text"), // Custom guest promo text (RU)
  guestPromoText_en: text("guest_promo_text_en"),
  guestPromoText_he: text("guest_promo_text_he"),
  guestPromoText_ar: text("guest_promo_text_ar"),
  workerPermissions: jsonb("worker_permissions").default({
    canManageProducts: true,
    canManageCategories: true,
    canManageOrders: true,
    canViewUsers: false,
    canManageUsers: false,
    canViewSettings: false,
    canManageSettings: false,
    canManageThemes: false,
    canCreateOrders: true,
    canManageTranslations: false
  }),
  defaultLanguage: varchar("default_language", { length: 5 }).default("ru"), // Default site language
  enabledLanguages: jsonb("enabled_languages").default(["ru", "en", "he", "ar"]), // Array of enabled language codes
  languageOrder: jsonb("language_order").default(["ru", "en", "he", "ar"]), // Ordered array of enabled languages (index 0 = default/highest priority)
  
  // Admin features toggles
  enableAdminOrderCreation: boolean("enable_admin_order_creation").default(true), // Enable/disable admin order creation feature
  
  // Barcode system settings
  barcodeSystemEnabled: boolean("barcode_system_enabled").default(false),
  barcodeProductCodeStart: integer("barcode_product_code_start").default(2),
  barcodeProductCodeEnd: integer("barcode_product_code_end").default(5),
  barcodeWeightStart: integer("barcode_weight_start").default(6),
  
  // Slider header settings
  sliderAutoplay: boolean("slider_autoplay").default(true),
  sliderSpeed: integer("slider_speed").default(5000),
  sliderEffect: varchar("slider_effect", { length: 10 }).default("fade"), // fade or slide
  
  // Slide 1 settings
  slide1Image: varchar("slide1_image", { length: 500 }),
  slide1Title: varchar("slide1_title", { length: 255 }),
  slide1Subtitle: text("slide1_subtitle"),
  slide1ButtonText: varchar("slide1_button_text", { length: 100 }),
  slide1ButtonLink: varchar("slide1_button_link", { length: 500 }),
  slide1TextPosition: varchar("slide1_text_position", { length: 20 }).default("left-center"), // left-top, left-center, left-bottom, center-top, center-center, center-bottom, right-top, right-center, right-bottom
  
  // Slide 2 settings
  slide2Image: varchar("slide2_image", { length: 500 }),
  slide2Title: varchar("slide2_title", { length: 255 }),
  slide2Subtitle: text("slide2_subtitle"),
  slide2ButtonText: varchar("slide2_button_text", { length: 100 }),
  slide2ButtonLink: varchar("slide2_button_link", { length: 500 }),
  slide2TextPosition: varchar("slide2_text_position", { length: 20 }).default("left-center"),
  
  // Slide 3 settings
  slide3Image: varchar("slide3_image", { length: 500 }),
  slide3Title: varchar("slide3_title", { length: 255 }),
  slide3Subtitle: text("slide3_subtitle"),
  slide3ButtonText: varchar("slide3_button_text", { length: 100 }),
  slide3ButtonLink: varchar("slide3_button_link", { length: 500 }),
  slide3TextPosition: varchar("slide3_text_position", { length: 20 }).default("left-center"),
  
  // Slide 4 settings
  slide4Image: varchar("slide4_image", { length: 500 }),
  slide4Title: varchar("slide4_title", { length: 255 }),
  slide4Subtitle: text("slide4_subtitle"),
  slide4ButtonText: varchar("slide4_button_text", { length: 100 }),
  slide4ButtonLink: varchar("slide4_button_link", { length: 500 }),
  slide4TextPosition: varchar("slide4_text_position", { length: 20 }).default("left-center"),
  
  // Slide 5 settings
  slide5Image: varchar("slide5_image", { length: 500 }),
  slide5Title: varchar("slide5_title", { length: 255 }),
  slide5Subtitle: text("slide5_subtitle"),
  slide5ButtonText: varchar("slide5_button_text", { length: 100 }),
  slide5ButtonLink: varchar("slide5_button_link", { length: 500 }),
  slide5TextPosition: varchar("slide5_text_position", { length: 20 }).default("left-center"),

  // Slide images - per-language variants (base = Russian)
  slide1Image_en: varchar("slide1_image_en", { length: 500 }),
  slide1Image_he: varchar("slide1_image_he", { length: 500 }),
  slide1Image_ar: varchar("slide1_image_ar", { length: 500 }),
  slide2Image_en: varchar("slide2_image_en", { length: 500 }),
  slide2Image_he: varchar("slide2_image_he", { length: 500 }),
  slide2Image_ar: varchar("slide2_image_ar", { length: 500 }),
  slide3Image_en: varchar("slide3_image_en", { length: 500 }),
  slide3Image_he: varchar("slide3_image_he", { length: 500 }),
  slide3Image_ar: varchar("slide3_image_ar", { length: 500 }),
  slide4Image_en: varchar("slide4_image_en", { length: 500 }),
  slide4Image_he: varchar("slide4_image_he", { length: 500 }),
  slide4Image_ar: varchar("slide4_image_ar", { length: 500 }),
  slide5Image_en: varchar("slide5_image_en", { length: 500 }),
  slide5Image_he: varchar("slide5_image_he", { length: 500 }),
  slide5Image_ar: varchar("slide5_image_ar", { length: 500 }),

  barcodeWeightEnd: integer("barcode_weight_end").default(10),
  barcodeWeightUnit: varchar("barcode_weight_unit").default("grams"),
  
  // Russian fields (base language)
  aboutTextRu: text("about_text_ru"),
  bannerButtonTextRu: varchar("banner_button_text_ru", { length: 100 }),
  
  // Arabic language fields
  storeNameAr: varchar("store_name_ar", { length: 255 }),
  welcomeTitleAr: varchar("welcome_title_ar", { length: 255 }),
  storeDescriptionAr: text("store_description_ar"),
  deliveryInfoAr: text("delivery_info_ar"),
  aboutTextAr: text("about_text_ar"),
  bannerButtonTextAr: varchar("banner_button_text_ar", { length: 100 }),
  discountBadgeTextAr: varchar("discount_badge_text_ar", { length: 50 }),
  whatsappDefaultMessageAr: text("whatsapp_default_message_ar"),
  cartBannerTextAr: text("cart_banner_text_ar"),
  paymentInfoAr: text("payment_info_ar"),
  contactPhoneAr: varchar("contact_phone_ar", { length: 50 }),
  contactEmailAr: varchar("contact_email_ar", { length: 255 }),
  addressAr: text("address_ar"),
  
  // Slider multilingual fields - Arabic
  slide1TitleAr: varchar("slide1_title_ar", { length: 255 }),
  slide1SubtitleAr: text("slide1_subtitle_ar"),
  slide1ButtonTextAr: varchar("slide1_button_text_ar", { length: 100 }),
  slide2TitleAr: varchar("slide2_title_ar", { length: 255 }),
  slide2SubtitleAr: text("slide2_subtitle_ar"),
  slide2ButtonTextAr: varchar("slide2_button_text_ar", { length: 100 }),
  slide3TitleAr: varchar("slide3_title_ar", { length: 255 }),
  slide3SubtitleAr: text("slide3_subtitle_ar"),
  slide3ButtonTextAr: varchar("slide3_button_text_ar", { length: 100 }),
  slide4TitleAr: varchar("slide4_title_ar", { length: 255 }),
  slide4SubtitleAr: text("slide4_subtitle_ar"),
  slide4ButtonTextAr: varchar("slide4_button_text_ar", { length: 100 }),
  slide5TitleAr: varchar("slide5_title_ar", { length: 255 }),
  slide5SubtitleAr: text("slide5_subtitle_ar"),
  slide5ButtonTextAr: varchar("slide5_button_text_ar", { length: 100 }),
  
  // Hebrew fields (for completeness)
  storeNameHe: varchar("store_name_he", { length: 255 }),
  welcomeTitleHe: varchar("welcome_title_he", { length: 255 }),
  storeDescriptionHe: text("store_description_he"),
  deliveryInfoHe: text("delivery_info_he"),
  aboutTextHe: text("about_text_he"),
  bannerButtonTextHe: varchar("banner_button_text_he", { length: 100 }),
  discountBadgeTextHe: varchar("discount_badge_text_he", { length: 50 }),
  whatsappDefaultMessageHe: text("whatsapp_default_message_he"),
  cartBannerTextHe: text("cart_banner_text_he"),
  paymentInfoHe: text("payment_info_he"),
  contactPhoneHe: varchar("contact_phone_he", { length: 50 }),
  contactEmailHe: varchar("contact_email_he", { length: 255 }),
  addressHe: text("address_he"),
  
  // Slider multilingual fields - Hebrew
  slide1TitleHe: varchar("slide1_title_he", { length: 255 }),
  slide1SubtitleHe: text("slide1_subtitle_he"),
  slide1ButtonTextHe: varchar("slide1_button_text_he", { length: 100 }),
  slide2TitleHe: varchar("slide2_title_he", { length: 255 }),
  slide2SubtitleHe: text("slide2_subtitle_he"),
  slide2ButtonTextHe: varchar("slide2_button_text_he", { length: 100 }),
  slide3TitleHe: varchar("slide3_title_he", { length: 255 }),
  slide3SubtitleHe: text("slide3_subtitle_he"),
  slide3ButtonTextHe: varchar("slide3_button_text_he", { length: 100 }),
  slide4TitleHe: varchar("slide4_title_he", { length: 255 }),
  slide4SubtitleHe: text("slide4_subtitle_he"),
  slide4ButtonTextHe: varchar("slide4_button_text_he", { length: 100 }),
  slide5TitleHe: varchar("slide5_title_he", { length: 255 }),
  slide5SubtitleHe: text("slide5_subtitle_he"),
  slide5ButtonTextHe: varchar("slide5_button_text_he", { length: 100 }),
  
  // English fields (for completeness)
  storeNameEn: varchar("store_name_en", { length: 255 }),
  welcomeTitleEn: varchar("welcome_title_en", { length: 255 }),
  storeDescriptionEn: text("store_description_en"),
  deliveryInfoEn: text("delivery_info_en"),
  aboutTextEn: text("about_text_en"),
  bannerButtonTextEn: varchar("banner_button_text_en", { length: 100 }),
  discountBadgeTextEn: varchar("discount_badge_text_en", { length: 50 }),
  whatsappDefaultMessageEn: text("whatsapp_default_message_en"),
  cartBannerTextEn: text("cart_banner_text_en"),
  paymentInfoEn: text("payment_info_en"),
  contactPhoneEn: varchar("contact_phone_en", { length: 50 }),
  contactEmailEn: varchar("contact_email_en", { length: 255 }),
  addressEn: text("address_en"),
  
  // Slider multilingual fields - English
  slide1TitleEn: varchar("slide1_title_en", { length: 255 }),
  slide1SubtitleEn: text("slide1_subtitle_en"),
  slide1ButtonTextEn: varchar("slide1_button_text_en", { length: 100 }),
  slide2TitleEn: varchar("slide2_title_en", { length: 255 }),
  slide2SubtitleEn: text("slide2_subtitle_en"),
  slide2ButtonTextEn: varchar("slide2_button_text_en", { length: 100 }),
  slide3TitleEn: varchar("slide3_title_en", { length: 255 }),
  slide3SubtitleEn: text("slide3_subtitle_en"),
  slide3ButtonTextEn: varchar("slide3_button_text_en", { length: 100 }),
  slide4TitleEn: varchar("slide4_title_en", { length: 255 }),
  slide4SubtitleEn: text("slide4_subtitle_en"),
  slide4ButtonTextEn: varchar("slide4_button_text_en", { length: 100 }),
  slide5TitleEn: varchar("slide5_title_en", { length: 255 }),
  slide5SubtitleEn: text("slide5_subtitle_en"),
  slide5ButtonTextEn: varchar("slide5_button_text_en", { length: 100 }),
  
  modernBlock1Icon: varchar("modern_block1_icon", { length: 50 }), // Icon name for first modern block
  modernBlock1Text: varchar("modern_block1_text", { length: 255 }), // Text for first modern block
  modernBlock2Icon: varchar("modern_block2_icon", { length: 50 }), // Icon name for second modern block
  modernBlock2Text: varchar("modern_block2_text", { length: 255 }), // Text for second modern block
  modernBlock3Icon: varchar("modern_block3_icon", { length: 50 }), // Icon name for third modern block
  modernBlock3Text: varchar("modern_block3_text", { length: 255 }), // Text for third modern block
  
  // Modern block multilingual text - English
  modernBlock1TextEn: varchar("modern_block1_text_en", { length: 255 }),
  modernBlock2TextEn: varchar("modern_block2_text_en", { length: 255 }),
  modernBlock3TextEn: varchar("modern_block3_text_en", { length: 255 }),
  
  // Modern block multilingual text - Hebrew
  modernBlock1TextHe: varchar("modern_block1_text_he", { length: 255 }),
  modernBlock2TextHe: varchar("modern_block2_text_he", { length: 255 }),
  modernBlock3TextHe: varchar("modern_block3_text_he", { length: 255 }),
  
  // Modern block multilingual text - Arabic
  modernBlock1TextAr: varchar("modern_block1_text_ar", { length: 255 }),
  modernBlock2TextAr: varchar("modern_block2_text_ar", { length: 255 }),
  modernBlock3TextAr: varchar("modern_block3_text_ar", { length: 255 }),
  
  // PWA Settings
  pwaIcon: varchar("pwa_icon", { length: 500 }), // PWA app icon URL
  pwaName: varchar("pwa_name", { length: 100 }).default("eDAHouse"), // PWA app name (Russian)
  pwaDescription: text("pwa_description").default("Готовые блюда с доставкой"), // PWA app description (Russian)
  pwaNameEn: varchar("pwa_name_en", { length: 100 }), // PWA app name (English)
  pwaDescriptionEn: text("pwa_description_en"), // PWA app description (English)
  pwaNameHe: varchar("pwa_name_he", { length: 100 }), // PWA app name (Hebrew)
  pwaDescriptionHe: text("pwa_description_he"), // PWA app description (Hebrew)
  pwaNameAr: varchar("pwa_name_ar", { length: 100 }), // PWA app name (Arabic)
  pwaDescriptionAr: text("pwa_description_ar"), // PWA app description (Arabic)
  
  // Email notifications for new orders
  emailNotificationsEnabled: boolean("email_notifications_enabled").default(false),
  orderNotificationEmail: varchar("order_notification_email", { length: 255 }),
  orderNotificationFromName: varchar("order_notification_from_name", { length: 255 }).default("eDAHouse Store"),
  orderNotificationFromEmail: varchar("order_notification_from_email", { length: 255 }).default("noreply@edahouse.com"),
  // SMTP Settings for nodemailer
  smtpHost: varchar("smtp_host", { length: 255 }),
  smtpPort: integer("smtp_port").default(587),
  smtpSecure: boolean("smtp_secure").default(false),
  smtpUser: varchar("smtp_user", { length: 255 }),
  smtpPassword: varchar("smtp_password", { length: 255 }),
  // SendGrid settings (optional for premium delivery)
  sendgridApiKey: varchar("sendgrid_api_key", { length: 255 }),
  useSendgrid: boolean("use_sendgrid").default(false),
  
  // Facebook Conversions API settings
  facebookPixelId: varchar("facebook_pixel_id", { length: 50 }),
  facebookConversionsApiEnabled: boolean("facebook_conversions_api_enabled").default(false),
  facebookAccessToken: varchar("facebook_access_token", { length: 500 }), // Store access token in DB

  // Feed security token
  feedToken: varchar("feed_token", { length: 36 }), // UUID token required on all feed endpoints

  // Mobile menu quick buttons
  mobileQuickButtons: jsonb("mobile_quick_buttons").default([]), // Array of section keys shown as quick buttons in mobile menu

  // Loyalty system settings
  loyaltyDiscountEnabled: boolean("loyalty_discount_enabled").default(false),
  loyaltyDiscountPercent: decimal("loyalty_discount_percent", { precision: 5, scale: 2 }).default("0"),
  giftEnabled: boolean("gift_enabled").default(false),
  giftProductId: integer("gift_product_id"),
  giftProductQuantity: decimal("gift_product_quantity", { precision: 10, scale: 2 }).default("1"),
  giftMinOrderAmount: decimal("gift_min_order_amount", { precision: 10, scale: 2 }).default("300"),

  // Online payment provider config
  // Format: { active: "none"|"hyp"|"payme", hyp: { masof, passP, key, testMode } }
  paymentProviderConfig: jsonb("payment_provider_config"),

  updatedAt: timestamp("updated_at").defaultNow(),
});

// Themes table for theme management
export const themes = pgTable("themes", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: varchar("name", { length: 100 }), // Russian (base). Required field determined by defaultLanguage setting
  name_en: varchar("name_en", { length: 100 }),
  name_he: varchar("name_he", { length: 100 }),
  name_ar: varchar("name_ar", { length: 100 }),
  description: text("description"), // Russian description (base)
  description_en: text("description_en"),
  description_he: text("description_he"),
  description_ar: text("description_ar"),
  isActive: boolean("is_active").default(false),
  
  // Color configuration
  primaryColor: varchar("primary_color", { length: 64 }).notNull().default("hsl(24.6, 95%, 53.1%)"),
  primaryTextColor: varchar("primary_text_color", { length: 20 }).notNull().default("hsl(0, 0%, 100%)"),
  primaryDarkColor: varchar("primary_dark_color", { length: 20 }).notNull().default("hsl(20.5, 90%, 48%)"),
  primaryLightColor: varchar("primary_light_color", { length: 20 }).notNull().default("hsl(24.6, 95%, 96%)"),
  secondaryColor: varchar("secondary_color", { length: 20 }).notNull().default("hsl(210, 40%, 98%)"),
  accentColor: varchar("accent_color", { length: 20 }).notNull().default("hsl(210, 40%, 85%)"),
  
  // Status colors
  successColor: varchar("success_color", { length: 20 }).notNull().default("hsl(142, 76%, 36%)"),
  successLightColor: varchar("success_light_color", { length: 20 }).notNull().default("hsl(142, 76%, 96%)"),
  warningColor: varchar("warning_color", { length: 20 }).notNull().default("hsl(38, 92%, 50%)"),
  warningLightColor: varchar("warning_light_color", { length: 20 }).notNull().default("hsl(38, 92%, 96%)"),
  errorColor: varchar("error_color", { length: 20 }).notNull().default("hsl(0, 84%, 60%)"),
  errorLightColor: varchar("error_light_color", { length: 20 }).notNull().default("hsl(0, 84%, 96%)"),
  infoColor: varchar("info_color", { length: 20 }).notNull().default("hsl(221, 83%, 53%)"),
  infoLightColor: varchar("info_light_color", { length: 20 }).notNull().default("hsl(221, 83%, 96%)"),
  
  // Tomorrow button and out of stock colors
  tomorrowColor: varchar("tomorrow_color", { length: 20 }).notNull().default("hsl(262, 83%, 58%)"),
  tomorrowDarkColor: varchar("tomorrow_dark_color", { length: 20 }).notNull().default("hsl(262, 83%, 48%)"),
  tomorrowLightColor: varchar("tomorrow_light_color", { length: 20 }).notNull().default("hsl(262, 83%, 96%)"),
  outOfStockColor: varchar("out_of_stock_color", { length: 20 }).notNull().default("hsl(0, 84%, 60%)"),
  
  // Info block icon colors
  workingHoursIconColor: varchar("working_hours_icon_color", { length: 20 }).default("hsl(220, 91%, 54%)"),
  contactsIconColor: varchar("contacts_icon_color", { length: 20 }).default("hsl(142, 76%, 36%)"),
  paymentDeliveryIconColor: varchar("payment_delivery_icon_color", { length: 20 }).default("hsl(262, 83%, 58%)"),
  
  // Header layout style
  headerStyle: varchar("header_style", { length: 20 }).default("classic"), // "classic", "modern", "minimal"

  // Category section display style
  categoryDisplayStyle: varchar("category_display_style", { length: 20 }).default("default"), // "default", "carousel", "photo_grid"

  // Product card image display settings
  productImageAspect: varchar("product_image_aspect", { length: 20 }).default("horizontal"), // "horizontal", "square"
  productImageClickModal: boolean("product_image_click_modal").default(false),
  
  // Banner button settings (for minimal header style)
  bannerButtonText: varchar("banner_button_text", { length: 100 }).default("Смотреть каталог"), // Russian (base)
  bannerButtonText_en: varchar("banner_button_text_en", { length: 100 }),
  bannerButtonText_he: varchar("banner_button_text_he", { length: 100 }),
  bannerButtonText_ar: varchar("banner_button_text_ar", { length: 100 }),
  bannerButtonLink: varchar("banner_button_link", { length: 200 }).default("#categories"),
  
  // Logo text mode: what to show next to the logo in the header
  // "storeName" = show store name (default), "welcomeTitle" = show welcome title (light weight), "none" = show nothing
  logoTextMode: varchar("logo_text_mode", { length: 20 }).default("storeName"),

  // Image URLs - multilingual support
  logoUrl: varchar("logo_url", { length: 500 }).default(""),
  logoUrl_en: varchar("logo_url_en", { length: 500 }).default(""),
  logoUrl_he: varchar("logo_url_he", { length: 500 }).default(""),
  logoUrl_ar: varchar("logo_url_ar", { length: 500 }).default(""),
  
  bannerImageUrl: varchar("banner_image_url", { length: 500 }).default(""),
  bannerImageUrl_en: varchar("banner_image_url_en", { length: 500 }).default(""),
  bannerImageUrl_he: varchar("banner_image_url_he", { length: 500 }).default(""),
  bannerImageUrl_ar: varchar("banner_image_url_ar", { length: 500 }).default(""),
  
  // Cart banner settings - multilingual support
  showCartBanner: boolean("show_cart_banner").default(false),
  cartBannerType: varchar("cart_banner_type", { length: 10 }).default("text"),
  cartBannerImage: varchar("cart_banner_image", { length: 500 }).default(""),
  cartBannerImage_en: varchar("cart_banner_image_en", { length: 500 }).default(""),
  cartBannerImage_he: varchar("cart_banner_image_he", { length: 500 }).default(""),
  cartBannerImage_ar: varchar("cart_banner_image_ar", { length: 500 }).default(""),
  cartBannerText: text("cart_banner_text").default(""),
  cartBannerTextEn: text("cart_banner_text_en").default(""),
  cartBannerTextHe: text("cart_banner_text_he").default(""),
  cartBannerTextAr: text("cart_banner_text_ar").default(""),
  cartBannerBgColor: varchar("cart_banner_bg_color", { length: 7 }).default("#f97316"),
  cartBannerTextColor: varchar("cart_banner_text_color", { length: 7 }).default("#ffffff"),
  
  // Bottom banners settings - multilingual support
  showBottomBanners: boolean("show_bottom_banners").default(false),
  bottomBanner1Url: varchar("bottom_banner1_url", { length: 500 }).default(""),
  bottomBanner1Url_en: varchar("bottom_banner1_url_en", { length: 500 }).default(""),
  bottomBanner1Url_he: varchar("bottom_banner1_url_he", { length: 500 }).default(""),
  bottomBanner1Url_ar: varchar("bottom_banner1_url_ar", { length: 500 }).default(""),
  bottomBanner1Link: varchar("bottom_banner1_link", { length: 500 }).default(""),
  bottomBanner2Url: varchar("bottom_banner2_url", { length: 500 }).default(""),
  bottomBanner2Url_en: varchar("bottom_banner2_url_en", { length: 500 }).default(""),
  bottomBanner2Url_he: varchar("bottom_banner2_url_he", { length: 500 }).default(""),
  bottomBanner2Url_ar: varchar("bottom_banner2_url_ar", { length: 500 }).default(""),
  bottomBanner2Link: varchar("bottom_banner2_link", { length: 500 }).default(""),
  
  // Modern header style info blocks
  modernBlock1Icon: varchar("modern_block1_icon", { length: 50 }).default(""),
  modernBlock1Text: varchar("modern_block1_text", { length: 200 }).default(""),
  modernBlock2Icon: varchar("modern_block2_icon", { length: 50 }).default(""),
  modernBlock2Text: varchar("modern_block2_text", { length: 200 }).default(""),
  modernBlock3Icon: varchar("modern_block3_icon", { length: 50 }).default(""),
  modernBlock3Text: varchar("modern_block3_text", { length: 200 }).default(""),
  
  // Visual display settings
  showBannerImage: boolean("show_banner_image").default(true),
  showTitleDescription: boolean("show_title_description").default(true),
  showInfoBlocks: boolean("show_info_blocks").default(true),
  infoBlocksPosition: varchar("info_blocks_position", { length: 10 }).default("top"), // "top" or "bottom"
  showSpecialOffers: boolean("show_special_offers").default(true),
  showCategoryMenu: boolean("show_category_menu").default(true),
  showWhatsAppChat: boolean("show_whatsapp_chat").default(true),
  showAboutUs: boolean("show_about_us").default(false),
  homeBlockOrder: jsonb("home_block_order").$type<string[] | null>(),
  
  // WhatsApp settings
  whatsappPhone: varchar("whatsapp_phone", { length: 20 }).default(""),
  whatsappMessage: text("whatsapp_message").default("Здравствуйте! У меня есть вопрос по заказу."),
  whatsappMessageEn: text("whatsapp_message_en").default(""),
  whatsappMessageHe: text("whatsapp_message_he").default(""),
  whatsappMessageAr: text("whatsapp_message_ar").default(""),
  
  // Neutral colors
  splashBgColor: varchar("splash_bg_color", { length: 20 }).notNull().default("hsl(0, 0%, 100%)"),
  whiteColor: varchar("white_color", { length: 20 }).notNull().default("hsl(0, 0%, 100%)"),
  gray50Color: varchar("gray50_color", { length: 20 }).notNull().default("hsl(210, 40%, 98%)"),
  gray100Color: varchar("gray100_color", { length: 20 }).notNull().default("hsl(210, 40%, 96%)"),
  gray200Color: varchar("gray200_color", { length: 20 }).notNull().default("hsl(214, 32%, 91%)"),
  gray300Color: varchar("gray300_color", { length: 20 }).notNull().default("hsl(213, 27%, 84%)"),
  gray400Color: varchar("gray400_color", { length: 20 }).notNull().default("hsl(215, 20%, 65%)"),
  gray500Color: varchar("gray500_color", { length: 20 }).notNull().default("hsl(215, 16%, 47%)"),
  gray600Color: varchar("gray600_color", { length: 20 }).notNull().default("hsl(215, 19%, 35%)"),
  gray700Color: varchar("gray700_color", { length: 20 }).notNull().default("hsl(215, 25%, 27%)"),
  gray800Color: varchar("gray800_color", { length: 20 }).notNull().default("hsl(217, 33%, 17%)"),
  gray900Color: varchar("gray900_color", { length: 20 }).notNull().default("hsl(222, 47%, 11%)"),
  
  // Typography
  fontFamilyPrimary: varchar("font_family_primary", { length: 100 }).notNull().default("Poppins, sans-serif"),
  fontFamilySecondary: varchar("font_family_secondary", { length: 100 }).notNull().default("Inter, sans-serif"),
  
  // Shadows for hover effects
  primaryShadow: varchar("primary_shadow", { length: 100 }).notNull().default("0 4px 14px 0 rgba(255, 102, 0, 0.3)"),
  successShadow: varchar("success_shadow", { length: 100 }).notNull().default("0 4px 14px 0 rgba(34, 197, 94, 0.3)"),
  warningShadow: varchar("warning_shadow", { length: 100 }).notNull().default("0 4px 14px 0 rgba(245, 158, 11, 0.3)"),
  errorShadow: varchar("error_shadow", { length: 100 }).notNull().default("0 4px 14px 0 rgba(239, 68, 68, 0.3)"),
  infoShadow: varchar("info_shadow", { length: 100 }).notNull().default("0 4px 14px 0 rgba(59, 130, 246, 0.3)"),
  tomorrowShadow: varchar("tomorrow_shadow", { length: 100 }).notNull().default("0 4px 14px 0 rgba(147, 51, 234, 0.3)"),
  grayShadow: varchar("gray_shadow", { length: 100 }).notNull().default("0 4px 14px 0 rgba(107, 114, 128, 0.3)"),
  
  // Slide images - per-language variants (base = Russian)
  slide1Image_en: varchar("slide1_image_en", { length: 500 }),
  slide1Image_he: varchar("slide1_image_he", { length: 500 }),
  slide1Image_ar: varchar("slide1_image_ar", { length: 500 }),
  slide2Image_en: varchar("slide2_image_en", { length: 500 }),
  slide2Image_he: varchar("slide2_image_he", { length: 500 }),
  slide2Image_ar: varchar("slide2_image_ar", { length: 500 }),
  slide3Image_en: varchar("slide3_image_en", { length: 500 }),
  slide3Image_he: varchar("slide3_image_he", { length: 500 }),
  slide3Image_ar: varchar("slide3_image_ar", { length: 500 }),
  slide4Image_en: varchar("slide4_image_en", { length: 500 }),
  slide4Image_he: varchar("slide4_image_he", { length: 500 }),
  slide4Image_ar: varchar("slide4_image_ar", { length: 500 }),
  slide5Image_en: varchar("slide5_image_en", { length: 500 }),
  slide5Image_he: varchar("slide5_image_he", { length: 500 }),
  slide5Image_ar: varchar("slide5_image_ar", { length: 500 }),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Multilingual translations table for database content
export const translations = pgTable("translations", {
  id: serial("id").primaryKey(),
  entityType: varchar("entity_type").notNull(), // "category", "product", "store_settings"
  entityId: varchar("entity_id").notNull(), // ID of the entity being translated
  field: varchar("field").notNull(), // "name", "description", etc.
  language: varchar("language", { length: 2 }).notNull(), // "ru", "en", "he"
  value: text("value").notNull(), // The translated text
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Push notifications subscriptions table
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Marketing notifications history table
export const marketingNotifications = pgTable("marketing_notifications", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  titleEn: text("title_en"),
  messageEn: text("message_en"),
  titleHe: text("title_he"),
  messageHe: text("message_he"),
  titleAr: text("title_ar"),
  messageAr: text("message_ar"),
  sentCount: integer("sent_count").default(0),
  createdBy: text("created_by").notNull(),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow()
});

// Coupons table for discount code system
export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  description: text("description"),
  discountType: varchar("discount_type", { enum: ["percentage", "fixed"] }).notNull(),
  discountValue: decimal("discount_value", { precision: 10, scale: 2 }).notNull(),
  minOrderAmount: decimal("min_order_amount", { precision: 10, scale: 2 }).default("0"),
  maxUses: integer("max_uses"), // null = unlimited
  currentUses: integer("current_uses").default(0).notNull(),
  // usageType: 'single' = one-time total, 'multi' = up to maxUses, 'per_customer' = once per user
  usageType: varchar("usage_type", { enum: ["single", "multi", "per_customer"] }).default("multi").notNull(),
  // scope: 'order' = applies to whole order total; 'product' = applies only to matching product subtotals
  scope: varchar("scope", { enum: ["order", "product"] }).default("order").notNull(),
  // When set, only this customer email is allowed to use the coupon (legacy single-value)
  targetCustomerEmail: varchar("target_customer_email", { length: 255 }),
  // When set, only this user ID is allowed to use the coupon (legacy single-value)
  targetUserId: varchar("target_user_id", { length: 255 }).references(() => users.id),
  // Multi-customer targeting (array of emails / user IDs)
  targetCustomerEmails: jsonb("target_customer_emails").$type<string[]>(),
  targetUserIds: jsonb("target_user_ids").$type<string[]>(),
  // When set (non-empty array), coupon applies only to these product IDs
  applicableProductIds: jsonb("applicable_product_ids").$type<number[]>(),
  // If true, coupon discount stacks on top of loyalty discount; if false (default) coupon replaces loyalty
  stacksWithLoyalty: boolean("stacks_with_loyalty").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  expiresAt: timestamp("expires_at"), // null = no expiry
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Coupon uses table to track which orders used which coupons
export const couponUses = pgTable("coupon_uses", {
  id: serial("id").primaryKey(),
  couponId: integer("coupon_id").references(() => coupons.id).notNull(),
  orderId: integer("order_id").references(() => orders.id).notNull(),
  userId: varchar("user_id").references(() => users.id),
  usedAt: timestamp("used_at").defaultNow(),
});

// Product volume discounts table
export const productVolumeDiscounts = pgTable("product_volume_discounts", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }).notNull(),
  minQuantity: decimal("min_quantity", { precision: 10, scale: 3 }).notNull(),
  discountType: varchar("discount_type", { enum: ["percentage", "fixed"] }).notNull(),
  discountValue: decimal("discount_value", { precision: 10, scale: 2 }).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Pending payments table — temporary orders awaiting online payment confirmation
export const pendingPayments = pgTable("pending_payments", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 128 }).notNull().unique(), // UUID passed to payment gateway, returned in callback
  orderData: jsonb("order_data").notNull(), // Full order snapshot (InsertOrder)
  orderItems: jsonb("order_items").notNull(), // Cart items snapshot
  userId: varchar("user_id").references(() => users.id), // null for guests
  status: varchar("status", { enum: ["pending", "completed", "failed", "expired"] }).default("pending").notNull(),
  transactionId: varchar("transaction_id", { length: 255 }), // Transaction ID returned by payment gateway
  verification: jsonb("verification").$type<import("./payment-verification").PaymentVerificationContext>(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }).unique(),
  providerApprovalRequired: boolean("provider_approval_required"), // null for legacy payments; snapshot non-J5 Grow at initiation
  providerApprovedAt: timestamp("provider_approved_at"), // independent of order creation
  providerApprovalAttemptedAt: timestamp("provider_approval_attempted_at"), // committed BEFORE contacting Grow
  providerApprovalReference: varchar("provider_approval_reference", { length: 255 }), // operator's Grow confirmation reference
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(), // Auto-expire after 3 hours
});

// Closed dates table (holidays and special closures)
// One durable automatic delivery intent per order and audience.
export const paymentEmailOutbox = pgTable("payment_email_outbox", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  audience: varchar("audience", { enum: ["admin", "guest"] }).notNull(),
  recipient: text("recipient").notNull(),
  checkoutSnapshot: jsonb("checkout_snapshot").$type<import("./order-email").CheckoutEmailSnapshot>(),
  status: varchar("status", { enum: ["pending", "sent", "failed"] }).notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  availableAt: timestamp("available_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  sentAt: timestamp("sent_at"),
  lastError: text("last_error"),
}, table => [
  unique("payment_email_outbox_order_audience_key").on(table.orderId, table.audience),
  index("payment_email_outbox_due_idx").on(table.status, table.availableAt),
]);

export const closedDates = pgTable("closed_dates", {
  id: serial("id").primaryKey(),
  date: varchar("date", { length: 10 }).notNull().unique(), // YYYY-MM-DD format
  reason: text("reason").notNull(), // Russian description
  reason_en: text("reason_en"),
  reason_he: text("reason_he"),
  reason_ar: text("reason_ar"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Relations - Simplified to avoid Drizzle ORM issues
export const productsRelations = relations(products, ({ many }) => ({
  orderItems: many(orderItems),
}));

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  addresses: many(userAddresses),
}));

export const userAddressesRelations = relations(userAddresses, ({ one }) => ({
  user: one(users, {
    fields: [userAddresses.userId],
    references: [users.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

// Schemas for validation
export const insertCategorySchema = createInsertSchema(categories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  unit: z.enum(["100g", "100ml", "piece", "portion", "kg"]).default("100g"),
  discountType: z.enum(["percentage", "fixed"]).nullable().optional(),
  discountValue: z.string().nullable().optional(),
  categoryIds: z.array(z.number()).optional(), // Array of category IDs for many-to-many
});

export const insertProductCategorySchema = createInsertSchema(productCategories).omit({
  id: true,
  createdAt: true,
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrderItemSchema = createInsertSchema(orderItems).omit({
  id: true,
  createdAt: true,
});

export const insertStoreSettingsSchema = createInsertSchema(storeSettings).omit({
  id: true,
  updatedAt: true,
}).extend({
  defaultItemsPerPage: z.number().int().min(1).max(1000).default(10),
  headerHtml: z.string().optional(),
  footerHtml: z.string().optional(),
  defaultLanguage: z.string().optional(),
  enabledLanguages: z.array(z.string()).optional(),
  languageOrder: z.array(z.string()).optional(),
  aboutUsPhotos: z.array(z.string()).nullable().optional(),
  aboutUsPhotoOrientation: z.enum(["horizontal", "vertical"]).optional(),
  aboutUsWaveBg: z.boolean().optional(),
  homeBlockOrder: z.array(z.string()).nullable().optional(),
});

export const updateStoreSettingsSchema = insertStoreSettingsSchema.partial();

export const insertUserAddressSchema = createInsertSchema(userAddresses).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Base schema without transform for updateThemeSchema
const baseThemeSchema = createInsertSchema(themes).omit({
  createdAt: true,
  updatedAt: true,
}).extend({
  // Make WhatsApp fields optional in base schema
  whatsappPhone: z.string().nullable().optional(),
  whatsappMessage: z.string().nullable().optional(),
});

export const insertThemeSchema = z.object({
  id: z.string().optional(),
  name: z.string().nullable().optional(),
  name_en: z.string().nullable().optional(),
  name_he: z.string().nullable().optional(),
  name_ar: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  description_en: z.string().nullable().optional(),
  description_he: z.string().nullable().optional(),
  description_ar: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  primaryColor: z.string().nullable().transform(val => val || "hsl(24.6, 95%, 53.1%)"),
  primaryTextColor: z.string().nullable().transform(val => val || "hsl(0, 0%, 100%)"),
  primaryDarkColor: z.string().nullable().transform(val => val || "hsl(20.5, 90%, 48%)"),
  primaryLightColor: z.string().nullable().transform(val => val || "hsl(24.6, 95%, 96%)"),
  secondaryColor: z.string().nullable().transform(val => val || "hsl(210, 40%, 98%)"),
  accentColor: z.string().nullable().transform(val => val || "hsl(210, 40%, 85%)"),
  successColor: z.string().nullable().transform(val => val || "hsl(142, 76%, 36%)"),
  successLightColor: z.string().nullable().transform(val => val || "hsl(142, 76%, 96%)"),
  warningColor: z.string().nullable().transform(val => val || "hsl(38, 92%, 50%)"),
  warningLightColor: z.string().nullable().transform(val => val || "hsl(38, 92%, 96%)"),
  errorColor: z.string().nullable().transform(val => val || "hsl(0, 84%, 60%)"),
  errorLightColor: z.string().nullable().transform(val => val || "hsl(0, 84%, 96%)"),
  infoColor: z.string().nullable().transform(val => val || "hsl(221, 83%, 53%)"),
  infoLightColor: z.string().nullable().transform(val => val || "hsl(221, 83%, 96%)"),
  tomorrowColor: z.string().nullable().transform(val => val || "hsl(262, 83%, 58%)"),
  tomorrowDarkColor: z.string().nullable().transform(val => val || "hsl(262, 83%, 48%)"),
  tomorrowLightColor: z.string().nullable().transform(val => val || "hsl(262, 83%, 96%)"),
  outOfStockColor: z.string().nullable().transform(val => val || "hsl(0, 84%, 60%)"),
  workingHoursIconColor: z.string().nullable().transform(val => val || "hsl(220, 91%, 54%)"),
  contactsIconColor: z.string().nullable().transform(val => val || "hsl(142, 76%, 36%)"),
  paymentDeliveryIconColor: z.string().nullable().transform(val => val || "hsl(262, 83%, 58%)"),
  headerStyle: z.string().nullable().transform(val => val || "classic"),
  categoryDisplayStyle: z.string().nullable().transform(val => val || "default"),
  productImageAspect: z.string().nullable().transform(val => val || "horizontal"),
  productImageClickModal: z.boolean().nullable().transform(val => val ?? false),
  splashBgColor: z.string().nullable().transform(val => val || "hsl(0, 0%, 100%)"),
  whiteColor: z.string().nullable().transform(val => val || "hsl(0, 0%, 100%)"),
  gray50Color: z.string().nullable().transform(val => val || "hsl(210, 40%, 98%)"),
  gray100Color: z.string().nullable().transform(val => val || "hsl(210, 40%, 96%)"),
  gray200Color: z.string().nullable().transform(val => val || "hsl(214, 32%, 91%)"),
  gray300Color: z.string().nullable().transform(val => val || "hsl(213, 27%, 84%)"),
  gray400Color: z.string().nullable().transform(val => val || "hsl(215, 20%, 65%)"),
  gray500Color: z.string().nullable().transform(val => val || "hsl(215, 16%, 47%)"),
  gray600Color: z.string().nullable().transform(val => val || "hsl(215, 19%, 35%)"),
  gray700Color: z.string().nullable().transform(val => val || "hsl(215, 25%, 27%)"),
  gray800Color: z.string().nullable().transform(val => val || "hsl(217, 33%, 17%)"),
  gray900Color: z.string().nullable().transform(val => val || "hsl(222, 47%, 11%)"),
  fontFamilyPrimary: z.string().nullable().transform(val => val || "Poppins, sans-serif"),
  fontFamilySecondary: z.string().nullable().transform(val => val || "Inter, sans-serif"),
  primaryShadow: z.string().nullable().transform(val => val || "0 4px 14px 0 rgba(255, 102, 0, 0.3)"),
  successShadow: z.string().nullable().transform(val => val || "0 4px 14px 0 rgba(34, 197, 94, 0.3)"),
  warningShadow: z.string().nullable().transform(val => val || "0 4px 14px 0 rgba(245, 158, 11, 0.3)"),
  errorShadow: z.string().nullable().transform(val => val || "0 4px 14px 0 rgba(239, 68, 68, 0.3)"),
  infoShadow: z.string().nullable().transform(val => val || "0 4px 14px 0 rgba(59, 130, 246, 0.3)"),
  tomorrowShadow: z.string().nullable().transform(val => val || "0 4px 14px 0 rgba(147, 51, 234, 0.3)"),
  grayShadow: z.string().nullable().transform(val => val || "0 4px 14px 0 rgba(107, 114, 128, 0.3)"),
  
  // Banner button settings
  bannerButtonText: z.string().nullable().transform(val => val || "Смотреть каталог"),
  bannerButtonLink: z.string().nullable().transform(val => val || "#categories"),
  
  // Modern header style info blocks
  modernBlock1Icon: z.string().nullable().transform(val => val || ""),
  modernBlock1Text: z.string().nullable().transform(val => val || ""),
  modernBlock2Icon: z.string().nullable().transform(val => val || ""),
  modernBlock2Text: z.string().nullable().transform(val => val || ""),
  modernBlock3Icon: z.string().nullable().transform(val => val || ""),
  modernBlock3Text: z.string().nullable().transform(val => val || ""),
  
  // Visual display settings
  showBannerImage: z.boolean().nullable().transform(val => val ?? true),
  showTitleDescription: z.boolean().nullable().transform(val => val ?? true),
  showInfoBlocks: z.boolean().nullable().transform(val => val ?? true),
  infoBlocksPosition: z.string().nullable().transform(val => val || "top"),
  showSpecialOffers: z.boolean().nullable().transform(val => val ?? true),
  showCategoryMenu: z.boolean().nullable().transform(val => val ?? true),
  showWhatsAppChat: z.boolean().nullable().transform(val => val ?? true),
  showAboutUs: z.boolean().nullable().optional().transform(val => val ?? false),
  homeBlockOrder: z.array(z.string()).nullable().optional(),
  
  // WhatsApp settings
  whatsappPhone: z.string().nullable().transform(val => val || ""),
  whatsappMessage: z.string().nullable().transform(val => val || "Здравствуйте! У меня есть вопрос по заказу."),

  // Guest promo block settings
  guestPromoEnabled: z.boolean().nullable().transform(val => val ?? false),
  guestPromoText: z.string().nullable().transform(val => val || ""),
  guestPromoText_en: z.string().nullable().transform(val => val || ""),
  guestPromoText_he: z.string().nullable().transform(val => val || ""),
  guestPromoText_ar: z.string().nullable().transform(val => val || "")
});

export const updateThemeSchema = baseThemeSchema.partial().omit({
  id: true,
  isActive: true,
});

export const insertCouponSchema = createInsertSchema(coupons).omit({
  id: true,
  currentUses: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.string(),
  minOrderAmount: z.string().optional(),
  maxUses: z.number().int().nullable().optional(),
  isActive: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  usageType: z.enum(["single", "multi", "per_customer"]).optional(),
  scope: z.enum(["order", "product"]).optional(),
  targetCustomerEmail: z.string().email().nullable().optional(),
  targetUserId: z.string().nullable().optional(),
  targetCustomerEmails: z.array(z.string().email()).nullable().optional(),
  targetUserIds: z.array(z.string()).nullable().optional(),
  applicableProductIds: z.array(z.number().int()).nullable().optional(),
  stacksWithLoyalty: z.boolean().optional(),
});

export const insertProductVolumeDiscountSchema = createInsertSchema(productVolumeDiscounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.string(),
  minQuantity: z.string(),
  isActive: z.boolean().optional(),
});

export const insertClosedDateSchema = createInsertSchema(closedDates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBranchSchema = createInsertSchema(branches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserBranchSchema = createInsertSchema(userBranches).omit({
  id: true,
});

export const insertProductBranchAvailabilitySchema = createInsertSchema(productBranchAvailability).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPendingPaymentSchema = createInsertSchema(pendingPayments, {
  verification: z.object({
    provider: z.string(), merchant: z.string(), amountInAgorot: z.number().int().positive(),
    j5: z.boolean(), notifySecret: z.string(),
    processId: z.string().optional(), processToken: z.string().optional(), saleId: z.string().optional(),
  }).nullable().optional(),
}).omit({
  id: true,
  createdAt: true,
  orderId: true,
});

// Types
export type Coupon = typeof coupons.$inferSelect;
export type InsertCoupon = z.infer<typeof insertCouponSchema>;
export type CouponUse = typeof couponUses.$inferSelect;
export type ProductVolumeDiscount = typeof productVolumeDiscounts.$inferSelect;
export type InsertProductVolumeDiscount = z.infer<typeof insertProductVolumeDiscountSchema>;
export type PendingPayment = typeof pendingPayments.$inferSelect;
export type InsertPendingPayment = z.infer<typeof insertPendingPaymentSchema>;

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Category = typeof categories.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;
export type OrderItem = typeof orderItems.$inferSelect;
export type InsertStoreSettings = z.infer<typeof insertStoreSettingsSchema>;
export type StoreSettings = typeof storeSettings.$inferSelect;
export type InsertUserAddress = z.infer<typeof insertUserAddressSchema>;
export type UserAddress = typeof userAddresses.$inferSelect;
export type InsertTheme = z.infer<typeof insertThemeSchema>;
export type Theme = typeof themes.$inferSelect;
export type InsertClosedDate = z.infer<typeof insertClosedDateSchema>;
export type ClosedDate = typeof closedDates.$inferSelect;
export type InsertBranch = z.infer<typeof insertBranchSchema>;
export type Branch = typeof branches.$inferSelect;
export type InsertUserBranch = z.infer<typeof insertUserBranchSchema>;
export type UserBranch = typeof userBranches.$inferSelect;
export type InsertProductBranchAvailability = z.infer<typeof insertProductBranchAvailabilitySchema>;
export type ProductBranchAvailability = typeof productBranchAvailability.$inferSelect;

// Extended types with relations
export type InsertProductCategory = z.infer<typeof insertProductCategorySchema>;
export type ProductCategory = typeof productCategories.$inferSelect;
export type ProductWithCategories = Product & {
  categories: Category[];
};
export type ProductWithCategory = Product & {
  category: Category;
};

export type OrderWithItems = Order & {
  items: Array<OrderItem & { product: Product }>;
  user: import("./user-dto").PublicUser | null;
};

export type CategoryWithProducts = Category & {
  products: Product[];
};

export type CategoryWithCount = Category & {
  productCount: number;
};
