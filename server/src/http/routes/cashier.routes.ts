import { Router } from 'express';
import { z } from 'zod';
import { Role } from '../../domain/constants';
import { badRequest } from '../../domain/errors';
import { billingService } from '../../services/billingService';
import { catalogService } from '../../services/catalogService';
import { dashboardService } from '../../services/dashboardService';
import { tableService } from '../../services/tableService';
import { userRepository } from '../../repositories/userRepository';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { uploadImage } from '../middleware/upload';
import { validateBody } from '../middleware/validate';

const router = Router();

// All cashier routes require an authenticated CASHIER (or ADMIN).
router.use(requireAuth, requireRole(Role.CASHIER, Role.ADMIN));

// ── Dashboard ───────────────────────────────────────────────────────────────
router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    res.json(await dashboardService.getStats());
  }),
);

// ── Sessions & billing ──────────────────────────────────────────────────────
router.get(
  '/sessions/active',
  asyncHandler(async (_req, res) => {
    res.json({ tables: await billingService.listActiveTables() });
  }),
);

router.get(
  '/sessions/:sessionId/bill',
  asyncHandler(async (req, res) => {
    res.json(await billingService.getBill(req.params.sessionId));
  }),
);

router.post(
  '/sessions/:sessionId/pay',
  validateBody(z.object({ method: z.enum(['CASH', 'UPI', 'CARD']) })),
  asyncHandler(async (req, res) => {
    res.json(await billingService.markPaid(req.params.sessionId, req.body.method));
  }),
);

router.post(
  '/sessions/:sessionId/close',
  asyncHandler(async (req, res) => {
    res.json(await billingService.closeSession(req.params.sessionId));
  }),
);

router.get(
  '/payments',
  asyncHandler(async (_req, res) => {
    res.json(await billingService.paymentHistory());
  }),
);

// ── Tables & QR codes ───────────────────────────────────────────────────────
router.get(
  '/tables',
  asyncHandler(async (_req, res) => {
    res.json({ tables: await tableService.list(true) });
  }),
);

router.post(
  '/tables',
  validateBody(
    z.object({
      number: z.number().int().positive(),
      label: z.string().max(60).nullish(),
      seats: z.number().int().positive().max(50).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.status(201).json({ table: await tableService.create(req.body) });
  }),
);

router.patch(
  '/tables/:id',
  validateBody(
    z.object({
      number: z.number().int().positive().optional(),
      label: z.string().max(60).nullish(),
      seats: z.number().int().positive().max(50).optional(),
      isActive: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.json({ table: await tableService.update(req.params.id, req.body) });
  }),
);

router.post(
  '/tables/:id/regenerate-qr',
  asyncHandler(async (req, res) => {
    res.json({ table: await tableService.regenerateQr(req.params.id) });
  }),
);

router.get(
  '/tables/:id/qr',
  asyncHandler(async (req, res) => {
    const table = await tableService.getById(req.params.id);
    const dataUrl = await tableService.qrDataUrl(req.params.id, 512);
    res.json({ table, orderUrl: table.orderUrl, dataUrl });
  }),
);

router.get(
  '/tables/:id/qr.png',
  asyncHandler(async (req, res) => {
    const { buffer, filename } = await tableService.qrPngBuffer(req.params.id, 1024);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }),
);

// ── Menu management ─────────────────────────────────────────────────────────
router.get(
  '/menu',
  asyncHandler(async (_req, res) => {
    const [categories, items] = await Promise.all([
      catalogService.getCategories(),
      catalogService.getStaffCatalogue(),
    ]);
    res.json({ categories, items });
  }),
);

router.post(
  '/categories',
  validateBody(z.object({ name: z.string().min(1).max(60), sortOrder: z.number().int().optional() })),
  asyncHandler(async (req, res) => {
    res.status(201).json({ category: await catalogService.createCategory(req.body) });
  }),
);

router.patch(
  '/categories/:id',
  validateBody(
    z.object({
      name: z.string().min(1).max(60).optional(),
      sortOrder: z.number().int().optional(),
      isActive: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.json({ category: await catalogService.updateCategory(req.params.id, req.body) });
  }),
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    await catalogService.deleteCategory(req.params.id);
    res.status(204).end();
  }),
);

const itemSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1).max(80),
  description: z.string().max(300).nullish(),
  price: z.number().int().nonnegative(),
  imageUrl: z.string().max(1000).nullish(),
  isAvailable: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

router.post(
  '/menu/items',
  validateBody(itemSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ item: await catalogService.createItem(req.body) });
  }),
);

router.patch(
  '/menu/items/:id',
  validateBody(itemSchema.partial()),
  asyncHandler(async (req, res) => {
    res.json({ item: await catalogService.updateItem(req.params.id, req.body) });
  }),
);

router.patch(
  '/menu/items/:id/availability',
  validateBody(z.object({ isAvailable: z.boolean() })),
  asyncHandler(async (req, res) => {
    res.json({ item: await catalogService.setAvailability(req.params.id, req.body.isAvailable) });
  }),
);

router.delete(
  '/menu/items/:id',
  asyncHandler(async (req, res) => {
    await catalogService.deleteItem(req.params.id);
    res.status(204).end();
  }),
);

// ── Image upload ────────────────────────────────────────────────────────────
router.post('/uploads', uploadImage.single('file'), (req, res, next) => {
  try {
    if (!req.file) throw badRequest('No image file was uploaded');
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  } catch (err) {
    next(err);
  }
});

// ── Staff (admin only) ──────────────────────────────────────────────────────
router.get(
  '/staff',
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    res.json({ staff: await userRepository.list() });
  }),
);

export default router;
