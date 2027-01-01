'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { Product, ProductVariant, Order, InventoryLogEntry, InventoryStatus, Review, Coupon, ShippingConfig, PincodeZoneRule, ProductShippingRule, CodConfig, HomepageConfig, HomepageSectionMeta } from '@/types';
import { products as initialProducts, computeInventoryStatus } from '@/data/products';
import { initialOrders } from '@/data/orders';
import { initialInventoryLogs } from '@/data/inventoryLogs';
import { reviews as initialReviewsData } from '@/data/reviews';
import { coupons as initialCouponsData } from '@/data/coupons';
import { initialShippingConfig } from '@/data/shipping';
import { initialHomepageConfig } from '@/data/homepage';
import { blogPosts as initialBlogPostsData, BlogPost } from '@/data/blogPosts';
import { 
  dbFetchProducts, dbSaveProduct, dbDeleteProduct,
  dbFetchOrders, dbSaveOrder,
  dbFetchReviews, dbSaveReview, dbDeleteReview,
  dbFetchCoupons, dbSaveCoupon, dbDeleteCoupon,
  dbFetchBlogPosts, dbSaveBlogPost, dbDeleteBlogPost,
  dbSaveCategory, dbSaveStoreSettings, dbSaveShippingConfig,
  dbSaveHomepageConfig, dbSaveInventoryLog, dbFetchAllCollections
} from '@/utils/supabaseDb';

export type AdminRole = 'Super Admin' | 'Store Manager' | 'Inventory Admin';

export interface AdminUser {
  name: string;
  email: string;
  role: AdminRole;
  avatar?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  productCount: number;
  featured: boolean;
  status: 'Active' | 'Draft';
}

export type { Review, Coupon };

export interface StoreContent {
  announcementBarText: string;
  announcementActive: boolean;
  heroHeading: string;
  heroSubheading: string;
  bannerTagline: string;
}

export interface StoreSettings {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  currencySymbol: string;
  taxRatePercent: number;
  freeShippingThreshold: number;
  razorpayMode: 'Live' | 'Test';
  autoFulfillDigital: boolean;
}

export interface AdminCredentials {
  name: string;
  email: string;
  avatar?: string;
}

interface AdminContextType {
  // Auth state
  isAdminAuthenticated: boolean;
  isAdminAuthLoading: boolean;
  adminUser: AdminUser | null;
  adminRole: AdminRole;
  adminCredentials: AdminCredentials;
  updateAdminCredentials: (credentials: {
    name?: string;
    email?: string;
    avatar?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  adminLogin: (password: string, role?: AdminRole) => Promise<{ success: boolean; error?: string }>;
  adminLogout: () => Promise<void>;
  switchRole: (role: AdminRole) => void;

  // Products & Inventory & Orders
  products: Product[];
  orders: Order[];
  inventoryLogs: InventoryLogEntry[];
  updateProductStock: (productId: string, newStock: number) => void;
  updateProductPrice: (productId: string, newPrice: number) => void;
  updateVariantStock: (productId: string, variantId: string, newStock: number) => void;
  updateVariantPrice: (productId: string, variantId: string, newPrice: number) => void;
  addVariantToProduct: (productId: string, variant: ProductVariant) => void;
  removeVariantFromProduct: (productId: string, variantId: string) => void;
  updateOrderStatus: (orderId: string, status: Order['status'], note?: string) => void;
  updateOrderTracking: (orderId: string, trackingNumber: string, courierPartner?: string, trackingUrl?: string) => void;
  cancelOrder: (orderId: string, reason: string) => void;
  processRefund: (orderId: string, refundAmount: number, reason: string) => void;
  sendCustomerNotification: (orderId: string, type: 'Email' | 'SMS' | 'WhatsApp', subject: string, message: string) => void;
  addNewProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (productId: string) => void;
  restoreDefaultProducts: () => void;
  duplicateProduct: (productId: string) => void;
  archiveProduct: (productId: string) => void;
  setPublishStatus: (productId: string, status: 'Published' | 'Draft' | 'Unpublished' | 'Archived') => void;
  reorderProductImages: (productId: string, images: string[]) => void;
  setPrimaryImage: (productId: string, imageIndex: number) => void;
  addNewOrder: (order: Order, orderVerificationToken?: string) => void;
  reduceInventory: (items: { productId: string; variantId?: string; quantity: number }[]) => void;
  reserveStock: (items: { productId: string; variantId?: string; quantity: number }[]) => { success: boolean; message?: string };
  releaseStock: (items: { productId: string; variantId?: string; quantity: number }[]) => void;
  commitReservation: (items: { productId: string; variantId?: string; quantity: number }[], orderNumber: string) => void;
  adjustStock: (productId: string, variantId: string | undefined, newStock: number, reason: string, adminName?: string) => void;
  setProductStatus: (productId: string, status: InventoryStatus) => void;

  // New Dashboard Sections Data
  categories: Category[];
  addCategory: (cat: Category) => void;
  updateCategoryStatus: (id: string, status: Category['status']) => void;
  reviews: Review[];
  addReview: (review: Review) => void;
  updateReviewStatus: (id: string, status: Review['status']) => void;
  deleteReview: (id: string) => void;
  replyToReview: (id: string, replyText: string) => void;
  voteReviewHelpful: (id: string, isHelpful: boolean) => void;
  coupons: Coupon[];
  addCoupon: (coupon: Coupon) => void;
  updateCoupon: (coupon: Coupon) => void;
  deleteCoupon: (id: string) => void;
  toggleCouponStatus: (id: string) => void;
  recordCouponUsage: (code: string) => void;
  storeContent: StoreContent;
  updateStoreContent: (newContent: Partial<StoreContent>) => void;
  storeSettings: StoreSettings;
  updateStoreSettings: (newSettings: Partial<StoreSettings>) => void;
  shippingConfig: ShippingConfig;
  updateShippingConfig: (newConfig: Partial<ShippingConfig>) => void;
  addPincodeZone: (zone: PincodeZoneRule) => void;
  updatePincodeZone: (zone: PincodeZoneRule) => void;
  deletePincodeZone: (id: string) => void;
  updateProductShippingRule: (rule: ProductShippingRule) => void;
  deleteProductShippingRule: (productId: string) => void;
  updateCodConfig: (codConfig: Partial<CodConfig>) => void;

  // Homepage CMS State & Handlers
  homepageConfig: HomepageConfig;
  updateHomepageConfig: (newConfig: Partial<HomepageConfig>) => void;
  updateSectionOrder: (sections: HomepageSectionMeta[]) => void;
  toggleSectionEnabled: (sectionId: string, enabled: boolean) => void;
  resetHomepageConfigToDefault: () => void;

  // Blog CMS State & Handlers
  blogPosts: BlogPost[];
  addNewBlogPost: (post: BlogPost) => void;
  updateBlogPost: (post: BlogPost) => void;
  deleteBlogPost: (postId: string) => void;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

const defaultAdminCredentials: AdminCredentials = {
  name: 'Store Admin',
  email: '',
  avatar: undefined
};

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isLoadedRef = React.useRef(false);
  const [productsList, setProductsList] = useState<Product[]>(initialProducts);
  const [ordersList, setOrdersList] = useState<Order[]>(initialOrders);
  const [logsList, setLogsList] = useState<InventoryLogEntry[]>(initialInventoryLogs);
  const [adminCredentials, setAdminCredentialsState] = useState<AdminCredentials>(defaultAdminCredentials);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAdminAuthLoading, setIsAdminAuthLoading] = useState<boolean>(true);
  const [role, setRole] = useState<AdminRole>('Super Admin');
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  const [categoriesList, setCategoriesList] = useState<Category[]>([
    { id: 'cat-1', name: 'Shilajit', slug: 'shilajit', description: 'Pure Himalayan Resin & Gold Grade Supplements', productCount: 4, featured: true, status: 'Active' },
    { id: 'cat-2', name: 'Organic Ghee', slug: 'organic-ghee', description: 'Traditional Pure Cow Desi Ghee', productCount: 3, featured: true, status: 'Active' },
    { id: 'cat-3', name: 'Kashmiri Kesar', slug: 'kashmiri-kesar', description: 'Pure Mongra Saffron Strands', productCount: 2, featured: true, status: 'Active' },
    { id: 'cat-4', name: 'Herbal Teas', slug: 'herbal-teas', description: 'Artisanal Pahadi Chamomile & Rhododendron Teas', productCount: 5, featured: false, status: 'Active' },
    { id: 'cat-5', name: 'Wild Honey', slug: 'wild-honey', description: 'Unprocessed Himalayan Multiflora Honey', productCount: 3, featured: true, status: 'Active' },
    { id: 'cat-6', name: 'Ayurvedic Oils', slug: 'ayurvedic-oils', description: 'Cold-pressed Apricot & Walnut Seed Oils', productCount: 2, featured: false, status: 'Draft' },
  ]);

  const [reviewsList, setReviewsList] = useState<Review[]>(initialReviewsData);
  const [couponsList, setCouponsList] = useState<Coupon[]>(initialCouponsData);

  const [storeContent, setStoreContent] = useState<StoreContent>({
    announcementBarText: '🏔️ Pure Himalayan Shilajit & Pure Cow Ghee - 100% Organic Purity | Free Shipping above ₹999!',
    announcementActive: true,
    heroHeading: 'Pure Himalayan Wellness, Harvested From High Altitudes',
    heroSubheading: 'Authentic 100% pure Himalayan Shilajit, Pure Cow Ghee & Mongra Kesar delivered direct from Uttarakhand villagers to your doorstep.',
    bannerTagline: 'Uncompromising Quality • Handcrafted in Small Batches • Zero Chemicals'
  });

  const [storeSettings, setStoreSettings] = useState<StoreSettings>({
    storeName: 'The Pahadi Sher',
    supportEmail: 'chhavibohra@gmail.com',
    supportPhone: '+91 9997408567',
    currencySymbol: '₹',
    taxRatePercent: 5,
    freeShippingThreshold: 999,
    razorpayMode: 'Test',
    autoFulfillDigital: false
  });

  const [shippingConfig, setShippingConfig] = useState<ShippingConfig>(initialShippingConfig);
  const [homepageConfig, setHomepageConfig] = useState<HomepageConfig>(initialHomepageConfig);

  // Read local/session storage ONCE after client mount to prevent SSR hydration mismatches
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Load products
    const savedProds = localStorage.getItem('pahadi_products');
    if (savedProds) {
      try {
        const parsed = JSON.parse(savedProds);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const seenIds = new Set<string>();
          const uniqueParsed = parsed.filter((p: Product) => {
            if (seenIds.has(p.id)) return false;
            seenIds.add(p.id);
            return true;
          });
          const missing = initialProducts.filter(p => !seenIds.has(p.id));
          setProductsList([...uniqueParsed, ...missing]);
        }
      } catch (e) {
        console.error('Failed to parse saved products', e);
      }
    }

