import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { catalogService } from '../../services/catalogService';
import { orderService } from '../../services/orderService';
import { sessionService } from '../../services/sessionService';
import { tableService } from '../../services/tableService';
import { asyncHandler } from '../../utils/asyncHandler';
import { validateBody } from '../middleware/validate';

const router = Router();

/**
 * Public (customer) endpoints. No authentication: access is scoped by the
 * table's unguessable `qrToken`, and every write is validated server-side.
 */

router.get('/config', (_req, res) => {
  res.json({
    restaurantName: env.restaurantName,
    currency: env.currency,
    taxPercent: env.taxPercent,
  });
});

router.get(
  '/menu',
  asyncHandler(async (_req, res) => {
    res.json({ categories: await catalogService.getPublicCatalogue() });
  }),
);

// Resolve a scanned QR token to its table.
router.get(
  '/tables/:qrToken',
  asyncHandler(async (req, res) => {
    res.json(await tableService.resolveByQrToken(req.params.qrToken));
  }),
);

// Open (or resume) the table's current session and return its full state.
router.post(
  '/sessions/open',
  validateBody(z.object({ qrToken: z.string().min(4) })),
  asyncHandler(async (req, res) => {
    const { table, restaurantName } = await tableService.resolveByQrToken(req.body.qrToken);
    const detail = await sessionService.getCurrentForTable(table.id);
    res.json({ restaurantName, ...detail });
  }),
);

// Live session state (used after realtime events and on refresh).
router.get(
  '/sessions/:sessionId',
  asyncHandler(async (req, res) => {
    res.json(await sessionService.getDetail(req.params.sessionId));
  }),
);

// Place an order (idempotent when clientToken is supplied).
router.post(
  '/orders',
  validateBody(
    z.object({
      sessionId: z.string().min(1),
      clientToken: z.string().min(8).optional(),
      notes: z.string().max(300).nullish(),
      items: z
        .array(
          z.object({
            menuItemId: z.string().min(1),
            quantity: z.number().int().positive().max(50),
            instructions: z.string().max(300).nullish(),
          }),
        )
        .min(1, 'Your cart is empty'),
    }),
  ),
  asyncHandler(async (req, res) => {
    const order = await orderService.placeOrder(req.body);
    res.status(201).json({ order });
  }),
);

// Dev-only helper: lists active tables (with QR deep links) so a demo can be
// driven without physically scanning a QR code. Disabled in production.
if (!env.isProd) {
  router.get(
    '/demo/tables',
    asyncHandler(async (_req, res) => {
      const tables = await tableService.list(false);
      res.json({
        tables: tables.map((t) => ({
          id: t.id,
          number: t.number,
          label: t.label,
          seats: t.seats,
          orderUrl: t.orderUrl,
          qrToken: t.qrToken,
        })),
      });
    }),
  );
}

export default router;
