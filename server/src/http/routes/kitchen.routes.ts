import { Router } from 'express';
import { z } from 'zod';
import { Role } from '../../domain/constants';
import { kitchenService, type KitchenFilter } from '../../services/kitchenService';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

// Every kitchen route requires an authenticated KITCHEN (or ADMIN) staff member.
router.use(requireAuth, requireRole(Role.KITCHEN, Role.ADMIN));

const FILTERS = ['active', 'received', 'accepted', 'preparing', 'ready', 'served', 'all'] as const;

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const raw = String(req.query.filter ?? 'active').toLowerCase();
    const filter: KitchenFilter = (FILTERS as readonly string[]).includes(raw)
      ? (raw as KitchenFilter)
      : 'active';
    res.json({ orders: await kitchenService.listOrders(filter), filter });
  }),
);

// Accept all pending items of an order in one tap.
router.post(
  '/orders/:orderId/accept',
  asyncHandler(async (req, res) => {
    res.json({ order: await kitchenService.acceptOrder(req.params.orderId) });
  }),
);

// Move a single order item to the next status.
router.patch(
  '/items/:itemId/status',
  validateBody(
    z.object({ status: z.enum(['RECEIVED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED']) }),
  ),
  asyncHandler(async (req, res) => {
    res.json({ order: await kitchenService.setItemStatus(req.params.itemId, req.body.status) });
  }),
);

export default router;