    // Load orders
    const savedOrders = localStorage.getItem('pahadi_orders');
    if (savedOrders) {
      try {
        const parsed = JSON.parse(savedOrders);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setOrdersList(parsed.filter((o: Order) => !o.id?.startsWith('order-') && !o.orderNumber?.startsWith('TPS-2026-98')));
        }
      } catch (e) {
        console.error('Failed to parse saved orders', e);
      }
    }

    // Clean up any legacy client-side admin secrets/session flags
    localStorage.removeItem('pahadi_admin_credentials');
    sessionStorage.removeItem('pahadi_admin_session');

    // Load reviews
    const savedReviews = localStorage.getItem('pahadi_reviews');
    if (savedReviews) {
      try {
        setReviewsList(JSON.parse(savedReviews));
      } catch (e) {
        console.error('Failed to parse saved reviews', e);
      }
    }

    // Load coupons
    const savedCoupons = localStorage.getItem('pahadi_coupons');
    if (savedCoupons) {
      try {
        setCouponsList(JSON.parse(savedCoupons));
      } catch (e) {
        console.error('Failed to parse saved coupons', e);
      }
    }

    // Load shipping config
    const savedShipping = localStorage.getItem('pahadi_shipping_config');
    if (savedShipping) {
      try {
        setShippingConfig(JSON.parse(savedShipping));
      } catch (e) {
        console.error('Failed to parse saved shipping config', e);
      }
    }

    // Load homepage config
    const savedHomepage = localStorage.getItem('pahadi_homepage_config');
    if (savedHomepage) {
      try {
        const parsed = JSON.parse(savedHomepage);
        if (parsed && Array.isArray(parsed.sections)) {
          const savedSectionIds = new Set(parsed.sections.map((s: any) => s.id));
          const missingSections = initialHomepageConfig.sections.filter(s => !savedSectionIds.has(s.id));
          
          let updatedSections = [...parsed.sections];
          if (missingSections.length > 0) {
            updatedSections = [...updatedSections, ...missingSections];
          }

          updatedSections = updatedSections.map((s: any) => {
            if (s.id === 'instagram_reels') {
              return { ...s, enabled: true };
            }
            if (s.id === 'newsletter' || s.id === 'combo_offers' || s.id === 'brand_story' || s.id === 'sourcing_process' || s.id === 'why_us') {
              return { ...s, enabled: false };
            }
            return s;
          });

          parsed.sections = updatedSections;
          setHomepageConfig(parsed);
        }
      } catch (e) {
        console.error('Failed to parse saved homepage config', e);
      }
    }

    // Load blog posts
    const savedBlogs = localStorage.getItem('pahadi_blog_posts');
    if (savedBlogs) {
      try {
        const parsed = JSON.parse(savedBlogs);
        if (Array.isArray(parsed) && parsed.length > 0) setBlogPostsList(parsed);
      } catch (e) {
        console.error('Failed to parse saved blog posts', e);
      }
    }

    isLoadedRef.current = true;
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoadedRef.current) {
      localStorage.setItem('pahadi_products', JSON.stringify(productsList));
    }
  }, [productsList]);

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoadedRef.current) {
      localStorage.setItem('pahadi_orders', JSON.stringify(ordersList));
    }
  }, [ordersList]);

  const syncLocalCoupons = React.useCallback((next: Coupon[]) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('pahadi_coupons', JSON.stringify(next));
        window.dispatchEvent(new Event('pahadi:coupons-updated'));
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const refreshDbCollections = React.useCallback(async () => {
    try {
      const collections = await dbFetchAllCollections();
      if (collections) {
        if (collections.products?.length) setProductsList(collections.products);
        if (collections.orders?.length) setOrdersList(collections.orders);
        if (collections.reviews?.length) setReviewsList(collections.reviews);
        if (Array.isArray(collections.coupons)) {
          setCouponsList(collections.coupons);
          syncLocalCoupons(collections.coupons);
        } else {
          // Public storefront: load ONLY active server-backed coupons
          try {
            const cRes = await fetch('/api/coupons/active', { cache: 'no-store' });
            if (cRes.ok) {
              const cData = await cRes.json();
              if (cData.success && Array.isArray(cData.coupons)) {
                setCouponsList(cData.coupons);
                syncLocalCoupons(cData.coupons);
              }
            }
          } catch {
            // ignore coupon fetch error
          }
        }
        if (collections.blog_posts?.length) setBlogPostsList(collections.blog_posts);
        if (collections.categories?.length) setCategoriesList(collections.categories);
        if (collections.store_settings) setStoreSettings(prev => ({ ...prev, ...collections.store_settings }));
        if (collections.shipping_config) setShippingConfig(prev => ({ ...prev, ...collections.shipping_config }));
        if (collections.homepage_config) setHomepageConfig(prev => ({ ...prev, ...collections.homepage_config }));
        if (collections.inventory_logs?.length) setLogsList(collections.inventory_logs);
      }
    } catch {
      // ignore initial sync warning
    }
  }, [syncLocalCoupons]);

  // Verify admin session from HttpOnly server cookie on mount
  useEffect(() => {
    let active = true;
    async function checkAdminSession() {
      try {
        const res = await fetch('/api/admin/auth', { method: 'GET', cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (active && data.authenticated && data.user) {
            setIsAuthenticated(true);
            setRole(data.role || 'Super Admin');
            setAdminUser(data.user);
            setAdminCredentialsState({
              name: data.user.name || 'Store Admin',
              email: data.user.email || '',
              avatar: data.user.avatar
            });
          }
        }
      } catch {
        // leave unauthenticated
      } finally {
        if (active) setIsAdminAuthLoading(false);
      }
    }
    checkAdminSession();
    return () => { active = false; };
  }, []);

  // Sync state with Database Engine & Supabase if configured
  useEffect(() => {
    refreshDbCollections();
  }, [refreshDbCollections]);

  const updateAdminCredentials = async (newCreds: {
    name?: string;
    email?: string;
    avatar?: string;
    currentPassword?: string;
    newPassword?: string;
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCreds.name ?? adminCredentials.name,
          email: newCreds.email ?? adminCredentials.email,
          avatar: newCreds.avatar ?? adminCredentials.avatar ?? '',
          currentPassword: newCreds.currentPassword,
          newPassword: newCreds.newPassword
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Failed to update credentials.' };
      }
      if (data.user) {
        setAdminCredentialsState({
          name: data.user.name,
          email: data.user.email,
          avatar: data.user.avatar
        });
        setAdminUser(prev => prev ? {
          ...prev,
          name: data.user.name,
          email: data.user.email,
          avatar: data.user.avatar
        } : data.user);
      }
      return { success: true };
    } catch {
      return { success: false, error: 'Network error while updating credentials.' };
    }
  };

  const adminLogin = async (
    password: string,
    selectedRole: AdminRole = 'Super Admin'
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, role: selectedRole })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Incorrect security password. Access denied.' };
      }
      setIsAuthenticated(true);
      setRole(data.role || selectedRole);
      setAdminUser(data.user);
      if (data.user) {
        setAdminCredentialsState({
          name: data.user.name,
          email: data.user.email,
          avatar: data.user.avatar
        });
      }
      // Re-fetch full admin collections now that session cookie is active
      await refreshDbCollections();
      return { success: true };
    } catch {
      return { success: false, error: 'Unable to reach authentication server.' };
    }
  };

  const adminLogout = async () => {
    try {
      await fetch('/api/admin/auth', { method: 'DELETE' });
    } catch {
      // clear local state anyway
    }
    setIsAuthenticated(false);
    setAdminUser(null);
    setOrdersList([]);
    setLogsList([]);
  };

  const switchRole = (newRole: AdminRole) => {
    setRole(newRole);
    if (adminUser) {
      setAdminUser({ ...adminUser, role: newRole });
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoadedRef.current) {
      localStorage.setItem('pahadi_reviews', JSON.stringify(reviewsList));
    }
  }, [reviewsList]);

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoadedRef.current) {
      localStorage.setItem('pahadi_coupons', JSON.stringify(couponsList));
    }
  }, [couponsList]);

  const updateShippingConfig = (newConfig: Partial<ShippingConfig>) => {
    setShippingConfig(prev => {
      const updated = { ...prev, ...newConfig };
      dbSaveShippingConfig(updated);
      return updated;
    });
  };

  const addPincodeZone = (zone: PincodeZoneRule) => {
    setShippingConfig(prev => {
      const updated = { ...prev, pincodeZones: [...prev.pincodeZones, zone] };
      dbSaveShippingConfig(updated);
      return updated;
    });
  };

  const updatePincodeZone = (zone: PincodeZoneRule) => {
    setShippingConfig(prev => {
      const updated = {
        ...prev,
        pincodeZones: prev.pincodeZones.map(z => z.id === zone.id ? zone : z)
      };
      dbSaveShippingConfig(updated);
      return updated;
    });
  };

  const deletePincodeZone = (id: string) => {
    setShippingConfig(prev => {
      const updated = {
        ...prev,
        pincodeZones: prev.pincodeZones.filter(z => z.id !== id)
      };
      dbSaveShippingConfig(updated);
      return updated;
    });
  };

  const updateProductShippingRule = (rule: ProductShippingRule) => {
    setShippingConfig(prev => {
      const existing = prev.productRules.some(r => r.productId === rule.productId);
      const newRules = existing
        ? prev.productRules.map(r => r.productId === rule.productId ? rule : r)
        : [...prev.productRules, rule];
      const updated = { ...prev, productRules: newRules };
      dbSaveShippingConfig(updated);
      return updated;
    });
  };

  const deleteProductShippingRule = (productId: string) => {
    setShippingConfig(prev => {
      const updated = {
        ...prev,
        productRules: prev.productRules.filter(r => r.productId !== productId)
      };
      dbSaveShippingConfig(updated);
      return updated;
    });
  };

  const updateCodConfig = (codPartial: Partial<CodConfig>) => {
    setShippingConfig(prev => {
      const updated = {
        ...prev,
        codConfig: { ...prev.codConfig, ...codPartial }
      };
      dbSaveShippingConfig(updated);
      return updated;
    });
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoadedRef.current) {
      localStorage.setItem('pahadi_shipping_config', JSON.stringify(shippingConfig));
    }
  }, [shippingConfig]);

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoadedRef.current) {
      localStorage.setItem('pahadi_homepage_config', JSON.stringify(homepageConfig));
    }
  }, [homepageConfig]);

  const updateHomepageConfig = (newConfig: Partial<HomepageConfig>) => {
    setHomepageConfig(prev => {
      const updated = { ...prev, ...newConfig };
      dbSaveHomepageConfig(updated);
      return updated;
    });
  };

  const updateSectionOrder = (sections: HomepageSectionMeta[]) => {
    setHomepageConfig(prev => {
      const updated = { ...prev, sections };
      dbSaveHomepageConfig(updated);
      return updated;
    });
  };

  const toggleSectionEnabled = (sectionId: string, enabled: boolean) => {
    setHomepageConfig(prev => {
      const updated = {
        ...prev,
        sections: prev.sections.map(s => s.id === sectionId ? { ...s, enabled } : s)
      };
      dbSaveHomepageConfig(updated);
      return updated;
    });
  };

  const resetHomepageConfigToDefault = () => {
    setHomepageConfig(initialHomepageConfig);
    dbSaveHomepageConfig(initialHomepageConfig);
  };

  const addCategory = (cat: Category) => {
    setCategoriesList(prev => {
      const updated = [...prev, cat];
      dbSaveCategory(cat);
      return updated;
    });
  };

  const updateCategoryStatus = (id: string, status: Category['status']) => {
    setCategoriesList(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, status } : c);
      const target = updated.find(c => c.id === id);
      if (target) dbSaveCategory(target);
      return updated;
    });
  };

  const addReview = (review: Review) => {
    setReviewsList(prev => [review, ...prev]);
    dbSaveReview(review);
  };

  const updateReviewStatus = (id: string, status: Review['status']) => {
    setReviewsList(prev => {
      const updated = prev.map(r => r.id === id ? { ...r, status } : r);
      const target = updated.find(r => r.id === id);
      if (target) dbSaveReview(target);
      return updated;
    });
  };

  const deleteReview = (id: string) => {
    setReviewsList(prev => prev.filter(r => r.id !== id));
    dbDeleteReview(id);
  };

  const replyToReview = (id: string, replyText: string) => {
    const repliedAt = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    setReviewsList(prev => {
      const updated = prev.map(r => r.id === id ? { ...r, adminReply: { replyText, repliedAt } } : r);
      const target = updated.find(r => r.id === id);
      if (target) dbSaveReview(target);
      return updated;
    });
  };

  const voteReviewHelpful = (id: string, isHelpful: boolean) => {
    setReviewsList(prev => {
      const updated = prev.map(r => {
        if (r.id === id) {
          return {
            ...r,
            helpfulVotes: isHelpful ? (r.helpfulVotes || 0) + 1 : r.helpfulVotes,
            unhelpfulVotes: !isHelpful ? (r.unhelpfulVotes || 0) + 1 : r.unhelpfulVotes
          };
        }
        return r;
      });
      const target = updated.find(r => r.id === id);
      if (target) dbSaveReview(target);
      return updated;
    });
  };

  const addCoupon = (coupon: Coupon) => {
    setCouponsList(prev => {
      const updated = [coupon, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('pahadi_coupons', JSON.stringify(updated)); } catch {}
      }
      return updated;
    });
    dbSaveCoupon(coupon).finally(() => {
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('pahadi:coupons-updated'));
    });
  };

  const updateCoupon = (coupon: Coupon) => {
    setCouponsList(prev => {
      const updated = prev.map(c => c.id === coupon.id ? coupon : c);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('pahadi_coupons', JSON.stringify(updated)); } catch {}
      }
      return updated;
    });
    dbSaveCoupon(coupon).finally(() => {
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('pahadi:coupons-updated'));
    });
  };

  const deleteCoupon = (id: string) => {
    setCouponsList(prev => {
      const updated = prev.filter(c => c.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('pahadi_coupons', JSON.stringify(updated)); } catch {}
      }
      return updated;
    });
    dbDeleteCoupon(id).finally(() => {
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('pahadi:coupons-updated'));
    });
  };

  const toggleCouponStatus = (id: string) => {
    setCouponsList(prev => {
      const updated = prev.map(c => {
        if (c.id === id) {
          const nextStatus: Coupon['status'] = c.status === 'Active' ? 'Disabled' : 'Active';
          return { ...c, status: nextStatus };
        }
        return c;
      });
      const target = updated.find(c => c.id === id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('pahadi_coupons', JSON.stringify(updated)); } catch {}
      }
      if (target) {
        dbSaveCoupon(target).finally(() => {
          if (typeof window !== 'undefined') window.dispatchEvent(new Event('pahadi:coupons-updated'));
        });
      }
      return updated;
    });
  };

  const recordCouponUsage = (code: string) => {
    setCouponsList(prev => {
      const updated = prev.map(c => {
        if (c.code.toUpperCase() === code.toUpperCase()) {
          const u = { ...c, usageCount: c.usageCount + 1 };
          dbSaveCoupon(u);
          return u;
        }
        return c;
      });
      return updated;
    });
  };

  const updateStoreContent = (newContent: Partial<StoreContent>) => {
    setStoreContent(prev => {
      const updated = { ...prev, ...newContent };
      dbSaveStoreSettings(updated);
      return updated;
    });
  };

  const updateStoreSettings = (newSettings: Partial<StoreSettings>) => {
    setStoreSettings(prev => {
      const updated = { ...prev, ...newSettings };
      dbSaveStoreSettings(updated);
      return updated;
    });
  };

  // ... Reserve stock, release stock, commit reservation, adjust stock handlers remain as before ...
  const reserveStock = (items: { productId: string; variantId?: string; quantity: number }[]) => {
    let canReserve = true;
    let failureMsg = '';

    for (const item of items) {
      const p = productsList.find(prod => prod.id === item.productId);
      if (!p) continue;

      if (item.variantId && p.variants) {
        const v = p.variants.find(variant => variant.id === item.variantId);
        if (v) {
          const avail = v.availableQuantity ?? (v.stockQuantity - (v.reservedQuantity || 0));
          if (item.quantity > avail) {
            canReserve = false;
            failureMsg = `Only ${avail} units of ${p.name} (${v.name}) available in stock.`;
            break;
          }
        }
      } else {
        const avail = p.availableQuantity ?? (p.stockQuantity - (p.reservedQuantity || 0));
        if (item.quantity > avail) {
          canReserve = false;
          failureMsg = `Only ${avail} units of ${p.name} available in stock.`;
          break;
        }
      }
    }

    if (!canReserve) {
      return { success: false, message: failureMsg };
    }

    setProductsList(prev => {
      return prev.map(product => {
        const itemMatches = items.filter(i => i.productId === product.id);
        if (itemMatches.length === 0) return product;

        let updatedProduct = { ...product };

        itemMatches.forEach(item => {
          if (item.variantId && updatedProduct.variants) {
            const updatedVariants = updatedProduct.variants.map(v => {
              if (v.id === item.variantId) {
                const currentRes = v.reservedQuantity || 0;
                const newRes = currentRes + item.quantity;
                const avail = Math.max(0, v.stockQuantity - newRes);
                const status = computeInventoryStatus(avail, v.lowStockThreshold || 5, updatedProduct.isDiscontinued);
                return {
                  ...v,
                  reservedQuantity: newRes,
                  availableQuantity: avail,
                  status,
                  inStock: avail > 0 && status !== 'Discontinued'
                };
              }
              return v;
            });
            const totalStock = updatedVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
            const totalRes = updatedVariants.reduce((sum, v) => sum + (v.reservedQuantity || 0), 0);
            const totalAvail = Math.max(0, totalStock - totalRes);
            const status = computeInventoryStatus(totalAvail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

            updatedProduct = {
              ...updatedProduct,
              variants: updatedVariants,
              stockQuantity: totalStock,
              reservedQuantity: totalRes,
              availableQuantity: totalAvail,
              status,
              inStock: totalAvail > 0 && status !== 'Discontinued'
            };
          } else {
            const currentRes = updatedProduct.reservedQuantity || 0;
            const newRes = currentRes + item.quantity;
            const avail = Math.max(0, updatedProduct.stockQuantity - newRes);
            const status = computeInventoryStatus(avail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

            updatedProduct = {
              ...updatedProduct,
              reservedQuantity: newRes,
              availableQuantity: avail,
              status,
              inStock: avail > 0 && status !== 'Discontinued'
            };
          }
        });

        return updatedProduct;
      });
    });

    return { success: true };
  };

  const releaseStock = (items: { productId: string; variantId?: string; quantity: number }[]) => {
    setProductsList(prev => {
      return prev.map(product => {
        const itemMatches = items.filter(i => i.productId === product.id);
        if (itemMatches.length === 0) return product;

        let updatedProduct = { ...product };

        itemMatches.forEach(item => {
          if (item.variantId && updatedProduct.variants) {
            const updatedVariants = updatedProduct.variants.map(v => {
              if (v.id === item.variantId) {
                const currentRes = v.reservedQuantity || 0;
                const newRes = Math.max(0, currentRes - item.quantity);
                const avail = Math.max(0, v.stockQuantity - newRes);
                const status = computeInventoryStatus(avail, v.lowStockThreshold || 5, updatedProduct.isDiscontinued);
                return {
                  ...v,
                  reservedQuantity: newRes,
                  availableQuantity: avail,
                  status,
                  inStock: avail > 0 && status !== 'Discontinued'
                };
              }
              return v;
            });
            const totalStock = updatedVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
            const totalRes = updatedVariants.reduce((sum, v) => sum + (v.reservedQuantity || 0), 0);
            const totalAvail = Math.max(0, totalStock - totalRes);
            const status = computeInventoryStatus(totalAvail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

            updatedProduct = {
              ...updatedProduct,
              variants: updatedVariants,
              stockQuantity: totalStock,
              reservedQuantity: totalRes,
              availableQuantity: totalAvail,
              status,
              inStock: totalAvail > 0 && status !== 'Discontinued'
            };
          } else {
            const currentRes = updatedProduct.reservedQuantity || 0;
            const newRes = Math.max(0, currentRes - item.quantity);
            const avail = Math.max(0, updatedProduct.stockQuantity - newRes);
            const status = computeInventoryStatus(avail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

            updatedProduct = {
              ...updatedProduct,
              reservedQuantity: newRes,
              availableQuantity: avail,
              status,
              inStock: avail > 0 && status !== 'Discontinued'
            };
          }
        });

        return updatedProduct;
      });
    });
  };

  const commitReservation = (items: { productId: string; variantId?: string; quantity: number }[], orderNumber: string) => {
    const timestamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    setProductsList(prev => {
      return prev.map(product => {
        const itemMatches = items.filter(i => i.productId === product.id);
        if (itemMatches.length === 0) return product;

        let updatedProduct = { ...product };

        itemMatches.forEach(item => {
          if (item.variantId && updatedProduct.variants) {
            const updatedVariants = updatedProduct.variants.map(v => {
              if (v.id === item.variantId) {
                const prevStock = v.stockQuantity;
                const newStock = Math.max(0, v.stockQuantity - item.quantity);
                const currentRes = v.reservedQuantity || 0;
                const newRes = Math.max(0, currentRes - item.quantity);
                const avail = Math.max(0, newStock - newRes);
                const sold = (v.soldQuantity || 0) + item.quantity;
                const status = computeInventoryStatus(avail, v.lowStockThreshold || 5, updatedProduct.isDiscontinued);

                const logEntry: InventoryLogEntry = {
                  id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                  date: timestamp,
                  productId: product.id,
                  productName: product.name,
                  variantId: v.id,
                  variantName: v.name,
                  sku: v.sku || product.sku || 'TPS-SKU',
                  previousStock: prevStock,
                  newStock: newStock,
                  adjustment: -item.quantity,
                  reason: `Verified Customer Order ${orderNumber}`,
                  admin: 'System (Razorpay Verification)'
                };
                setLogsList(prevLogs => [logEntry, ...prevLogs]);
                dbSaveInventoryLog(logEntry);

                return {
                  ...v,
                  stockQuantity: newStock,
                  reservedQuantity: newRes,
                  availableQuantity: avail,
                  soldQuantity: sold,
                  status,
                  inStock: avail > 0 && status !== 'Discontinued'
                };
              }
              return v;
            });

            const totalStock = updatedVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
            const totalRes = updatedVariants.reduce((sum, v) => sum + (v.reservedQuantity || 0), 0);
            const totalAvail = Math.max(0, totalStock - totalRes);
            const totalSold = updatedVariants.reduce((sum, v) => sum + (v.soldQuantity || 0), 0);
            const status = computeInventoryStatus(totalAvail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

            updatedProduct = {
              ...updatedProduct,
              variants: updatedVariants,
              stockQuantity: totalStock,
              reservedQuantity: totalRes,
              availableQuantity: totalAvail,
              soldQuantity: totalSold,
              status,
              inStock: totalAvail > 0 && status !== 'Discontinued'
            };
          } else {
            const prevStock = updatedProduct.stockQuantity;
            const newStock = Math.max(0, updatedProduct.stockQuantity - item.quantity);
            const currentRes = updatedProduct.reservedQuantity || 0;
            const newRes = Math.max(0, currentRes - item.quantity);
            const avail = Math.max(0, newStock - newRes);
            const sold = (updatedProduct.soldQuantity || 0) + item.quantity;
            const status = computeInventoryStatus(avail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

            const logEntry: InventoryLogEntry = {
              id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
              date: timestamp,
              productId: product.id,
              productName: product.name,
              sku: product.sku || 'TPS-SKU',
              previousStock: prevStock,
              newStock: newStock,
              adjustment: -item.quantity,
              reason: `Verified Customer Order ${orderNumber}`,
              admin: 'System (Razorpay Verification)'
            };
            setLogsList(prevLogs => [logEntry, ...prevLogs]);

            updatedProduct = {
              ...updatedProduct,
              stockQuantity: newStock,
              reservedQuantity: newRes,
              availableQuantity: avail,
              soldQuantity: sold,
              status,
              inStock: avail > 0 && status !== 'Discontinued'
            };
          }
        });

        return updatedProduct;
      });
    });
  };

  const reduceInventory = (items: { productId: string; variantId?: string; quantity: number }[]) => {
    commitReservation(items, `TPS-2026-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const adjustStock = (
    productId: string,
    variantId: string | undefined,
    newStock: number,
    reason: string,
    adminName = 'Store Admin'
  ) => {
    const timestamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    setProductsList(prev => {
      return prev.map(product => {
        if (product.id !== productId) return product;

        let updatedProduct = { ...product };

        if (variantId && updatedProduct.variants) {
          const updatedVariants = updatedProduct.variants.map(v => {
            if (v.id === variantId) {
              const prevStock = v.stockQuantity;
              const adjustment = newStock - prevStock;
              const res = v.reservedQuantity || 0;
              const avail = Math.max(0, newStock - res);
              const status = computeInventoryStatus(avail, v.lowStockThreshold || 5, updatedProduct.isDiscontinued);

              const logEntry: InventoryLogEntry = {
                id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                date: timestamp,
                productId: product.id,
                productName: product.name,
                variantId: v.id,
                variantName: v.name,
                sku: v.sku || 'TPS-SKU',
                previousStock: prevStock,
                newStock,
                adjustment,
                reason,
                admin: adminName
              };
              setLogsList(prevLogs => [logEntry, ...prevLogs]);
              dbSaveInventoryLog(logEntry);

              return {
                ...v,
                stockQuantity: newStock,
                availableQuantity: avail,
                status,
                inStock: avail > 0 && status !== 'Discontinued'
              };
            }
            return v;
          });

          const totalStock = updatedVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
          const totalRes = updatedVariants.reduce((sum, v) => sum + (v.reservedQuantity || 0), 0);
          const totalAvail = Math.max(0, totalStock - totalRes);
          const status = computeInventoryStatus(totalAvail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

          updatedProduct = {
            ...updatedProduct,
            variants: updatedVariants,
            stockQuantity: totalStock,
            availableQuantity: totalAvail,
            status,
            inStock: totalAvail > 0 && status !== 'Discontinued'
          };
        } else {
          const prevStock = updatedProduct.stockQuantity;
          const adjustment = newStock - prevStock;
          const res = updatedProduct.reservedQuantity || 0;
          const avail = Math.max(0, newStock - res);
          const status = computeInventoryStatus(avail, updatedProduct.lowStockThreshold || 5, updatedProduct.isDiscontinued);

          const logEntry: InventoryLogEntry = {
            id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            date: timestamp,
            productId: product.id,
            productName: product.name,
            sku: product.sku || 'TPS-SKU',
            previousStock: prevStock,
            newStock,
            adjustment,
            reason,
            admin: adminName
          };
          setLogsList(prevLogs => [logEntry, ...prevLogs]);
          dbSaveInventoryLog(logEntry);

          updatedProduct = {
            ...updatedProduct,
            stockQuantity: newStock,
            availableQuantity: avail,
            status,
            inStock: avail > 0 && status !== 'Discontinued'
          };
        }

        dbSaveProduct(updatedProduct);
        return updatedProduct;
      });
    });
  };

  const setProductStatus = (productId: string, status: InventoryStatus) => {
    setProductsList(prev => {
      const updated = prev.map(p => {
        if (p.id !== productId) return p;
        const isDiscontinued = status === 'Discontinued';
        const avail = isDiscontinued ? 0 : (p.availableQuantity || p.stockQuantity);
        return {
          ...p,
          status,
          isDiscontinued,
          inStock: avail > 0 && !isDiscontinued
        };
      });
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const updateProductStock = (productId: string, newStock: number) => {
    adjustStock(productId, undefined, newStock, 'Manual Admin Stock Update');
  };

  const updateProductPrice = (productId: string, newPrice: number) => {
    setProductsList(prev => {
      const updated = prev.map(p => (p.id === productId ? { ...p, price: newPrice } : p));
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const updateVariantStock = (productId: string, variantId: string, newStock: number) => {
    adjustStock(productId, variantId, newStock, 'Manual Admin Variant Stock Update');
  };

  const updateVariantPrice = (productId: string, variantId: string, newPrice: number) => {
    setProductsList(prev => {
      const updated = prev.map(p => {
        if (p.id !== productId || !p.variants) return p;
        const updatedVariants = p.variants.map(v =>
          v.id === variantId ? { ...v, price: newPrice } : v
        );
        return { ...p, variants: updatedVariants };
      });
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const addVariantToProduct = (productId: string, variant: ProductVariant) => {
    setProductsList(prev => {
      const updated = prev.map(p => {
        if (p.id !== productId) return p;
        const variants = p.variants || [];
        const updatedVars = [...variants, variant];
        const totalStock = updatedVars.reduce((sum, v) => sum + v.stockQuantity, 0);
        return { ...p, variants: updatedVars, stockQuantity: totalStock, availableQuantity: totalStock, inStock: totalStock > 0 };
      });
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const removeVariantFromProduct = (productId: string, variantId: string) => {
    setProductsList(prev => {
      const updated = prev.map(p => {
        if (p.id !== productId || !p.variants) return p;
        const updatedVars = p.variants.filter(v => v.id !== variantId);
        const totalStock = updatedVars.reduce((sum, v) => sum + v.stockQuantity, 0);
        return { ...p, variants: updatedVars, stockQuantity: totalStock, availableQuantity: totalStock, inStock: totalStock > 0 };
      });
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const updateOrderStatus = (orderId: string, status: Order['status'], customNote?: string) => {
    const timestamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    
    setOrdersList(prev => {
      const updated = prev.map(o => {
        if (o.id !== orderId) return o;
        
        let paymentStatus = o.paymentStatus;
        let shippingStatus = o.shippingStatus;
        if (status === 'Paid') paymentStatus = 'Paid';
        if (status === 'Shipped') shippingStatus = 'Shipped';
        if (status === 'Delivered') {
          paymentStatus = 'Paid';
          shippingStatus = 'Delivered';
        }
        if (status === 'Cancelled') {
          shippingStatus = 'Cancelled';
        }
        if (status === 'Refunded') {
          paymentStatus = 'Refunded';
          shippingStatus = 'Cancelled';
        }

        const newTimelineEvent = {
          id: `tl-${Date.now()}`,
          timestamp,
          status,
          title: `Status Updated to ${status}`,
          description: customNote || `Order status updated to ${status} by Store Operations`,
          actor: 'Store Admin'
        };

        const newNotification = {
          id: `notif-${Date.now()}`,
          timestamp,
          type: 'Email' as const,
          recipient: o.email || o.phone,
          subject: `Order Update: Your Pahadi Sher Order ${o.orderNumber} is now ${status}`,
          message: `Hello ${o.customerName}, your order ${o.orderNumber} status has been updated to ${status}. ${customNote || ''}`,
          status: 'Delivered' as const
        };

        const updatedTimeline = [...(o.timeline || []), newTimelineEvent];
        const updatedNotifs = [...(o.notificationsSent || []), newNotification];

        return {
          ...o,
          status,
          paymentStatus,
          shippingStatus,
          timeline: updatedTimeline,
          notificationsSent: updatedNotifs
        };
      });
      const target = updated.find(o => o.id === orderId);
      if (target) dbSaveOrder(target);
      return updated;
    });
  };

  const updateOrderTracking = (orderId: string, trackingNumber: string, courierPartner = 'Express Air Courier', trackingUrl?: string) => {
    const timestamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    setOrdersList(prev => {
      const updated = prev.map(o => {
        if (o.id !== orderId) return o;

        const generatedUrl = trackingUrl || `https://track.courier.com/${trackingNumber}`;

        const newTimelineEvent = {
          id: `tl-track-${Date.now()}`,
          timestamp,
          status: 'Shipped' as const,
          title: `Dispatched via ${courierPartner}`,
          description: `Tracking Airway Bill AWB #${trackingNumber} assigned`,
          actor: `${courierPartner} Operations`
        };

        const newNotification = {
          id: `notif-track-${Date.now()}`,
          timestamp,
          type: 'SMS' as const,
          recipient: o.phone || o.email,
          subject: `Shipment Dispatch Alert`,
          message: `Your Pahadi Sher order ${o.orderNumber} has been dispatched via ${courierPartner}! Tracking AWB: ${trackingNumber}`,
          status: 'Delivered' as const
        };

        return {
          ...o,
          status: 'Shipped' as const,
          shippingStatus: 'Shipped' as const,
          trackingNumber,
          courierPartner,
          trackingUrl: generatedUrl,
          timeline: [...(o.timeline || []), newTimelineEvent],
          notificationsSent: [...(o.notificationsSent || []), newNotification]
        };
      });
      const target = updated.find(o => o.id === orderId);
      if (target) dbSaveOrder(target);
      return updated;
    });
  };

  const cancelOrder = (orderId: string, reason: string) => {
    const timestamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    setOrdersList(prev => {
      const target = prev.find(o => o.id === orderId);
      if (target) {
        target.items.forEach(item => {
          releaseStock([{ productId: item.productId, quantity: item.quantity }]);
        });
      }

      const updated = prev.map(o => {
        if (o.id !== orderId) return o;

        const newTimelineEvent = {
          id: `tl-cancel-${Date.now()}`,
          timestamp,
          status: 'Cancelled' as const,
          title: 'Order Cancelled & Stock Restored',
          description: `Reason: ${reason}`,
          actor: 'Store Admin'
        };

        const newNotification = {
          id: `notif-cancel-${Date.now()}`,
          timestamp,
          type: 'Email' as const,
          recipient: o.email,
          subject: `Order Cancellation Notice: ${o.orderNumber}`,
          message: `Your order ${o.orderNumber} has been cancelled. Reason: ${reason}`,
          status: 'Delivered' as const
        };

        const nextPaymentStatus: Order['paymentStatus'] = o.paymentStatus === 'Paid' ? 'Refunded' : 'Failed';

        return {
          ...o,
          status: 'Cancelled' as const,
          shippingStatus: 'Cancelled' as const,
          paymentStatus: nextPaymentStatus,
          timeline: [...(o.timeline || []), newTimelineEvent],
          notificationsSent: [...(o.notificationsSent || []), newNotification]
        };
      });
      const updatedTarget = updated.find(o => o.id === orderId);
      if (updatedTarget) dbSaveOrder(updatedTarget);
      return updated;
    });
  };

  const processRefund = (orderId: string, refundAmount: number, reason: string) => {
    const timestamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const generatedRefundId = `rfnd_Pahadi${Math.floor(100000 + Math.random() * 900000)}`;

    setOrdersList(prev => {
      const updated = prev.map(o => {
        if (o.id !== orderId) return o;

        const newTimelineEvent = {
          id: `tl-rfnd-${Date.now()}`,
          timestamp,
          status: 'Refunded' as const,
          title: `Refund Processed: ₹${refundAmount}`,
          description: `Razorpay Refund ID: ${generatedRefundId}. Reason: ${reason}`,
          actor: 'System (Razorpay Integration)'
        };

        const newNotification = {
          id: `notif-rfnd-${Date.now()}`,
          timestamp,
          type: 'Email' as const,
          recipient: o.email,
          subject: `Refund Confirmation: ₹${refundAmount} Processed for ${o.orderNumber}`,
          message: `Your refund of ₹${refundAmount} for order ${o.orderNumber} has been processed. Refund Ref: ${generatedRefundId}`,
          status: 'Delivered' as const
        };

        return {
          ...o,
          status: 'Refunded' as const,
          paymentStatus: 'Refunded' as const,
          refundId: generatedRefundId,
          refundAmount,
          refundReason: reason,
          timeline: [...(o.timeline || []), newTimelineEvent],
          notificationsSent: [...(o.notificationsSent || []), newNotification]
        };
      });
      const target = updated.find(o => o.id === orderId);
      if (target) dbSaveOrder(target);
      return updated;
    });
  };

  const sendCustomerNotification = (orderId: string, type: 'Email' | 'SMS' | 'WhatsApp', subject: string, message: string) => {
    const timestamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    setOrdersList(prev => {
      const updated = prev.map(o => {
        if (o.id !== orderId) return o;

        const newNotification = {
          id: `notif-cust-${Date.now()}`,
          timestamp,
          type,
          recipient: type === 'Email' ? o.email : o.phone,
          subject,
          message,
          status: 'Delivered' as const
        };

        return {
          ...o,
          notificationsSent: [...(o.notificationsSent || []), newNotification]
        };
      });
      const target = updated.find(o => o.id === orderId);
      if (target) dbSaveOrder(target);
      return updated;
    });
  };

  const addNewProduct = (product: Product) => {
    const enrichedProduct: Product = {
      ...product,
      publishStatus: product.publishStatus || 'Published',
      images: product.images && product.images.length > 0 ? product.images : ['https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=800&q=80']
    };
    setProductsList(prev => [enrichedProduct, ...prev]);
    dbSaveProduct(enrichedProduct);
  };

  const updateProduct = (updatedProduct: Product) => {
    setProductsList(prev => prev.map(p => (p.id === updatedProduct.id ? updatedProduct : p)));
    dbSaveProduct(updatedProduct);
  };

  const deleteProduct = (productId: string) => {
    setProductsList(prev => prev.filter(p => p.id !== productId));
    dbDeleteProduct(productId);
  };

  const restoreDefaultProducts = () => {
    setProductsList(prev => {
      const existingIds = new Set(prev.map(p => p.id));
      const missing = initialProducts.filter(p => !existingIds.has(p.id));
      const restored = [...prev, ...missing];
      if (typeof window !== 'undefined') {
        localStorage.setItem('pahadi_products', JSON.stringify(restored));
      }
      return restored;
    });
  };

  const duplicateProduct = (productId: string) => {
    const target = productsList.find(p => p.id === productId);
    if (!target) return;

    const newId = `prod-${Date.now()}`;
    const duplicated: Product = {
      ...target,
      id: newId,
      name: `${target.name} (Copy)`,
      slug: `${target.slug}-copy-${Math.floor(Math.random() * 1000)}`,
      sku: target.sku ? `${target.sku}-COPY` : `TPS-COPY-${Math.floor(Math.random() * 1000)}`,
      publishStatus: 'Draft',
      status: target.stockQuantity > 0 ? 'In Stock' : 'Out of Stock',
      variants: target.variants?.map((v, idx) => ({
        ...v,
        id: `var-copy-${Date.now()}-${idx}`,
        sku: v.sku ? `${v.sku}-COPY` : `TPS-VAR-${Math.floor(Math.random() * 1000)}`
      }))
    };

    setProductsList(prev => [duplicated, ...prev]);
    dbSaveProduct(duplicated);
  };

  const archiveProduct = (productId: string) => {
    setProductsList(prev => {
      const updated = prev.map(p => (p.id === productId ? { ...p, publishStatus: 'Archived' as const, isDiscontinued: true, status: 'Discontinued' as const } : p));
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const setPublishStatus = (productId: string, status: 'Published' | 'Draft' | 'Unpublished' | 'Archived') => {
    setProductsList(prev => {
      const updated = prev.map(p => (p.id === productId ? { ...p, publishStatus: status, isDiscontinued: status === 'Archived' } : p));
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const reorderProductImages = (productId: string, images: string[]) => {
    setProductsList(prev => {
      const updated = prev.map(p => (p.id === productId ? { ...p, images } : p));
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const setPrimaryImage = (productId: string, imageIndex: number) => {
    setProductsList(prev => {
      const updated = prev.map(p => {
        if (p.id !== productId || !p.images || imageIndex >= p.images.length) return p;
        const newImages = [...p.images];
        const [selected] = newImages.splice(imageIndex, 1);
        newImages.unshift(selected);
        return { ...p, images: newImages };
      });
      const target = updated.find(p => p.id === productId);
      if (target) dbSaveProduct(target);
      return updated;
    });
  };

  const addNewOrder = (order: Order, orderVerificationToken?: string) => {
    setOrdersList(prev => [order, ...prev]);
    dbSaveOrder(order, orderVerificationToken);
  };

  // Blog State & Persistence
  const [blogPostsList, setBlogPostsList] = useState<BlogPost[]>(initialBlogPostsData);

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoadedRef.current) {
      localStorage.setItem('pahadi_blog_posts', JSON.stringify(blogPostsList));
    }
  }, [blogPostsList]);

  const addNewBlogPost = (post: BlogPost) => {
    setBlogPostsList(prev => [post, ...prev]);
    dbSaveBlogPost(post);
  };

  const updateBlogPost = (post: BlogPost) => {
    setBlogPostsList(prev => prev.map(p => p.id === post.id ? post : p));
    dbSaveBlogPost(post);
  };

  const deleteBlogPost = (postId: string) => {
    setBlogPostsList(prev => prev.filter(p => p.id !== postId));
    dbDeleteBlogPost(postId);
  };

  const contextValue = useMemo(
    () => ({
      isAdminAuthenticated: isAuthenticated,
      isAdminAuthLoading,
      adminUser,
      adminRole: role,
      adminCredentials,
      updateAdminCredentials,
      adminLogin,
      adminLogout,
      switchRole,
      products: productsList,
      orders: ordersList,
      inventoryLogs: logsList,
      updateProductStock,
      updateProductPrice,
      updateVariantStock,
      updateVariantPrice,
      addVariantToProduct,
      removeVariantFromProduct,
      updateOrderStatus,
      updateOrderTracking,
      cancelOrder,
      processRefund,
      sendCustomerNotification,
      addNewProduct,
      updateProduct,
      deleteProduct,
      restoreDefaultProducts,
      duplicateProduct,
      archiveProduct,
      setPublishStatus,
      reorderProductImages,
      setPrimaryImage,
      addNewOrder,
      reduceInventory,
      reserveStock,
      releaseStock,
      commitReservation,
      adjustStock,
      setProductStatus,
      categories: categoriesList,
      addCategory,
      updateCategoryStatus,
      reviews: reviewsList,
      addReview,
      updateReviewStatus,
      deleteReview,
      replyToReview,
      voteReviewHelpful,
      coupons: couponsList,
      addCoupon,
      updateCoupon,
      deleteCoupon,
      toggleCouponStatus,
      recordCouponUsage,
      storeContent,
      updateStoreContent,
      storeSettings,
      updateStoreSettings,
      shippingConfig,
      updateShippingConfig,
      addPincodeZone,
      updatePincodeZone,
      deletePincodeZone,
      updateProductShippingRule,
      deleteProductShippingRule,
      updateCodConfig,
      homepageConfig,
      updateHomepageConfig,
      updateSectionOrder,
      toggleSectionEnabled,
      resetHomepageConfigToDefault,
      blogPosts: blogPostsList,
      addNewBlogPost,
      updateBlogPost,
      deleteBlogPost
    }),
    [
      isAuthenticated,
      adminUser,
      role,
      adminCredentials,
      productsList,
      ordersList,
      logsList,
      categoriesList,
      reviewsList,
      couponsList,
      storeContent,
      storeSettings,
      shippingConfig,
      homepageConfig,
      blogPostsList
    ]
  );

  return (
    <AdminContext.Provider value={contextValue}>
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};

export const useProducts = () => {
  const { products } = useAdmin();
  // Filter for storefront: only Published products and non-archived items
  return useMemo(
    () => products.filter((p) => !p.publishStatus || p.publishStatus === 'Published'),
    [products]
  );
};
